"""FormPortal's data root, apps folder and install records, read the way FormPortal reads them (formportal/core/src/portal.rs:
apps_dir, app_dir, app_base). Shared shape across the Form family: portal_root(), apps_folder(product), install_path(product,
channel)."""
from __future__ import annotations

import json
import os
import sys
from pathlib import Path

PREFS_FILE = 'preferences.json'
STATE_FILE = 'installed.json'
NAMES = {'formvis': 'FormVis', 'formlit': 'FormLit'}


def _home() -> Path:
    return Path(os.environ.get('HOME') or os.environ.get('USERPROFILE') or Path.home())


def portal_root() -> Path:
    given = os.environ.get('FORMPORTAL_ROOT', '').strip()
    if given:
        return Path(given)
    if sys.platform == 'darwin':
        support = _home() / 'Library' / 'Application Support'
        new, old = support / 'studio.formai.portal', support / 'dev.formai.portal'
        return old if old.is_dir() and not new.exists() else new
    if os.name == 'nt':
        base = os.environ.get('LOCALAPPDATA')
        return (Path(base) if base else _home() / 'AppData' / 'Local') / 'FormPortal'
    base = os.environ.get('XDG_DATA_HOME')
    return (Path(base) if base else _home() / '.local' / 'share') / 'formportal'


def _read(path: Path) -> dict:
    try:
        data = json.loads(path.read_text(encoding='utf-8'))
    except (OSError, ValueError):
        return {}
    return data if isinstance(data, dict) else {}


def _chosen(value) -> Path | None:
    return Path(value) if isinstance(value, str) and value.strip() else None


def apps_folder(product: str, root: Path | None = None) -> Path:
    base = root or portal_root()
    prefs = _read(base / PREFS_FILE)
    folders = prefs.get('app_folders')
    own = _chosen(folders.get(product)) if isinstance(folders, dict) else None
    return own or _chosen(prefs.get('apps_folder')) or base / 'apps'


def install_path(product: str, channel: str = 'stable', root: Path | None = None) -> Path | None:
    state = _read((root or portal_root()) / STATE_FILE)
    for install in state.get('installs') or []:
        if isinstance(install, dict) and install.get('product') == product and install.get('channel') == channel:
            path = (install.get('current') or {}).get('path')
            return Path(path) if isinstance(path, str) and path else None
    return None


def is_portal_install(product: str, path: Path, root: Path | None = None) -> bool:
    folder = apps_folder(product, root) / product
    try:
        return path.resolve().is_relative_to(folder.resolve())
    except OSError:
        return path.is_relative_to(folder)


def start_hint(product: str, variable: str) -> str:
    """How to start another Form app whose local service FormWeb uses: FormPortal's install when it records one, else the
    source checkout's command."""
    name = NAMES.get(product, product)
    if os.environ.get('FORMWEB_PLATFORM') == 'android':
        return f'Open {name} on this device, or set {variable} to where it runs.'
    path = install_path(product)
    if path and path.exists():
        where = 'FormPortal installed it in' if is_portal_install(product, path) else 'FormPortal records it in'
        return f'Open {name} ({where} {path}), or set {variable} to where it runs.'
    return f'Start {product} on this computer (install it with FormPortal, or in the {product} folder run ./{product} backend), or set {variable} to where it runs.'
