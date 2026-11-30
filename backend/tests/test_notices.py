"""THIRD-PARTY-NOTICES.txt: the engine serves it for Settings > About, it ships in the desktop bundle and the frozen
engine, and setup/notices.py --check finds what it misses."""

import importlib.util
import json
import shutil
import sys
from pathlib import Path

import pytest

REPO = Path(__file__).resolve().parents[2]
NOTICES = REPO / "THIRD-PARTY-NOTICES.txt"


def notices_module():
    sys.path.insert(0, str(REPO / "setup"))
    try:
        spec = importlib.util.spec_from_file_location("formweb_notices", REPO / "setup" / "notices.py")
        module = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(module)
        return module
    finally:
        sys.path.remove(str(REPO / "setup"))


def test_the_engine_serves_the_third_party_notices_as_plain_text(client):
    answer = client.get("/api/notices")
    assert answer.status_code == 200 and answer.headers["content-type"].startswith("text/plain")
    for line in ("runtime: python ", "python: fastapi 0.143.0", "python: pywinpty 3.0.5", "python: pyinstaller 6.16.0",
                 "npm: @xterm/xterm 6.0.0", "npm: @fontsource/inter 5.3.0", "crate: tauri ", "crate: serde_json "):
        assert line in answer.text


def test_missing_notices_are_reported_not_invented(client, tmp_path, monkeypatch):
    from app import notices_route

    monkeypatch.setattr(notices_route, "notices_path", lambda: tmp_path / "none.txt")
    answer = client.get("/api/notices")
    assert answer.status_code == 404 and "THIRD-PARTY-NOTICES.txt" in answer.json()["detail"]


def test_the_desktop_bundle_and_the_frozen_engine_carry_the_notices():
    resources = json.loads((REPO / "src-tauri" / "tauri.conf.json").read_text(encoding="utf-8"))["bundle"]["resources"]
    assert resources["../THIRD-PARTY-NOTICES.txt"] == "THIRD-PARTY-NOTICES.txt"
    assert '--add-data "$FORMWEB_ROOT/THIRD-PARTY-NOTICES.txt:."' in (REPO / "setup" / "freeze_backend").read_text(encoding="utf-8")
    assert '--add-data "%ROOT%\\THIRD-PARTY-NOTICES.txt;."' in (REPO / "setup" / "freeze_backend.bat").read_text(encoding="utf-8")


def test_the_committed_notices_cover_what_ships():
    assert notices_module().check() == []


def test_every_section_has_a_full_text_or_says_why_not():
    module = notices_module()
    sections = module.parse(NOTICES.read_text(encoding="utf-8"))
    assert sections and all(section.files or section.note for section in sections)
    mpl = [s for s in sections if s.kind == "crate" and s.licence == "MPL-2.0"]
    assert mpl and all("Mozilla Public License Version 2.0" in s.files[0][1] for s in mpl)


def test_a_crate_that_ships_no_licence_file_carries_its_kept_upstream_texts_and_their_source():
    module = notices_module()
    sections = module.parse(NOTICES.read_text(encoding="utf-8"))
    kept = [s for s in sections if s.kind == "crate" and "upstream ones, kept in" in s.note]
    assert kept and not [s for s in sections if s.note == module.CRATE_NOTES["no-files"]]
    for section in kept:
        folder = REPO / "legal" / "licence-texts" / "crate" / f"{section.name}-{section.version}"
        assert (folder / "SOURCE.txt").is_file()
        assert [name for name, _ in section.files] == sorted(p.name for p in folder.iterdir() if p.name != "SOURCE.txt")
        assert "https://" in section.note


def test_rendering_a_parsed_file_gives_the_same_file():
    module = notices_module()
    text = NOTICES.read_text(encoding="utf-8")
    assert module.render(module.parse(text)) == text


@pytest.fixture()
def copy(tmp_path, monkeypatch):
    module = notices_module()
    root = tmp_path / "repo"
    for rel in ("backend/requirements.txt", "backend/requirements_desktop.txt", "frontend/package-lock.json",
                "src-tauri/Cargo.lock", "native/Cargo.lock", "THIRD-PARTY-NOTICES.txt"):
        (root / rel).parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(REPO / rel, root / rel)
    monkeypatch.setattr(module, "REPO", str(root))
    return module, root


def test_the_check_names_a_new_npm_package_and_one_that_no_longer_ships(copy):
    module, root = copy
    lock = json.loads((root / "frontend/package-lock.json").read_text(encoding="utf-8"))
    lock["packages"]["node_modules/left-pad"] = {"version": "1.3.0", "license": "WTFPL"}
    del lock["packages"]["node_modules/@xterm/addon-fit"]
    (root / "frontend/package-lock.json").write_text(json.dumps(lock), encoding="utf-8")
    problems = module.check(str(root / "THIRD-PARTY-NOTICES.txt"))
    assert "npm left-pad 1.3.0 ships but has no notice" in problems
    assert "npm @xterm/addon-fit 0.11.0 has a notice but no longer ships" in problems


def test_the_check_names_a_crate_at_another_version(copy):
    module, root = copy
    lock = root / "native/Cargo.lock"
    lock.write_text(lock.read_text(encoding="utf-8").replace('name = "itoa"\nversion = "1.0.18"', 'name = "itoa"\nversion = "1.0.99"')
                    .replace('"itoa 1.0.18"', '"itoa 1.0.99"'), encoding="utf-8")
    problems = module.check(str(root / "THIRD-PARTY-NOTICES.txt"))
    assert "crate itoa 1.0.99 ships but has no notice" in problems


def test_the_check_names_a_pin_the_notices_do_not_list(copy):
    module, root = copy
    path = root / "backend/requirements.txt"
    path.write_text(path.read_text(encoding="utf-8").replace("segno==1.6.6", "segno==1.7.0"), encoding="utf-8")
    assert "python segno 1.7.0 is pinned but the notices list 1.6.6" in module.check(str(root / "THIRD-PARTY-NOTICES.txt"))


def test_the_check_fails_when_the_file_is_missing(copy):
    module, root = copy
    (root / "THIRD-PARTY-NOTICES.txt").unlink()
    assert module.check(str(root / "THIRD-PARTY-NOTICES.txt")) == ["THIRD-PARTY-NOTICES.txt is missing"]


def test_extras_are_followed_and_markers_are_read_for_every_system():
    module = notices_module()
    assert module._wanted('uvloop>=0.15.1; (sys_platform != "win32" and (sys_platform != "cygwin" and platform_python_implementation != "PyPy")) and extra == "standard"',
                          frozenset({"standard"})) == ("uvloop", frozenset())
    assert module._wanted('uvloop>=0.15.1; extra == "standard"', frozenset()) is None
    assert module._wanted('pywin32>=310; sys_platform == "win32"', frozenset()) == ("pywin32", frozenset())
    assert module._wanted('foo; sys_platform == "emscripten"', frozenset()) is None
    assert module.requirement_roots()["uvicorn"] == ("0.54.0", frozenset({"standard"}))
    assert module.requirement_roots()["pyinstaller"][0] == "6.16.0"
