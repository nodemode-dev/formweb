"""The language-model provider setting (the family's contract C2): nine presets and any number of custom OpenAI-compatible
services, stored under `providers` in FormWeb's settings store, keys in the system keychain (or, where there is none, in an
encrypted file in the data folder, whose key on Android is held by the Android Keystore). The writer (writer.py) talks to the active one; `formvis` as the active id keeps the family setting in
formvis, which is where FormWeb's AI copy came from before."""
from __future__ import annotations

import json
import os
import re
import urllib.error
import urllib.request
from dataclasses import dataclass

KEYCHAIN_SERVICE = 'FormWeb model providers'
FAMILY = 'formvis'
ANTHROPIC_VERSION = '2023-06-01'
MAX_TOKENS = 2048
PLAIN_ID = re.compile(r'^[A-Za-z0-9-]{1,48}$')
OPENCODE_LEGACY = 'https://opencode.ai/zen/v1'
OPENCODE_MODELS = 'https://opencode.ai/inference/v1/models'
OPENCODE_MESSAGES = 'https://opencode.ai/inference/anthropic/v1/messages'


@dataclass(frozen=True)
class Preset:
    id: str
    name: str
    base_url: str
    local: bool


PRESETS = (
    Preset('opencode-zen', 'OpenCode', 'https://opencode.ai/inference/openai/v1', False),
    Preset('opencode-go', 'OpenCode Go', 'https://opencode.ai/zen/go/v1', False),
    Preset('anthropic', 'Anthropic', 'https://api.anthropic.com/v1', False),
    Preset('openai', 'OpenAI', 'https://api.openai.com/v1', False),
    Preset('xai', 'xAI', 'https://api.x.ai/v1', False),
    Preset('google', 'Google', 'https://generativelanguage.googleapis.com/v1beta/openai', False),
    Preset('openrouter', 'OpenRouter', 'https://openrouter.ai/api/v1', False),
    Preset('ollama', 'Ollama', 'http://127.0.0.1:11434/v1', True),
    Preset('lmstudio', 'LM Studio', 'http://127.0.0.1:1234/v1', True),
)


class ProviderError(RuntimeError):
    pass


def preset(pid: str) -> Preset | None:
    return next((p for p in PRESETS if p.id == pid), None)


def key_ref(pid: str) -> str:
    return f'provider:{pid}'


def _entry(p: Preset) -> dict:
    return {'id': p.id, 'kind': 'preset', 'name': p.name, 'base_url': p.base_url, 'model': '', 'key_ref': key_ref(p.id)}


def _allowed(base: str, local: bool) -> bool:
    return base.startswith('https://') or (local and base.startswith('http://'))


def _loopback(base: str) -> bool:
    return bool(re.match(r'^http://(127\.0\.0\.1|localhost|\[::1\])(:|/|$)', base))


def _local(p: dict) -> bool:
    known = preset(str(p.get('id')))
    return p.get('kind') == 'custom' or bool(known and known.local)


def normalised(raw) -> dict:
    data = raw if isinstance(raw, dict) else {}
    seen: list[str] = []
    out: list[dict] = []
    for p in data.get('list') or []:
        if not isinstance(p, dict):
            continue
        pid = str(p.get('id') or '')
        known = preset(pid)
        if not PLAIN_ID.match(pid) or pid == FAMILY or pid in seen or (p.get('kind') != 'custom' and not known):
            continue
        seen.append(pid)
        row = {'id': pid, 'kind': 'custom', 'name': str(p.get('name') or '').strip()[:80], 'base_url': str(p.get('base_url') or '').strip().rstrip('/'),
               'model': str(p.get('model') or '').strip()[:200], 'key_ref': key_ref(pid)}
        if known:
            row['kind'], row['name'] = 'preset', known.name
            legacy = pid == 'opencode-zen' and row['base_url'] == OPENCODE_LEGACY
            if (not known.local and not legacy) or not row['base_url']:
                row['base_url'] = known.base_url
        out.append(row)
    out.extend(_entry(p) for p in PRESETS if p.id not in seen)
    active = str(data.get('active') or '')
    return {'active': active if active == FAMILY or any(p['id'] == active for p in out) else FAMILY, 'list': out}


def check(data: dict) -> None:
    for p in data['list']:
        if p['base_url'] and not _allowed(p['base_url'], _local(p)):
            raise ProviderError(f"{p['name']}'s address must start with https:// (or http:// for a provider on your own network).")
        if p['kind'] == 'custom' and not p['name']:
            raise ProviderError('A custom provider needs a name.')


def find(data: dict, pid: str | None = None) -> dict | None:
    want = pid or data.get('active')
    return next((p for p in data['list'] if p['id'] == want), None)


def _keyring():
    try:
        import keyring
        from keyring.backends import fail

        return None if isinstance(keyring.get_keyring(), fail.Keyring) else keyring
    except Exception:
        return None


def _vault_paths():
    from ..config import DATA_DIR
    return DATA_DIR / 'provider-keys.enc', DATA_DIR / 'provider-keys.key'


def _private_write(path, data: bytes) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    part = path.with_name(path.name + '.part')
    with os.fdopen(os.open(part, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600), 'wb') as out:
        out.write(data)
    os.replace(part, path)


_held_key: list[bytes] = []


def hold_key(secret: bytes) -> None:
    """The Android shell's secret, handed over in-process so it never reaches the environment of a child process."""
    if len(secret) == 32:
        _held_key[:] = [secret]


def _vault_key() -> bytes:
    """The encrypted file's key: on Android the shell's secret, kept wrapped by an Android Keystore key; elsewhere a random
    key in a private file beside it, used only where the system has no keychain."""
    if _held_key:
        return _held_key[0]
    _, path = _vault_paths()
    try:
        held = path.read_bytes()
        if len(held) == 32:
            return held
    except OSError:
        pass
    fresh = os.urandom(32)
    _private_write(path, fresh)
    return fresh


def _vault_read() -> dict:
    from cryptography.hazmat.primitives.ciphers.aead import AESGCM
    path, _ = _vault_paths()
    try:
        raw = path.read_bytes()
    except OSError:
        return {}
    try:
        data = json.loads(AESGCM(_vault_key()).decrypt(raw[:12], raw[12:], b'formweb-provider-keys'))
    except Exception:
        return {}
    return data if isinstance(data, dict) else {}


def _vault_write(data: dict) -> None:
    from cryptography.hazmat.primitives.ciphers.aead import AESGCM
    path, _ = _vault_paths()
    nonce = os.urandom(12)
    _private_write(path, nonce + AESGCM(_vault_key()).encrypt(nonce, json.dumps(data).encode(), b'formweb-provider-keys'))


def key_set(pid: str, key: str) -> str:
    if not PLAIN_ID.match(pid):
        raise ProviderError(f'{pid!r} is not a provider id.')
    key = key.strip()
    if not key or any(c.isspace() for c in key) or len(key) > 4096:
        raise ProviderError('That does not look like a key.')
    kept = 'keychain' if _ring_set(pid, key) else 'file'
    held = _vault_read()
    if kept == 'file' or pid in held:
        held.pop(pid, None)
        _vault_write({**held, pid: key} if kept == 'file' else held)
    _note(pid, key, kept)
    return kept


def _ring_set(pid: str, key: str) -> bool:
    ring = _keyring()
    if ring is None:
        return False
    try:
        ring.set_password(KEYCHAIN_SERVICE, key_ref(pid), key)
        return ring.get_password(KEYCHAIN_SERVICE, key_ref(pid)) == key
    except Exception:
        return False


def key_clear(pid: str) -> None:
    held = _vault_read()
    if pid in held:
        del held[pid]
        _vault_write(held)
    ring = _keyring()
    if ring is not None:
        try:
            ring.delete_password(KEYCHAIN_SERVICE, key_ref(pid))
        except Exception:
            pass
    _note(pid, '', '')


_session: dict[str, tuple[str, str]] = {}


def _index_path():
    from ..config import DATA_DIR
    return DATA_DIR / 'provider-keys.json'


def _index() -> dict | None:
    """Which keys are saved, where, and their last four characters. Never a key."""
    try:
        data = json.loads(_index_path().read_text(encoding='utf-8'))
    except (OSError, ValueError):
        return None
    return data if isinstance(data, dict) else None


def _note(pid: str, key: str, kept: str) -> None:
    index = _index()
    if index is None:
        return
    before = dict(index)
    if key:
        _session[pid] = (key, kept)
        index[pid] = {'last4': key[-4:] if len(key) >= 8 else '', 'kept': kept}
    else:
        _session.pop(pid, None)
        index.pop(pid, None)
    if index != before:
        _private_write(_index_path(), json.dumps(index).encode())


def _read_key(pid: str) -> tuple[str | None, str | None]:
    value = _vault_read().get(pid)
    if isinstance(value, str) and value:
        return value, 'file'
    ring = _keyring()
    value = ring.get_password(KEYCHAIN_SERVICE, key_ref(pid)) if ring is not None else None
    return (value, 'keychain') if value else (None, None)


def _key(pid: str) -> tuple[str | None, str | None]:
    if pid in _session:
        return _session[pid]
    try:
        key, kept = _read_key(pid)
    except Exception:
        return None, None
    _note(pid, key or '', kept or '')
    return key, kept


def _adopted(ids: list[str]) -> dict:
    """Keys saved before 0.49.0 are looked up once; every later look at the settings reads the index alone."""
    index = _index()
    if index is not None:
        return index
    found = {}
    for pid in ids:
        try:
            key, kept = _read_key(pid)
        except Exception:
            return found
        if key:
            _session[pid] = (key, kept)
            found[pid] = {'last4': key[-4:] if len(key) >= 8 else '', 'kept': kept}
    _private_write(_index_path(), json.dumps(found).encode())
    return found


def key_views(data: dict) -> list[dict]:
    index = _adopted([p['id'] for p in data['list']])
    out = []
    for p in data['list']:
        entry = index.get(p['id']) if isinstance(index.get(p['id']), dict) else {}
        out.append({'id': p['id'], 'present': bool(entry), 'last4': entry.get('last4') or None, 'kept': entry.get('kept')})
    return out


def _request(p: dict, method: str, path: str, body: dict | None = None, timeout: float = 200) -> dict:
    base = p.get('base_url') or ''
    if not base or not _allowed(base, _local(p)):
        raise ProviderError(f"{p['name']} has no usable address; set it in Preferences, AI providers.")
    key, _ = _key(p['id'])
    if key and not base.startswith('https://') and not _loopback(base):
        raise ProviderError(f"FormWeb sends {p['name']}'s key only over https or to this device; change the address to https://.")
    headers = {'Content-Type': 'application/json', 'Accept': 'application/json', 'User-Agent': 'FormWeb'}
    if p['id'] == 'anthropic' or path.endswith('/messages'):
        headers['anthropic-version'] = ANTHROPIC_VERSION
    if key:
        if p['id'] == 'anthropic':
            headers['x-api-key'] = key
        else:
            headers['Authorization'] = f'Bearer {key}'
    data = json.dumps(body).encode() if body is not None else None
    req = urllib.request.Request(path if path.startswith('https://') else base + path, data=data, method=method, headers=headers)
    try:
        with urllib.request.urlopen(req, timeout=timeout) as reply:
            text = reply.read().decode('utf-8', 'replace')
    except urllib.error.HTTPError as error:
        raw = error.read().decode('utf-8', 'replace')
        try:
            parsed = json.loads(raw)
            err = parsed.get('error')
            message = err.get('message') if isinstance(err, dict) else err
        except (ValueError, AttributeError):
            message = None
        raise ProviderError(f"{p['name']} answered {error.code}: {message or raw[:240]}") from None
    except (urllib.error.URLError, OSError) as error:
        raise ProviderError(f"{p['name']} could not be reached: {getattr(error, 'reason', error)}") from None
    try:
        return json.loads(text)
    except ValueError as error:
        raise ProviderError(f"{p['name']} answered with something that is not JSON ({error}).") from None


def _opencode(p: dict, current: str, path: str) -> str:
    return current if p['id'] == 'opencode-zen' and p.get('base_url') != OPENCODE_LEGACY else path


_models: dict[str, list[dict]] = {}


def _says_anthropic(entry: dict) -> bool:
    api = entry.get('api')
    if entry.get('recommended_api') == 'messages' or (isinstance(api, dict) and 'messages' in api):
        return True
    return any('anthropic' in str(entry.get(k) or '').lower() for k in ('owned_by', 'provider', 'type', 'format'))


def models(p: dict) -> list[dict]:
    body = _request(p, 'GET', _opencode(p, OPENCODE_MODELS, '/models'), timeout=20)
    rows = body.get('data') or body.get('models') or []
    out = {}
    for m in rows if isinstance(rows, list) else []:
        if not isinstance(m, dict):
            continue
        mid = str(m.get('id') or m.get('name') or '').removeprefix('models/')
        if mid:
            out[mid] = {'id': mid, 'messages': p['id'] == 'anthropic' or _says_anthropic(m)}
    listed = sorted(out.values(), key=lambda m: m['id'])
    _models[p['base_url']] = listed
    return listed


def wire(p: dict, model: str) -> str:
    if p['id'] == 'anthropic':
        return 'messages'
    if p['id'] != 'opencode-zen':
        return 'chat-completions'
    if model.startswith('gpt-'):
        return 'responses'
    listed = _models.get(p['base_url'])
    if listed is None:
        try:
            listed = models(p)
        except ProviderError:
            listed = []
    return 'messages' if any(m['id'] == model and m['messages'] for m in listed) else 'chat-completions'


def answers(p: dict) -> bool:
    try:
        _request(p, 'GET', '/models', timeout=2)
        return True
    except ProviderError:
        return False


def chat(p: dict, messages: list[dict]) -> str:
    """One turn with no tools: the system message and the conversation in, the reply's text out."""
    if not p.get('model'):
        raise ProviderError(f"Choose a model for {p['name']} in Preferences, AI providers.")
    system = '\n\n'.join(str(m.get('content') or '') for m in messages if m.get('role') == 'system')
    turns = [{'role': m['role'], 'content': str(m.get('content') or '')} for m in messages if m.get('role') in ('user', 'assistant')]
    kind = wire(p, p['model'])
    if kind == 'responses':
        reply = _request(p, 'POST', '/responses', {'model': p['model'], 'instructions': system, 'input': turns})
        return '\n'.join(c.get('text', '') for o in reply.get('output') or [] if isinstance(o, dict) and o.get('type') == 'message'
                         for c in o.get('content') or [] if isinstance(c, dict)).strip()
    if kind == 'messages':
        reply = _request(p, 'POST', _opencode(p, OPENCODE_MESSAGES, '/messages'), {'model': p['model'], 'max_tokens': MAX_TOKENS, 'system': system, 'messages': turns})
        return '\n'.join(c.get('text', '') for c in reply.get('content') or [] if isinstance(c, dict) and c.get('type') == 'text').strip()
    reply = _request(p, 'POST', '/chat/completions', {'model': p['model'], 'messages': ([{'role': 'system', 'content': system}] if system else []) + turns})
    message = ((reply.get('choices') or [{}])[0]).get('message')
    if not isinstance(message, dict):
        raise ProviderError(f"{p['name']} gave no answer.")
    return str(message.get('content') or '').strip()


def stored(store) -> dict:
    return normalised(store.get_meta('providers'))


def save(store, raw) -> dict:
    data = normalised(raw)
    check(data)
    store.set_meta('providers', data)
    return data


def view(store) -> dict:
    data = stored(store)
    return {'providers': data, 'keys': key_views(data), 'family': FAMILY,
            'presets': [{'id': p.id, 'name': p.name, 'base_url': p.base_url, 'local': p.local} for p in PRESETS]}
