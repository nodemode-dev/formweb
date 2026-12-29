# Android shell · HASHOUT log

## 0.50.1 · 2026-12-29 (US Eastern) · the service answers its own window only

- refers-to: `../backend/formweb_android.py` :: `OwnWindowOnly`, `VISITORS`; `app/src/main/java/ai/nodemode/formweb/MainActivity.kt`

Every app on a device can reach 127.0.0.1. `access.py` takes a caller without a token for the owner, which is right on a computer where the caller already runs as the person. On Android whatever is under `/api/`, the terminal's socket too, needs the window key. The check wraps the whole app in the start file, so a route added later has it, and the desktop service is untouched.

Pictures, downloads, the event stream and sockets cannot carry a header. The shell sets the key as a cookie (HttpOnly, SameSite=Strict) before it loads the page, and the check takes it for GET, HEAD and sockets only; a change still needs the header.

`VISITORS` stays open: `/api/runtime/`, `/api/forms/[site]/[form]`, the clips and the commerce webhook. Previews and published sites call them from a frame without an origin, which gets no cookie. They answer a visitor, never the owner, as on a published site. It is `main.py`'s own list `public`; a route added there for visitors has to be added here. `/preview/`, `/published/` and `/sites/` are outside `/api/` and as before. `/mcp` is refused until the person turns Agents on.

## 0.45.0 · 2026-12-15 (US Eastern)

- refers-to: `app/src/main/java/ai/nodemode/formweb/*.kt`; `app/build.gradle.kts`; `app/src/main/AndroidManifest.xml`; `../setup/build_android`; `../backend/formweb_android.py`

FormPDF's shell (by way of form.ext, which already carries FormSlot) with FormWeb's names. Group A of the suite plan: the engine's Python runs in Chaquopy. FormWeb's documents live in a Rust engine that the Python service talks to over JSON lines, so that engine is cross-compiled for `aarch64-linux-android` and shipped as `libformweb_core.so`; `FORMWEB_CORE_BIN` points the service at it. The engine's Python finds the window, the library and the notices through `FORMWEB_FRONTEND_DIST`, `FORMWEB_LIBRARY_DIR` and `FORMWEB_NOTICES`, and keeps its data under the app's own `files/FormWeb`.

The window key is handed to the page at document start, as on the desktop; `FORMWEB_WINDOW_KEY_STDOUT=1` closes the bootstrap route so no other page on the device can claim it.

Opened and shared files are copied into `files/FormWeb/Inbox` and named to the page, which reads each once from `/api/android/opened/[name]` with its window key and loads it as File > Import does. A blob download in the page is caught before the WebView drops it, passed to the shell as base64, written to `files/FormWeb/Outbox` and saved where the person chooses with `ACTION_CREATE_DOCUMENT`; the copy is deleted afterwards.

`Termux.kt` and `EngineProvider.kt` are the family's shared files, copied unchanged except the package line. The provider is cleared when the engine stops, fails to start or exits.

`zstandard` is left out of the Android packages: no index publishes it for Android, and only `.fig` canvases compressed with it need it. Pillow is Chaquopy's 11.0.0 (the desktop pins 12.3.0) and cryptography Chaquopy's 42.0.8, for `mcp`'s `pyjwt[crypto]`.
