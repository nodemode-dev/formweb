"""How FormWeb starts an agent program on Windows. A program installed by npm is a .cmd file that only starts node with
its script, so FormWeb starts node with that script itself and no command interpreter reads the words. Any other .cmd or
.bat is run by cmd.exe, which reads the whole line: such a start is refused when a word holds a control character or %,
or one of cmd's own characters outside quotes, so every word reaches the program as it was given."""
import re
import shutil
import subprocess
from pathlib import Path

from . import agent_lookup
from .engine import EngineError

BATCH = ('.cmd', '.bat')
CONTROL = re.compile(r'[\x00-\x1f\x7f]')
SPECIAL = frozenset('&|<>^()!')
SHIM = re.compile(r'("%_prog%"\s+)?"%dp0%\\([^"%\r\n]+)"\s+%\*')
PROG = re.compile(r'SET\s+"_prog=%dp0%\\([^"%\r\n]+)"', re.IGNORECASE)
NATIVE = ('.exe', '.com')
STREAM = re.compile(r'(::\$data)?[ .]*$', re.IGNORECASE)
REFUSED = 'This program is started through cmd.exe on Windows, which would read part of what was given as its own syntax, so it was not started. Remove line breaks, % and the characters & | < > ^ ( ) ! outside quoted text, or give the path to a program that is not a .cmd or .bat file.'


def _node(folder: Path, node) -> str | None:
    beside = folder / 'node.exe'
    if beside.is_file():
        return str(beside)
    found = node() if node else shutil.which('node')
    return found if found and _suffix(found) in NATIVE else None


def _suffix(path) -> str:
    return Path(STREAM.sub('', str(path))).suffix.lower()


def shim_target(path, node=None) -> list[str] | None:
    """What an npm .cmd shim starts, when its target is inside the shim's folder: [node, script] for a node script,
    [program] for a native program, else None. Node is used only as node.exe, never through another batch file."""
    shim = Path(path)
    if _suffix(shim) != '.cmd':
        return None
    try:
        text = shim.read_text(encoding='utf-8', errors='replace')[:16384]
    except OSError:
        return None
    hit = SHIM.search(text)
    parts = [part for part in re.split(r'[\\/]', hit.group(2)) if part] if hit else []
    if not parts or any(part in ('.', '..') or ':' in part for part in parts):
        return None
    script = shim.parent.joinpath(*parts)
    if not script.is_file():
        return None
    if not hit.group(1):
        return [str(script)] if _suffix(script) in NATIVE else None
    prog = PROG.search(text)
    if not prog or prog.group(1).lower() != 'node.exe':
        return None
    program = _node(shim.parent, node)
    return [program, str(script)] if program else None


def _plain_outside_quotes(line: str) -> bool:
    quoted = False
    for char in line:
        if char == '"':
            quoted = not quoted
        elif not quoted and char in SPECIAL:
            return False
    return True


def cmd_safe(words) -> bool:
    line = subprocess.list2cmdline([str(word) for word in words])
    if CONTROL.search(line) or '%' in line:
        return False
    views = [line]
    if line.startswith('"'):
        last = line.rfind('"')
        views.append(line[1:last] + line[last + 1:])
    return all(_plain_outside_quotes(view) for view in views)


def _batch(words, platform) -> bool:
    return agent_lookup.windows(platform) and _suffix(words[0]) in BATCH


def start_words(cmd, platform=None, node=None) -> list[str]:
    words = [str(word) for word in cmd]
    if not _batch(words, platform):
        return agent_lookup.start_argv(words, platform=platform)
    direct = shim_target(words[0], node)
    if direct:
        return [*direct, *words[1:]]
    if not cmd_safe(words):
        raise EngineError(REFUSED, 400)
    return agent_lookup.start_argv(words, platform=platform)


def startable(path, platform=None) -> bool:
    """Whether the finder's own check (path --version) can run this program safely."""
    return not _batch([path], platform) or cmd_safe([path, '--version'])
