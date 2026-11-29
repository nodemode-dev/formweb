"""Agent Connect client cards: MCP wiring for Claude Code, Codex, Cursor and Antigravity.

Claude Code, Codex and Cursor each read a project file that starts `./formweb mcp` (stdio proxy into this running API).
Writing restores FormWeb's recommended file; for these three it never touches user-level client settings. Antigravity
reads one file for the whole account, ~/.gemini/config/mcp_config.json: its card adds the one entry named formweb there
when the person asks, keeps every other entry and key, and leaves alone an entry of that name it did not write. The
Claude Code card's Open button does not depend on its file: it starts Claude through POST /api/terminal/open with
FormWeb's own MCP config. On Windows the Codex file names formweb.bat in this folder.

The installed app ships no launcher, so there each file and the Antigravity entry name the running app's HTTP endpoint,
http://127.0.0.1:PORT/mcp, instead. With FORMWEB_AUTH_TOKEN set, the three project files name that variable for the
client to read from its own environment; the token itself is never written to disk. Antigravity's entry cannot name a
variable, so in that case its card writes nothing. An entry FormWeb wrote for an earlier port is pointed at this one.
"""
import json
import os
import re
from pathlib import Path

from . import claude_code
from .config import AUTH_TOKEN, FROZEN, ROOT
from .engine import EngineError

CLIENTS = {
    'claude-code': {
        'name': 'Claude Code',
        'path': '.mcp.json',
        'cli': 'claude',
        'start': 'claude',
        'content': '{\n  "mcpServers": {\n    "formweb": {\n      "type": "stdio",\n      "command": "${CLAUDE_PROJECT_DIR:-.}/formweb",\n      "args": ["mcp"]\n    }\n  }\n}\n',
    },
    'codex': {
        'name': 'Codex',
        'path': '.codex/config.toml',
        'cli': 'codex',
        'start': 'codex',
        'content': '[mcp_servers.formweb]\ncommand = "sh"\nargs = ["-c", "exec \\"$(git rev-parse --show-toplevel 2>/dev/null || pwd)/formweb\\" mcp"]\nstartup_timeout_sec = 30\ntool_timeout_sec = 120\n',
    },
    'cursor': {
        'name': 'Cursor',
        'path': '.cursor/mcp.json',
        'cli': 'cursor-agent',
        'start': 'cursor-agent',
        'content': '{\n  "mcpServers": {\n    "formweb": {\n      "command": "${workspaceFolder}/formweb",\n      "args": ["mcp"]\n    }\n  }\n}\n',
    },
}


TOKEN_VAR = 'FORMWEB_AUTH_TOKEN'
OWN_URL = re.compile(r'http://127\.0\.0\.1:[0-9]{1,5}/mcp')


def http_content(client_id):
    url = claude_code.mcp_url()
    if client_id == 'codex':
        token = f'bearer_token_env_var = "{TOKEN_VAR}"\n' if AUTH_TOKEN else ''
        return f'[mcp_servers.formweb]\nurl = {json.dumps(url)}\n{token}startup_timeout_sec = 30\ntool_timeout_sec = 120\n'
    named = '${' + TOKEN_VAR + '}' if client_id == 'claude-code' else '${env:' + TOKEN_VAR + '}'
    headers = {'headers': {'Authorization': 'Bearer ' + named}} if AUTH_TOKEN else {}
    entry = {**({'type': 'http'} if client_id == 'claude-code' else {}), 'url': url, **headers}
    return json.dumps({'mcpServers': {'formweb': entry}}, indent=2) + '\n'


def content(client_id, system=None):
    if FROZEN:
        return http_content(client_id)
    if client_id == 'codex' and (system or os.name) == 'nt':
        return f'[mcp_servers.formweb]\ncommand = {json.dumps(str(ROOT / "formweb.bat"), ensure_ascii=False)}\nargs = ["mcp"]\nstartup_timeout_sec = 30\ntool_timeout_sec = 120\n'
    return CLIENTS[client_id]['content']


ANTIGRAVITY = {'name': 'Antigravity', 'path': '~/.gemini/config/mcp_config.json', 'cli': 'agy', 'start': 'agy'}
ANTIGRAVITY_ENTRY = 'formweb'
OLDER_FILE = '~/.gemini/antigravity-cli/mcp_config.json'


def antigravity_file():
    return Path.home() / '.gemini' / 'config' / 'mcp_config.json'


PROTECTED = f'FORMWEB_AUTH_TOKEN is set, and FormWeb does not write that token into {ANTIGRAVITY["path"]}, so nothing was written. Open in Agent Connect starts Antigravity with FormWeb\'s tools.'


def antigravity_entry():
    if FROZEN:
        return {'serverUrl': claude_code.mcp_url()}
    return {'command': str(ROOT / ('formweb.bat' if os.name == 'nt' else 'formweb')), 'args': ['mcp']}


def antigravity_ours(entry):
    """An installed app's entry for another port: only a serverUrl on this computer's /mcp, nothing a person added."""
    return FROZEN and isinstance(entry, dict) and set(entry) == {'serverUrl'} and isinstance(entry['serverUrl'], str) and OWN_URL.fullmatch(entry['serverUrl']) is not None


def antigravity_read():
    path = antigravity_file()
    try:
        data = json.loads(path.read_text(encoding='utf-8') or '{}') if path.is_file() else {}
    except (OSError, ValueError):
        return None
    return data if isinstance(data, dict) and isinstance(data.get('mcpServers', {}), dict) else None


def antigravity_card():
    data = antigravity_read()
    entry = None if data is None else data.get('mcpServers', {}).get(ANTIGRAVITY_ENTRY)
    guarded = FROZEN and bool(AUTH_TOKEN)  # the entry cannot carry the token, so no entry of FormWeb's can connect
    status = 'changed' if data is None else 'missing' if entry is None else 'ready' if entry == antigravity_entry() and not guarded else 'changed'
    notes = []
    if data is None:
        notes.append(f'{ANTIGRAVITY["path"]} is not an MCP servers file FormWeb can read, so it was left alone.')
    elif guarded and antigravity_ours(entry):
        notes.append(f'FORMWEB_AUTH_TOKEN is set, and the {ANTIGRAVITY_ENTRY} entry in {ANTIGRAVITY["path"]} carries no token, so it cannot connect.')
    elif status == 'changed' and antigravity_ours(entry):
        notes.append(f'The {ANTIGRAVITY_ENTRY} entry in {ANTIGRAVITY["path"]} names another port. Write points it at this one.')
    elif status == 'changed':
        notes.append(f'{ANTIGRAVITY["path"]} has an entry named {ANTIGRAVITY_ENTRY} that FormWeb did not write, so it was left alone.')
    if guarded:
        notes.append(f'FORMWEB_AUTH_TOKEN is set, so Write adds no entry to {ANTIGRAVITY["path"]}.')
    if (Path.home() / '.gemini' / 'antigravity-cli' / 'mcp_config.json').is_file():
        notes.append(f'An older file, {OLDER_FILE}, was seen and left alone.')
    found = claude_code.located('antigravity').path is not None
    return {'id': 'antigravity', 'name': ANTIGRAVITY['name'], 'file': ANTIGRAVITY['path'], 'status': status, 'cliFound': found, 'cli': ANTIGRAVITY['cli'], 'start': ANTIGRAVITY['start'], 'launch': None, 'note': ' '.join(notes)}


def antigravity_write():
    if FROZEN and AUTH_TOKEN:
        raise EngineError(PROTECTED, 409)
    data = antigravity_read()
    entry = None if data is None else data.get('mcpServers', {}).get(ANTIGRAVITY_ENTRY)
    if data is not None and (entry is None or antigravity_ours(entry)):
        path = antigravity_file()
        data.setdefault('mcpServers', {})[ANTIGRAVITY_ENTRY] = antigravity_entry()
        path.parent.mkdir(parents=True, exist_ok=True)
        part = path.with_name(path.name + f'.part-{os.getpid()}')
        with os.fdopen(os.open(part, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600), 'w', encoding='utf-8') as out:
            out.write(json.dumps(data, indent=2) + '\n')
        os.replace(part, path)
    return antigravity_card()


def card(client_id):
    spec = CLIENTS[client_id]
    path = ROOT / spec['path']
    current = path.read_text(encoding='utf-8') if path.is_file() else None
    status = 'missing' if current is None else 'ready' if current == content(client_id) else 'changed'
    found = claude_code.located('claude' if client_id == 'claude-code' else client_id).path is not None
    return {'id': client_id, 'name': spec['name'], 'file': spec['path'], 'status': status, 'cliFound': found, 'cli': spec['cli'], 'start': spec['start'], 'launch': '/api/terminal/open' if client_id == 'claude-code' else None}


def cards():
    return {'root': str(ROOT), 'clients': [card(client_id) for client_id in CLIENTS] + [antigravity_card()]}


def write(client_id):
    if client_id == 'antigravity':
        return antigravity_write()
    if client_id not in CLIENTS:
        raise EngineError('Unknown client. Use claude-code, codex, cursor or antigravity.', 404)
    spec = CLIENTS[client_id]
    path = (ROOT / spec['path']).resolve()
    if not path.is_relative_to(ROOT.resolve()):
        raise EngineError('Client file must stay inside the FormWeb folder.', 400)
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(content(client_id), encoding='utf-8')
    return card(client_id)
