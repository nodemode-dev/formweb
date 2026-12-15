"""Agent programs FormWeb can start in a dock tab: Claude Code, Codex, Cursor's agent, Antigravity, Grok Build, OpenCode and
Ollama.

One status answer for all seven (runs, found but does not start, or not found, with the version, the install line and where
FormWeb looked; signed in when a file says so), and the launch of every one but Claude Code in a terminal tab. Every lookup
and every start goes through the family's finder (agent_lookup). Each tab gets an in-app token of its own in the child's
environment (FORMWEB_INAPP_TOKEN), never on a command line, and the token ends with the tab. The MCP entry is named
formweb_tab so it never shadows the `formweb` entry of a project file. An Ollama tab runs the model chosen for Ollama in
Preferences, AI providers (or the first one Ollama has) with no tools; when Ollama is not installed but a server answers at
that address, the status says so.
"""
import json
import os
import secrets
import subprocess
from pathlib import Path

from . import agent_lookup, claude_code
from .config import DATA_DIR
from .engine import EngineError

PROGRAMS = {
    'claude': {'title': 'Claude Code', 'bin': 'claude', 'install': agent_lookup.install('claude')},
    'codex': {'title': 'Codex', 'bin': 'codex', 'install': agent_lookup.install('codex')},
    'cursor': {'title': 'Cursor', 'bin': 'cursor-agent', 'install': agent_lookup.install('cursor')},
    'antigravity': {'title': 'Antigravity', 'bin': 'agy', 'install': agent_lookup.install('antigravity')},
    'grok': {'title': 'Grok Build', 'bin': 'grok', 'install': agent_lookup.install('grok')},
    'opencode': {'title': 'OpenCode', 'bin': 'opencode', 'install': agent_lookup.install('opencode')},
    'ollama': {'title': 'Ollama', 'bin': 'ollama', 'install': agent_lookup.install('ollama')},
}
FOLDER_KINDS = ('antigravity', 'grok', 'opencode')
OPENCODE_SCHEMA = 'https://opencode.ai/config.json'
TOKEN_ENV = 'FORMWEB_INAPP_TOKEN'
TAB_FOLDERS: dict[str, Path] = {}


def reset():
    agent_lookup.forget()


def find(kind):
    return claude_code.located(kind).path


def signed_in(kind):
    home = Path.home()
    if kind == 'claude':
        folder = Path(os.getenv('CLAUDE_CONFIG_DIR') or home / '.claude')
        return True if os.getenv('CLAUDE_CODE_OAUTH_TOKEN') or (folder / '.credentials.json').is_file() else None
    if kind == 'codex':
        return True if (Path(os.getenv('CODEX_HOME') or home / '.codex') / 'auth.json').is_file() else None
    return None


def ollama_setting():
    """The Ollama provider entry; read on the event loop, where the settings store lives, and passed to the workers."""
    from .llm import providers
    from .service import studio
    return providers.find(providers.stored(studio.store), 'ollama') or {}


def status(fresh=False, ollama=None):
    from .llm import providers
    answers = {}
    for kind, spec in PROGRAMS.items():
        found = claude_code.located(kind, fresh)
        runs = found.state == 'runs'
        answers[kind] = {**agent_lookup.answer(found), 'said': claude_code.said(found), 'install': '' if runs else spec['install'], 'signedIn': signed_in(kind) if runs else None, 'title': spec['title'], 'label': spec['title']}
    server = ollama or {}
    if not answers['ollama']['installed'] and server.get('base_url') and providers.answers(server):
        answers['ollama']['server'] = server['base_url']
        answers['ollama']['note'] = f"An Ollama server answers at {server['base_url']}; choose Ollama in Preferences, AI providers to write with its models."
    return answers


def ollama_argv(path, ollama=None):
    model = str((ollama or {}).get('model') or '')
    if not model:
        try:
            listed = subprocess.run([path, 'list'], capture_output=True, text=True, timeout=15, stdin=subprocess.DEVNULL)
            rows = [line.split()[0] for line in (listed.stdout or '').splitlines()[1:] if line.strip()]
            model = rows[0] if rows else ''
        except (OSError, subprocess.SubprocessError):
            model = ''
    return [path, 'run', model] if model else [path, 'list']


def _tab_file(folder, kind='antigravity'):
    if kind == 'opencode':
        return Path(folder) / 'opencode.json'
    return Path(folder) / '.mcp.json' if kind == 'grok' else Path(folder) / '.agents' / 'mcp_config.json'


def _tab_entry(path, token):
    if path.name == 'opencode.json':
        return {'type': 'remote', 'url': claude_code.mcp_url(), 'oauth': False, 'headers': {claude_code.INAPP_HEADER: token}}
    if path.name == '.mcp.json':
        return {'type': 'http', 'url': claude_code.mcp_url(), 'headers': {claude_code.INAPP_HEADER: token}}
    return {'serverUrl': claude_code.mcp_url(), 'headers': {claude_code.INAPP_HEADER: token}}


def _table(path, data):
    if path.name == 'opencode.json':
        data.setdefault('$schema', OPENCODE_SCHEMA)
        return data.setdefault('mcp', {})
    return data.setdefault('mcpServers', {})


def tab_folder(kind):
    folder = DATA_DIR / 'agent-tabs' / kind / secrets.token_hex(6)
    folder.mkdir(parents=True, exist_ok=True)
    return folder


def _servers(path):
    try:
        data = json.loads(path.read_text(encoding='utf-8') or '{}') if path.exists() else {}
    except ValueError:
        data = None
    if not isinstance(data, dict) or not isinstance(data.get('mcp' if path.name == 'opencode.json' else 'mcpServers', {}), dict):
        raise OSError(f'{path} is not an MCP servers file FormWeb can read, so it was left alone')
    return data


def _replace(path, data):
    path.parent.mkdir(parents=True, exist_ok=True)
    part = path.with_name(path.name + f'.part-{os.getpid()}')
    with os.fdopen(os.open(part, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600), 'w', encoding='utf-8') as out:
        out.write(json.dumps(data, indent=2) + '\n')
    os.replace(part, path)


def write_tab_entry(folder, token, kind='antigravity'):
    path = _tab_file(folder, kind)
    data = _servers(path)
    _table(path, data)[claude_code.ENTRY] = _tab_entry(path, token)
    _replace(path, data)
    return path


def remove_tab_entry(folder, token, kind='antigravity'):
    path = _tab_file(folder, kind)
    try:
        data = _servers(path)
        table = _table(path, data)
        entry = table.get(claude_code.ENTRY)
        if not token or not isinstance(entry, dict) or (entry.get('headers') or {}).get(claude_code.INAPP_HEADER) != token:
            return
        del table[claude_code.ENTRY]
        _replace(path, data)
    except (OSError, ValueError):
        return


def leave_tab_folder(folder, token, kind='antigravity'):
    remove_tab_entry(folder, token, kind)
    path = _tab_file(folder, kind)
    try:
        if path.exists() and _servers(path) in ({'mcpServers': {}}, {'$schema': OPENCODE_SCHEMA, 'mcp': {}}):
            path.unlink()
        if path.parent != Path(folder):
            path.parent.rmdir()
        Path(folder).rmdir()
    except OSError:
        return


def ended(kind, token):
    claude_code.revoke(token)
    folder = TAB_FOLDERS.pop(token, None)
    if folder is not None:
        leave_tab_folder(folder, token, kind)


def cursor_config(folder):
    path = Path(folder) / '.cursor' / 'mcp.json'
    try:
        current = json.loads(path.read_text(encoding='utf-8')) if path.is_file() else {}
    except (OSError, ValueError):
        return None
    if not isinstance(current, dict) or not isinstance(current.get('mcpServers', {}), dict):
        return None
    entry = {'url': claude_code.mcp_url(), 'headers': {claude_code.INAPP_HEADER: '${env:' + TOKEN_ENV + '}'}}
    if current.get('mcpServers', {}).get(claude_code.ENTRY) != entry:
        current['mcpServers'] = {**current.get('mcpServers', {}), claude_code.ENTRY: entry}
        path.parent.mkdir(parents=True, exist_ok=True)
        handle = os.open(path, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
        with os.fdopen(handle, 'w', encoding='utf-8') as out:
            out.write(json.dumps(current, indent=2) + '\n')
    if os.name != 'nt':
        os.chmod(path, 0o600)
    return path


def codex_args(bare=False):
    """Codex's two settings for the tab's MCP entry. The bare form has no quotes for the Windows command interpreter to
    refuse; Codex reads a value that is not TOML as a plain string, so it means the same."""
    entry, header = f'mcp_servers.{claude_code.ENTRY}', claude_code.INAPP_HEADER
    if bare:
        return ['-c', f'{entry}.url={claude_code.mcp_url()}', '-c', f'{entry}.env_http_headers.{header}={TOKEN_ENV}']
    return ['-c', f'{entry}.url="{claude_code.mcp_url()}"', '-c', f'{entry}.env_http_headers={{"{header}"="{TOKEN_ENV}"}}']


def launch(kind, ollama=None):
    spec = PROGRAMS[kind]
    found = claude_code.usable(kind)
    if found.state != 'runs':
        raise claude_code.refuse(found)
    path = found.path
    folder = claude_code.workdir()
    argv = [path]
    if kind == 'codex':
        argv += codex_args()
    elif kind == 'cursor':
        cursor_config(folder)
    elif kind == 'ollama':
        argv = ollama_argv(path, ollama)
    token = claude_code.issue_env(spec['title'])
    if kind in FOLDER_KINDS:
        try:
            folder = tab_folder(kind)
            write_tab_entry(folder, token, kind)
        except (OSError, ValueError) as error:
            claude_code.revoke(token)
            raise EngineError(f'{spec["title"]} was not started: {error}.', 409) from error
        TAB_FOLDERS[token] = folder
    try:
        try:
            words = claude_code.start(argv)
        except agent_lookup.CommandLineRefused:
            if kind != 'codex' or not agent_lookup.windows():
                raise
            words = claude_code.start([path, *codex_args(bare=True)])
    except agent_lookup.CommandLineRefused as error:
        ended(kind, token)
        raise EngineError(str(error), 400) from error
    return words, claude_code.child_env({TOKEN_ENV: token}, path), folder, token
