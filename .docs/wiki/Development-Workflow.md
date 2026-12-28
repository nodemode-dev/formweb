# Development workflow

Read the planning sidecar first when continuing a build. Then read `CLAUDE.md`, `AGENTS.md`, the relevant subsystem's HASHOUT_LOG and [[Architecture]]. This identifies the owning layer before source changes begin.

Keep edits to one named region at a time. Do not regenerate working files, apply source patches or perform unrelated formatting sweeps. New files are appropriate at existing feature boundaries. Rust owns document behavior; backend code owns services; frontend code owns display and input.

```bash
./formweb build
./formweb agents sync --check
./formweb doctor
```

The build compiles the release Rust core, typechecks/bundles the Vite editor and checks Python syntax. Skill sync verifies canonical and mirrored instructions are identical. Doctor reports local prerequisites and services; it is diagnostic, not a comprehensive test runner.

After a DOM change, verify a cold reload with CPU/network throttling and exercise the actual changed action. Existing controls, focus, typed input, selection and scroll must survive updates. Reserve asynchronous layout space and retain the old preview until its replacement is ready.

Update the manual, wiki contract, subsystem log and parity evidence in the same coherent change as behavior. Research establishes target requirements; implemented behavior determines grades. Do not raise a parity grade merely because a field or button exists.

New test code requires the owner's explicit request. Tests live in `native/crates/*/tests` (cargo), `backend/tests` (pytest) and `frontend/tests/unit` (vitest); `./formweb test` runs them all and [docs/TESTING.md](https://github.com/nodemode-dev/formweb/blob/main/docs/TESTING.md) says what a test must do to be accepted. Intended independent checks live in the planning sidecar's TEST_PLAN.md. Manual exercises and compiler checks may be run without inventing a matching test suite.

## Conventions

- Every decision of substance goes into the HASHOUT log of the layer it changes: `frontend/HASHOUT_LOG.md`, `backend/HASHOUT_LOG.md` or `android/HASHOUT_LOG.md`, dated in US Eastern time.
- No comments in code; the HASHOUT log and this wiki carry the reasons.
- Surgical edits: one named region at a time, by hand. No sed, codemods or applied patches.
- Versions are written with dots, `v1.2.3` in prose and tags, and every version site moves together (see [[Releasing]]).
- Every commit of nodemode-ai's own work has one author and committer, `nodemode-ai <mackin@nodemode.ai>`; a contributor, and any chat or agent working for one, commits under the contributor's own name and GitHub email, and nobody else's commits are re-authored, re-signed, squashed or rebased. No attribution or co-author lines.
- Labels can be renamed; command ids never change.

## What CI runs

`.github/workflows/ci.yml` runs on pushes to main and `compile_v*` branches and on pull requests:

| Job | Steps |
| --- | --- |
| `build` | `./formweb install`, `npm audit --audit-level=low` in `frontend/`, `./formweb build`, `npx vitest run`, Python syntax and the skill mirror check, `./formweb library check` and `./formweb library build --check`, shell syntax |
| `test` | Rust tests and the engine binary, `python setup/notices.py --check` (third-party notices cover what ships), `python -m pytest tests` |
| `window-build` | `cargo build --release --locked -p formweb-core`, the window build, packed for the next job |
| `window` | Playwright with Chromium, and the window smoke tests in `frontend/tests/window` split into eight parts |

The Android APK and the desktop packages are not built by CI; formcompiler builds them.

`.github/workflows/wiki.yml` publishes `.docs/wiki/` to the GitHub wiki after a push to main that changes it.

## When a check or a build fails

| Symptom | Cause | Fix |
| --- | --- | --- |
| CI fails at "Audit frontend packages" | `npm audit --audit-level=low` found an advisory, such as GHSA-p4f5-76q4-ffq7 in Vite 8.3.0 to 8.3.6 | Move the package to a fixed version by hand in `frontend/package.json`, let npm write the lock, and log it in `frontend/HASHOUT_LOG.md` |
| Skill mirror check fails | `.claude/skills` and `.agents/skills` differ | Run `./formweb agents sync`, then `./formweb agents sync --check` |
| Temporary files pile up in the data folder | A paste, load or save was killed | The backend removes its own temporaries older than 10 minutes at start and logs how many |
| An Intel Mac build does not start its engine | The frozen engine loaded an older OpenSSL than `cryptography` needs, as in v0.42.0 | Intel Macs use cryptography 48.0.1 (since v0.42.1), whose wheel carries its own OpenSSL |
| `setup/build_android` stops at once | A missing prerequisite | Its STOP line names it: `ANDROID_SDK_ROOT`, `python3.13`, npm, cargo, or an NDK |

Use the branch and release conventions in `.docs/BRANCHING.md`. Do not push, tag remotely, publish a wiki or change global client settings as a side effect of local authoring.
