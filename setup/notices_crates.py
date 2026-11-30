"""The Rust crates FormWeb ships and their licence files, for setup/notices.py.

Two workspaces end up in the installers: src-tauri (the desktop shell, with the GPU renderer as a path crate) and native
(the document engine binary, formweb-core, frozen into the engine). The crates are read from each lock file by walking the
dependencies of the shipped root, so a crate only another tool in the workspace uses is not listed. Licence texts come from
cargo metadata when it answers, else straight from the local cargo registry."""

import glob
import json
import os
import re
import subprocess
import tomllib
from typing import Dict, List, Optional, Tuple

ROOTS = (("src-tauri", "formweb"), ("native", "formweb-core"))
LICENCE_PREFIXES = ("LICENSE", "LICENCE", "COPYING", "NOTICE", "COPYRIGHT", "UNLICENSE", "AUTHORS")
# Standard texts for a crate that ships no licence file but whose licence is a fixed text with no copyright line to fill in.
STANDARD_TEXTS = {"MPL-2.0": os.path.join("legal", "spdx", "MPL-2.0.txt")}
# Upstream licence texts for a crate that ships no licence file: legal/licence-texts/crate/<name>-<version>/ holds the
# files from the crate's repository (or the SPDX text with its holders) and a SOURCE.txt naming where each came from.
VENDORED_TEXTS = os.path.join("legal", "licence-texts", "crate")
SOURCE_FILE = "SOURCE.txt"
SOURCE_LINE = re.compile(r"^  (\S+): (https://\S+)$")
Crate = Tuple[str, str]


def locked_crates(workspace: str, root_name: str) -> List[Crate]:
    """Every registry crate the root depends on, directly or not, as (name, version) from the workspace's Cargo.lock."""
    with open(os.path.join(workspace, "Cargo.lock"), "rb") as handle:
        packages = tomllib.load(handle)["package"]
    versions: Dict[str, List[str]] = {}
    for package in packages:
        versions.setdefault(package["name"], []).append(package["version"])
    by_key = {(p["name"], p["version"]): p for p in packages}
    root = next(p for p in packages if p["name"] == root_name)
    seen, queue = set(), [(root["name"], root["version"])]
    while queue:
        key = queue.pop()
        for spec in by_key[key].get("dependencies", []):
            dep = _dependency(spec, versions)
            if dep not in seen:
                seen.add(dep)
                queue.append(dep)
    return sorted(crate for crate in seen if "source" in by_key[crate])


def shipped_crates(repo: str) -> List[Crate]:
    """The union of the registry crates of every shipped root."""
    found = set()
    for folder, root_name in ROOTS:
        found.update(locked_crates(os.path.join(repo, folder), root_name))
    return sorted(found)


def _dependency(spec: str, versions: Dict[str, List[str]]) -> Crate:
    parts = spec.split(" ")
    if len(parts) >= 2:
        return parts[0], parts[1]
    return parts[0], versions[parts[0]][0]


def cargo_metadata(repo: str, offline: bool) -> Dict[Crate, dict]:
    """cargo metadata for every shipped workspace, or what it could answer; an empty answer falls back to the registry."""
    cargo = os.environ.get("CARGO", "cargo")
    command = [cargo, "metadata", "--format-version", "1", "--locked"] + (["--offline"] if offline else [])
    found: Dict[Crate, dict] = {}
    for folder, _root in ROOTS:
        try:
            done = subprocess.run(command, cwd=os.path.join(repo, folder), capture_output=True, text=True, check=True, timeout=900)
        except (OSError, subprocess.SubprocessError):
            continue
        found.update({(p["name"], p["version"]): p for p in json.loads(done.stdout)["packages"]})
    return found


def _registry_manifest(crate: Crate) -> Optional[str]:
    home = os.environ.get("CARGO_HOME", os.path.join(os.path.expanduser("~"), ".cargo"))
    found = glob.glob(os.path.join(home, "registry", "src", "*", f"{crate[0]}-{crate[1]}", "Cargo.toml"))
    return found[0] if found else None


def _from_manifest(path: str) -> dict:
    with open(path, "rb") as handle:
        package = tomllib.load(handle).get("package", {})
    return {"license": package.get("license"), "license_file": package.get("license-file"),
            "repository": package.get("repository"), "manifest_path": path}


def describe(crate: Crate, metadata: Dict[Crate, dict], repo: str = "") -> dict:
    """The crate's SPDX licence, repository and licence files, and whether its files were there (state): files, standard
    (none shipped, the standard text of its licence used), no-files or missing (not in the registry here)."""
    meta = metadata.get(crate)
    if meta is None:
        manifest = _registry_manifest(crate)
        meta = _from_manifest(manifest) if manifest else {}
    folder = os.path.dirname(meta["manifest_path"]) if meta.get("manifest_path") else None
    present = bool(folder and os.path.isdir(folder))
    files = _licence_files(folder, meta.get("license_file")) if present else []
    state = "files" if files else ("no-files" if present else "missing")
    standard = STANDARD_TEXTS.get(meta.get("license") or "")
    vendored = _vendored(crate, repo) if state == "no-files" else None
    if vendored:
        files, state = vendored, "vendored"
    elif state == "no-files" and standard and os.path.isfile(os.path.join(repo, standard)):
        with open(os.path.join(repo, standard), encoding="utf-8") as handle:
            files, state = [(os.path.basename(standard) + " (standard text)", handle.read())], "standard"
    return {
        "licence": meta.get("license") or ("see licence file" if meta.get("license_file") else "unknown here"),
        "source": meta.get("repository") or f"https://crates.io/crates/{crate[0]}/{crate[1]}",
        "files": files,
        "state": state,
        "sources": _sources(crate, repo) if state == "vendored" else [],
    }


def _vendored_folder(crate: Crate, repo: str) -> str:
    return os.path.join(repo, VENDORED_TEXTS, f"{crate[0]}-{crate[1]}")


def _vendored(crate: Crate, repo: str) -> List[Tuple[str, str]]:
    """The licence files kept in the repository for a crate that publishes none, without their SOURCE.txt."""
    folder = _vendored_folder(crate, repo)
    if not (repo and os.path.isfile(os.path.join(folder, SOURCE_FILE))):
        return []
    files = []
    for name in sorted(os.listdir(folder)):
        if name != SOURCE_FILE and os.path.isfile(os.path.join(folder, name)):
            with open(os.path.join(folder, name), encoding="utf-8") as handle:
                files.append((name, handle.read()))
    return files


def _sources(crate: Crate, repo: str) -> List[Tuple[str, str]]:
    """(file, URL at its commit or tag) for each kept file, as its SOURCE.txt lists them."""
    with open(os.path.join(_vendored_folder(crate, repo), SOURCE_FILE), encoding="utf-8") as handle:
        return [(m.group(1), m.group(2)) for m in map(SOURCE_LINE.match, handle.read().splitlines()) if m]


def _licence_files(folder: str, named: Optional[str]) -> List[Tuple[str, str]]:
    names = sorted(name for name in os.listdir(folder) if name.upper().startswith(LICENCE_PREFIXES)
                   and os.path.isfile(os.path.join(folder, name)))
    if named and named not in names and os.path.isfile(os.path.join(folder, named)):
        names.append(named)
    files = []
    for name in names:
        with open(os.path.join(folder, name), "r", encoding="utf-8", errors="replace") as handle:
            files.append((name, handle.read()))
    return files
