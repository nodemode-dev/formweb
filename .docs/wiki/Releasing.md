# Releasing

A release contains the complete source repository, actual Git history, a separate planning sidecar and the harness instructions. Version numbers use three dot-separated integers with a lowercase `v` in tags and archive names.

| Deliverable | Root |
| --- | --- |
| `formweb_vX.Y.Z.zip` | `formweb/` including `.git/` |
| `formweb_planning_docs_sidecar_vX.Y.Z.zip` | `formweb_planning_docs_sidecar/` |
| Standalone harness when supplied | `formweb-harness/` |

The planning sidecar contains DEV_PLAN, BUILD_NOTES, TEST_PLAN, the root HASHOUT_LOG, dev-wise, research, parity audits, verification records and observation data. As in formvis and formlit, the source repository keeps only `frontend/HASHOUT_LOG.md` and `backend/HASHOUT_LOG.md`, user guides in `docs/`, and the current comparison in `docs/comparisons/` (refreshed with `./formweb comparisons embed`). The full source archive excludes `venv`, `node_modules`, `target`, `dist`, `.env`, databases, cache and generated project output.

Before the final version commit, build all three layers, inspect actual editor behavior and run skill mirror checks. Update the release manual, README, changelog, parity and wiki status. Then change the Rust workspace version, backend version, frontend package/lockfile/version module and other explicit version references by hand. Make the version bump the last coherent commit.

Verify clean Git status, commit identity (`nodemode-ai <mackin@nodemode.ai>` on nodemode-ai's own work; a contributor, and any chat or agent working for one, commits under the contributor's own name and GitHub email, and nobody else's commits are re-authored, re-signed, squashed or rebased), branch and tag, and `git fsck`. Re-extract the source archive into a temporary folder and confirm `.git`, executable launchers, all source/config files and the sidecar's document inventory.

The local release process does not push a Git remote, create a GitHub release or deploy a website. FormWeb's own GitHub Actions only run the checks, on main, on pull requests and on `compile_vX.Y.Z` branches; they never build installable packages or create releases. The wiki workflow is separate: it publishes `.docs/wiki/` after a push to main that changes it, and needs a GitHub wiki that has one page already. A release changes `Home.md`, so every release publishes the wiki.

## The version sites

The last commit of a release is `chore(release): X.Y.Z`. The v0.45.0 release commit (`git show --stat dd8e5b05`) changed these, and every release changes the same set by hand:

| File | What changes |
| --- | --- |
| `VERSION` | The version |
| `src-tauri/tauri.conf.json` | The version formcompiler's gate reads |
| `src-tauri/Cargo.toml`, `src-tauri/Cargo.lock` | The desktop shell's version |
| `native/Cargo.toml`, `native/Cargo.lock` | The engine workspace's version |
| `backend/app/config.py` | The service's version |
| `frontend/package.json`, `frontend/package-lock.json` | The window's version |
| `README.md` | The version badges |
| `.claude/skills/formweb-harness/SKILL.md`, `.agents/skills/formweb-harness/SKILL.md` | The harness skill's version line, kept identical |
| `.docs/wiki/Home.md` | The `Release version: X.Y.Z.` line at the top, which `backend/tests/test_f4_versions.py` reads |
| `CHANGELOG.md` | The new `## X.Y.Z · date` section |

## The pull request flow

Work lands on main through a pull request that the owner's `fpush` signs, opens and merges with a merge commit once CI passes. Never squash: the commits and their signatures must stay. Commit hashes change when the owner signs, so PR bodies leave them out.

## formcompiler builds the release

The native macOS, Windows and Linux desktop packages and the Android APK are built and released by formcompiler (`nodemode-dev/formcompiler`), the release pipeline for every form* app; the README's Download table links them.

1. After the release commit merges, the owner runs `formai-build`, which creates or moves `compile_vX.Y.Z` to main's head (by hand: `git push origin main:refs/heads/compile_vX.Y.Z`).
2. formcompiler's watch picks it up, checks that `src-tauri/tauri.conf.json` names X.Y.Z and that `ci.yml` passed on that exact commit, then runs the desktop builds (`./build_app --no-install` on macOS, `FORMWEB_BUNDLES=deb,rpm,appimage ./build_app` on Linux, `call build_app.bat` on Windows).
3. The experimental `android` extra runs `setup/build_android "$FORMCOMPILER_VERSION"` with Node 22, Python 3.13, Java 17 and Rust for `aarch64-linux-android`, signs the APK with the family key, and adds `formweb-X.Y.Z-android-arm64.apk` to the release. An APK failure never blocks the desktop release.
4. The draft `vX.Y.Z` opens on this repository's release page; the owner publishes it, and the download store and update feeds follow.

Signing secrets live only in formcompiler. `./build_app` builds the same desktop app locally for a check; this repository never builds or signs a release package, and its checks do not launch one, so each package's distribution still needs its own verification.
