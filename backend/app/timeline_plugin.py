"""The Timeline (anime.js) plugin: an optional download, never part of the repository or the app. The person installs it
from Preferences > Plugins or Window > Timeline. The service reads the `latest` record of the animejs package from the
npm registry through `outside_fetch` (public https addresses only, a time limit and a size cap), shows that version and
its sha512 integrity hash, and installs exactly that pair: the record is read again, the tarball is downloaded, and its
sha512 must equal the published `dist.integrity` before anything is written. Only three files are read out of the
tarball in memory (package.json, the licence and the UMD bundle); nothing in it is run here. The bundle goes into the
data folder with a record of the version, the integrity hash and the bundle's sha256, which is checked again before
each export. Updating is the same explicit check and install, never automatic. Exports of pages with timelines get the
bundle as its own asset with the licence as a comment; Settings > About shows the licence while it is installed."""
import base64
import hashlib
import hmac
import io
import json
import re
import shutil
import tarfile
import threading
import time
from uuid import uuid4

from fastapi import APIRouter
from pydantic import BaseModel

from . import outside_fetch
from .config import DATA_DIR
from .engine import EngineError

router = APIRouter()
PACKAGE = 'animejs'
REGISTRY = 'https://registry.npmjs.org/animejs'
TARBALL = 'https://registry.npmjs.org/animejs/-/animejs-{version}.tgz'
FOLDER = DATA_DIR / 'plugins' / 'timeline'
BUNDLE = 'package/dist/bundles/anime.umd.min.js'
LICENCES = ('package/LICENSE.md', 'package/LICENSE', 'package/LICENSE.txt')
CAPS = {'package/package.json': 256 * 1024, BUNDLE: 2 * 1024 * 1024}
LICENCE_CAP = 64 * 1024
VERSION = re.compile(r'\d{1,4}\.\d{1,4}\.\d{1,4}(?:-[0-9A-Za-z.]{1,24})?')
_guard = threading.Lock()
_cache: dict = {}


class Install(BaseModel):
    version: str
    integrity: str


def _sha512(data: bytes) -> str:
    return 'sha512-' + base64.b64encode(hashlib.sha512(data).digest()).decode('ascii')


def _integrity_ok(value) -> bool:
    if not isinstance(value, str) or not value.startswith('sha512-') or len(value) != 95:
        return False
    try:
        return len(base64.b64decode(value[7:], validate=True)) == 64
    except ValueError:
        return False


def record() -> dict | None:
    """The installed plugin as recorded, or None. A bundle whose bytes no longer match the recorded sha256 counts as not
    installed, so a changed file on disk never reaches an export."""
    path = FOLDER / 'plugin.json'
    try:
        stamp = path.stat().st_mtime_ns
    except OSError:
        return None
    if _cache.get('stamp') == stamp:
        return _cache.get('record')
    found = None
    try:
        data = json.loads(path.read_text(encoding='utf-8'))
        bundle = FOLDER / data['version'] / 'anime.umd.min.js'
        if VERSION.fullmatch(data.get('version', '')) and hashlib.sha256(bundle.read_bytes()).hexdigest() == data.get('sha256'):
            found = data
    except (OSError, ValueError, KeyError, TypeError):
        found = None
    _cache.update(stamp=stamp, record=found)
    return found


def _public(data: dict | None) -> dict | None:
    if not data:
        return None
    return {key: data.get(key) for key in ('version', 'integrity', 'sha256', 'license', 'copyright', 'installedAt', 'source')}


def _meta(path: str) -> dict:
    body, _media, _host = outside_fetch._get(f'{REGISTRY}/{path}', 'registry')
    try:
        data = json.loads(body.decode('utf-8'))
    except (UnicodeDecodeError, ValueError) as error:
        raise EngineError('The npm registry answered with something that is not a package record.', 502) from error
    version = data.get('version') if isinstance(data, dict) else None
    dist = data.get('dist') if isinstance(data, dict) else None
    if data.get('name') != PACKAGE or not isinstance(version, str) or not VERSION.fullmatch(version) or not isinstance(dist, dict):
        raise EngineError('The npm registry record for anime.js is not in the expected form, so nothing was installed.', 502)
    if not _integrity_ok(dist.get('integrity')) or dist.get('tarball') != TARBALL.format(version=version):
        raise EngineError('The npm registry record for anime.js has no sha512 integrity hash or an unexpected download address, so nothing was installed.', 502)
    return {'version': version, 'integrity': dist['integrity'], 'tarball': dist['tarball'], 'size': dist.get('unpackedSize') if isinstance(dist.get('unpackedSize'), int) else None}


def _read(archive: tarfile.TarFile, name: str, cap: int) -> bytes:
    try:
        member = archive.getmember(name)
    except KeyError as error:
        raise EngineError(f'The anime.js package has no {name.removeprefix("package/")}, so nothing was installed.', 502) from error
    if not member.isreg() or member.size > cap:
        raise EngineError(f'{name.removeprefix("package/")} in the anime.js package is not a plain file of the expected size, so nothing was installed.', 502)
    handle = archive.extractfile(member)
    return handle.read(cap + 1) if handle else b''


def _unpack(body: bytes, version: str) -> tuple[bytes, str, str]:
    try:
        with tarfile.open(fileobj=io.BytesIO(body), mode='r:gz') as archive:
            package = json.loads(_read(archive, 'package/package.json', CAPS['package/package.json']).decode('utf-8'))
            bundle = _read(archive, BUNDLE, CAPS[BUNDLE])
            names = set(archive.getnames())
            licence_name = next((name for name in LICENCES if name in names), None)
            if not licence_name:
                raise EngineError('The anime.js package has no licence file, so nothing was installed.', 502)
            licence = _read(archive, licence_name, LICENCE_CAP).decode('utf-8')
    except (tarfile.TarError, OSError, UnicodeDecodeError, ValueError) as error:
        raise EngineError('The anime.js package could not be read, so nothing was installed.', 502) from error
    if package.get('name') != PACKAGE or package.get('version') != version or package.get('license') != 'MIT':
        raise EngineError('The anime.js package names another package, version or licence than the registry record, so nothing was installed.', 502)
    if 'Permission is hereby granted' not in licence or 'MIT' not in licence:
        raise EngineError('The anime.js package does not carry the MIT licence text, so nothing was installed.', 502)
    try:
        text = bundle.decode('utf-8')
    except UnicodeDecodeError as error:
        raise EngineError('The anime.js bundle is not text, so nothing was installed.', 502) from error
    if 'createTimeline' not in text:
        raise EngineError('The anime.js bundle has no timelines, so it was not installed.', 502)
    copyright = next((line.strip() for line in licence.splitlines() if line.strip().lower().startswith('copyright')), 'Copyright Julian Garnier')
    return bundle, licence, copyright[:200]


def check() -> dict:
    latest = _meta('latest')
    installed = _public(record())
    return {'latest': latest, 'installed': installed, 'update': installed is None or installed['version'] != latest['version'] or installed['integrity'] != latest['integrity']}


def install(version: str, integrity: str) -> dict:
    if not isinstance(version, str) or not VERSION.fullmatch(version) or not _integrity_ok(integrity):
        raise EngineError('Check for the latest anime.js first; install takes the version and hash that the check showed.')
    with _guard:
        meta = _meta(version)
        if not hmac.compare_digest(meta['integrity'], integrity):
            raise EngineError(f'The registry now lists another hash for anime.js {version} than the one you were shown, so nothing was installed. Check again.', 409)
        body, _media, _host = outside_fetch._get(meta['tarball'], 'package')
        if not hmac.compare_digest(_sha512(body), meta['integrity']):
            raise EngineError(f'The downloaded anime.js {version} does not match the sha512 hash the registry publishes, so it was refused and nothing was installed.', 502)
        bundle, licence, copyright = _unpack(body, version)
        FOLDER.mkdir(parents=True, exist_ok=True)
        pending = FOLDER / ('.pending-' + uuid4().hex)
        pending.mkdir()
        try:
            (pending / 'anime.umd.min.js').write_bytes(bundle)
            (pending / 'LICENSE.md').write_text(licence, encoding='utf-8')
            target = FOLDER / version
            if target.exists():
                shutil.rmtree(target)
            pending.rename(target)
        except OSError:
            shutil.rmtree(pending, ignore_errors=True)
            raise
        data = {'name': PACKAGE, 'version': version, 'integrity': meta['integrity'], 'tarball': meta['tarball'], 'sha256': hashlib.sha256(bundle).hexdigest(),
                'license': 'MIT', 'copyright': copyright, 'licenseText': licence, 'installedAt': time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime()), 'source': REGISTRY}
        temporary = FOLDER / ('.plugin-' + uuid4().hex + '.json')
        temporary.write_text(json.dumps(data, indent=2), encoding='utf-8')
        temporary.replace(FOLDER / 'plugin.json')
        for other in FOLDER.iterdir():
            if other.is_dir() and other.name != version:
                shutil.rmtree(other, ignore_errors=True)
        _cache.clear()
        return {'installed': _public(record())}


def remove() -> dict:
    with _guard:
        shutil.rmtree(FOLDER, ignore_errors=True)
        _cache.clear()
    return {'installed': None}


def export_params(params: dict) -> dict:
    """The export parameters with the installed version, so the engine links pages to it; unchanged when none is installed."""
    found = record()
    return {**params, 'animeJs': {'version': found['version']}} if found else params


def _comment(data: dict) -> str:
    text = data.get('licenseText', '').replace('*/', '* /')
    return (f'/*! anime.js {data["version"]} (https://animejs.com), {data["copyright"]}. Released under the MIT licence below. '
            f'Downloaded by FormWeb from {REGISTRY}, sha512 {data["integrity"]}.\n{text}\n*/\n')


def attach(result: dict) -> dict:
    """Adds the installed bundle, its licence first, to an export whose pages link it."""
    paths = {file['path'] for file in result.get('files', [])}
    if 'assets/timelines.js' not in paths:
        return result
    found = record()
    wanted = f'assets/vendor/anime-{found["version"]}.umd.min.js' if found else ''
    if not found or not any(wanted in file.get('content', '') for file in result['files'] if file['path'].endswith('.html')):
        warning = 'The Timeline (anime.js) plugin changed or was removed during this export, so its pages cannot play their timelines. Export again.'
        return {**result, 'warnings': list(result.get('warnings', [])) + [warning]}
    bundle = (FOLDER / found['version'] / 'anime.umd.min.js').read_text(encoding='utf-8')
    return {**result, 'files': [*result['files'], {'path': wanted, 'content': _comment(found) + bundle}]}


def notice() -> str:
    """The licence of the installed plugin for Settings > About, or nothing."""
    found = record()
    if not found:
        return ''
    return (f'\n\n================================================================================\nanime.js {found["version"]} (Timeline plugin, installed by you)\n'
            f'Optional download from {REGISTRY}, sha512 {found["integrity"]}. MIT licence, {found["copyright"]}.\n'
            '================================================================================\n\n' + found.get('licenseText', ''))


@router.get('/api/plugins/timeline')
def plugin_status():
    return {'installed': _public(record()), 'source': REGISTRY}


@router.post('/api/plugins/timeline/check')
def plugin_check():
    return check()


@router.post('/api/plugins/timeline/install')
def plugin_install(payload: Install):
    return install(payload.version, payload.integrity)


@router.delete('/api/plugins/timeline')
def plugin_remove():
    return remove()
