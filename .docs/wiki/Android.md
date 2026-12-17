# Android

FormWeb for Android (new in v0.45.0) is the desktop app's own window and engine packed into an APK for Android 14 or later on arm64. Chaquopy runs the engine's Python (`backend/app`, started by `backend/formweb_android.py`) inside the app on 127.0.0.1, the Rust document engine runs as its own process, FormSlot ships as its own program, and an Android WebView shows the window. The shell is FormPDF's Android shell with FormWeb's names. The APK is built by formcompiler's experimental `android` extra; it has not been run on a physical device or emulator from this repository. The user's view is [[Manual-Android]].

## Layout

| Path | What lives there |
| --- | --- |
| `setup/build_android` | Builds `release-dist/formweb-<version>-android-arm64.apk` in seven steps: the window, Android wheels no index publishes, the engine for `aarch64-linux-android`, FormSlot, staging for Chaquopy, the notices, Gradle |
| `setup/android_wheels.py` | Builds the Python wheels the build needs that no package index publishes for Android |
| `setup/notices_android.py` | Writes the APK's own third-party notices, with kept texts in `legal/android` |
| `android/app/build.gradle.kts` | Application id `ai.nodemode.formweb`, `minSdk 34`, `targetSdk 35`, `arm64-v8a`, Chaquopy 17.2.0 with Python 3.13 |
| `android/app/src/main/java/ai/nodemode/formweb/MainActivity.kt` | The WebView, opened and shared files, downloads saved with ACTION_CREATE_DOCUMENT |
| `android/app/src/main/java/ai/nodemode/formweb/Engine.kt` | Starts the engine's Python and the document engine, hands the window key to the page |
| `android/app/src/main/java/ai/nodemode/formweb/Termux.kt` | The family's shared Termux bridge (copied unchanged except the package line) |
| `android/app/src/main/java/ai/nodemode/formweb/EngineProvider.kt` | The family's shared provider, authority `ai.nodemode.formweb.engine`: tells other Form apps signed with the same key the engine's address, window key and MCP path |
| `android/app/src/main/java/ai/nodemode/formweb/Secrets.kt` | Wraps the provider key file's key with an Android Keystore key |
| `backend/formweb_android.py` | The engine's entry point on Android |
| `backend/requirements_android.txt` | The Python packages for Chaquopy |
| `backend/app/android_files.py` | Serves opened files to the window from `/api/android/opened/[name]` |
| `frontend/src/ui/android.ts` | Reads the form factor, catches downloads, opens shared files, talks to Termux |
| `frontend/src/dock-termux.ts` | The dock's Termux agents tab |
| `android/HASHOUT_LOG.md` | Decisions for the shell |

## How it works

1. `MainActivity.kt` starts the engine (`Engine.kt`): Chaquopy runs `backend/formweb_android.py`, and the service starts `lib/arm64-v8a/libformweb_core.so` (`FORMWEB_CORE_BIN`). Programs ship in `jniLibs` as `lib*.so` and are extracted at install, because Android does not run programs from an app's writable storage.
2. The service serves the window from `formweb_res/frontend_dist` and the library from `formweb_res/library`; data lives under the app's own `files/FormWeb`.
3. The window key is handed to the page at document start; `FORMWEB_WINDOW_KEY_STDOUT=1` closes the bootstrap route so no other page on the device can claim it.
4. The window reads `window.__FORM_PLATFORM__` (`desktop` from 1024 dp with a mouse or touchpad, `tablet` from 600 dp, else `phone`) and sets `fw-android` and `fw-form-*` classes.
5. Opened and shared `.fweb` and `.fpub` files are copied to `files/FormWeb/Inbox`, then read once by the page and loaded as File > Import does.
6. A blob or data download in the page is caught before the WebView drops it, passed to the shell as base64, written to `files/FormWeb/Outbox`, and saved where the person chooses with `ACTION_CREATE_DOCUMENT`; the copy is deleted afterwards.
7. The dock shows only Termux agents, AI providers and Ollama. Claude Code, Codex, OpenCode and Grok Build run in Termux through `Termux.kt`.

## The contract

1. Every save goes through ACTION_CREATE_DOCUMENT. Never write into shared storage directly.
2. Keep `Termux.kt` and `EngineProvider.kt` identical to the family's copies apart from the package line.
3. A feature that cannot work on Android says so in the window; it does not fail silently. Today that is terminal tabs, building code components, and `.fig` files compressed with Zstandard (`zstandard` is not packaged for Android).
4. A new Python dependency needs an Android wheel: check `backend/requirements_android.txt` and `setup/android_wheels.py`.
5. The provider is cleared when the engine stops, fails to start or exits.

## Gotchas

- Pillow is Chaquopy's 11.0.0 (the desktop pins 12.3.0) and cryptography Chaquopy's 42.0.8.
- The APK is signed with the family key only when the four `FORMAI_ANDROID_*` variables are set; otherwise with the debug key, and the two cannot update each other.
- The build needs Java 17, the Android SDK, Node 22, `python3.13`, Rust with `aarch64-linux-android`, and a FormSlot checkout (`FORMSLOT_SRC`, default `../formslot`).
- A green Android extra means the APK built, not that it starts. Treat Android as in testing.

## Related

[[Architecture]] · [[Releasing]] · [[Manual-Android]] · `android/README.md`
