# Branching and releases

FormWeb uses `main` with short-lived work branches. The archive contains the actual repository history; branch creation and remote pushes remain explicit owner actions.

| Branch | Purpose | Rule |
| --- | --- | --- |
| `main` | Reviewed application source | Keep Rust, backend, frontend and harness usable together |
| `feat/<area>-<purpose>` | New capability | Merge after build checks and observable verification |
| `fix/<area>-<purpose>` | Narrow repair | Keep unrelated code untouched |
| `docs/<purpose>` | Manual, wiki, parity or skill guidance | Update contracts alongside code |

Areas are `engine`, `backend`, `ui`, `mcp`, `cms`, `export` and `skills`. Coherent changes use Conventional Commits, for example `feat(engine): add responsive node styles`. Commits of nodemode-ai's own work identify `nodemode-ai <mackin@nodemode.ai>` as author and committer; a contributor, and any chat or agent working for one, commits under the contributor's own name and GitHub email, and nobody else's commits are re-authored, re-signed, squashed or rebased.

A release uses one shared version across the Rust workspace, backend version and frontend package/lockfile/version module, the desktop shell (`src-tauri`) and the README's version and status badges. The last commit in the release series bumps the version. Tags use lowercase `v` and three dot-separated integers, for example `v0.1.0`. A desktop release is a `compile_v0.1.0` branch cut from the bump commit; formcompiler (`nodemode-dev/formcompiler`) builds it and drafts `v0.1.0` on this repository's release page, and this repository never builds release packages. Release archives use `formweb_v0.1.0.zip` and `formweb_planning_docs_sidecar_v0.1.0.zip`.

Pull requests merge into `main` with a merge commit, never a squash, so every commit and its signature stays; the owner's `fpush` signs, opens and merges them. `main` is the release branch, and tags (`v*.*.*`, with dots) live only on it.

Before packaging, the working tree must be clean and `git fsck` must succeed. The source archive includes `.git` and excludes local dependencies, build output, credentials, databases and cache. The planning sidecar carries DEV_PLAN, BUILD_NOTES, TEST_PLAN, root HASHOUT_LOG and dev-wise. The repository retains each subsystem's living HASHOUT_LOG beside its code.

Suggested remote protections for the owner: require reviewed pull requests, the `ci` build job and an up-to-date branch before merging; prohibit force pushes on `main`. These settings are not applied by the local build.
