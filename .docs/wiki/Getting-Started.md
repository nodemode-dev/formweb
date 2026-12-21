# Getting started

## Download the app

The desktop apps and the Android APK are built and released by formcompiler, never by this repository. Each release `vX.Y.Z` carries the macOS, Windows and Linux installers and `formweb-X.Y.Z-android-arm64.apk`.

| Platform | Where |
| --- | --- |
| macOS, Windows, Linux | The README's Download table: `https://formai.tools/get/formweb/<platform>` (macos, windows or linux), or the release page |
| Android 14 or later, arm64 | The APK attached to the release; in testing, see [[Android]] and [[Manual-Android]] |

## Run from source

Install Node 22.12 or later, Python 3.12 and Rust stable, plus git. Keep the extracted `formweb/` folder intact, including its `.git` folder. Installation downloads the pinned frontend and backend packages and compiles the native engine.

```bash
cd formweb
./formweb install
./formweb boot
```

On Windows use `formweb.bat install` and `formweb.bat boot`. The checked-in client configurations use the macOS/Linux launcher; Windows client settings must point to this checkout's absolute `formweb.bat` path with argument `mcp`.

| Surface | Address |
| --- | --- |
| Vite editor | http://localhost:5240 |
| Vite preview port | http://localhost:5241 |
| FastAPI service | http://127.0.0.1:8240 |
| MCP Streamable HTTP | http://127.0.0.1:8240/mcp |

Use `./formweb doctor` to inspect tool availability, installed dependencies, the core binary, the frontend build and occupied ports. `./formweb install-core` compiles only the Rust workspace. `install-backend` and `install-frontend` update their respective dependencies.

| Task | macOS and Linux | Windows |
| --- | --- | --- |
| Install everything | `./formweb install` | `formweb.bat install` |
| Run in development (API and Vite) | `./formweb boot` | `formweb.bat boot` |
| Check prerequisites | `./formweb doctor` | `formweb.bat doctor` |
| Build engine and window | `./formweb build` | `formweb.bat build` |
| Serve the built editor | `./formweb serve` | `formweb.bat serve` |
| Run the tests | `./formweb test` | `formweb.bat test` |
| Build the desktop app locally | `./build_app` | `build_app.bat` |
| Build the Android APK (Linux or macOS) | `setup/build_android` | not supported |

The Linux desktop shell needs the WebKitGTK packages listed in "Desktop shell on Linux" of `docs/MANUAL.md`.

For a single production-mode process:

```bash
./formweb build
./formweb serve
```

Open http://127.0.0.1:8240. This serves the built editor alongside its API. Bindings remain loopback-only.

The backend configuration template is `backend/.env.example`. Local files such as `.env`, project databases and dependency folders are ignored by Git. Set `FORMWEB_DATA_DIR` to a durable folder if the checkout will be replaced. Since v0.20.2 the backend removes its own temporary files in that folder (`assets/.stage-*.part`, `tmp/project-*.fweb`, `tmp/load-*.fweb`, `projects/.pending-*`) when they are more than 10 minutes old at start (`sweep_stale_temporaries` in `backend/app/assets.py`, called from the `main.py` lifespan); symlinks, directories, younger files, publication `.pending` directories and FormPublisher's inbox are left alone. The default data location is `backend/data`.

Enable the editor's Agents switch before using MCP. `./formweb run mcp` (or `./formweb mcp`) lists its tools at any time and does the work through the running HTTP service, so start that first; it does not create another engine. The installed app takes `formweb-engine run mcp`, which opens FormWeb when a tool needs it. `run mcp --check` prints the version and the number of tools.
