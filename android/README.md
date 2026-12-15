# FormWeb for Android

The Android app is the desktop app's own window and engine. Chaquopy runs the engine's Python (`backend/app`, started by `backend/formweb_android.py`) inside the app on `127.0.0.1`, the Rust document engine runs as its own process from `lib/arm64-v8a/libformweb_core.so`, and an Android WebView shows the window.

## Build

From the repository root:

```
setup/build_android            # release-dist/formweb-<version>-android-arm64.apk
```

`setup/build_android` names what it needs (Java 17, the Android SDK, Node 22, Python 3.13, Rust with `aarch64-linux-android`, a FormSlot checkout). The APK is signed with the family's release key when `FORMAI_ANDROID_KEYSTORE`, `FORMAI_ANDROID_KEYSTORE_PASSWORD`, `FORMAI_ANDROID_KEY_ALIAS` and `FORMAI_ANDROID_KEY_PASSWORD` are set, and with the debug key otherwise.

## What it carries

| Part | Where |
| --- | --- |
| The window | `formweb_res/frontend_dist`, served by the engine |
| The engine's Python | `app`, run by Chaquopy 17.2.0 (Python 3.13) |
| The document engine | `lib/arm64-v8a/libformweb_core.so`, its own process |
| FormSlot (GPL-3.0) | `lib/arm64-v8a/libformslot.so`, its own program over MCP on stdio |
| The section library | `formweb_res/library` |

Programs in `jniLibs` are executables named `lib*.so`, extracted at install (`android:extractNativeLibs="true"`, legacy packaging) and started from `applicationInfo.nativeLibraryDir`, because Android does not run programs from an app's writable storage.

## The device

- `minSdk 34`, `targetSdk 35`, `arm64-v8a`. Application id `ai.nodemode.formweb`.
- The window reads `window.__FORM_PLATFORM__` (`desktop` on a window at least 1024 dp wide with a mouse or touchpad, `tablet` from 600 dp, else `phone`) and lays itself out for it.
- `.fweb` and `.fpub` files open in FormWeb from a file manager or another app's Share; downloads and exports are saved where the person chooses.
- Agents: Claude Code, Codex, OpenCode and Grok Build run in Termux, through `Termux.kt` (the family's shared bridge). The dock's Termux agents tab lists only the ones Termux reports, or the two setup steps.
- `EngineProvider.kt` (the family's shared provider, authority `ai.nodemode.formweb.engine`) tells other Form apps signed with the same key the engine's address, window key and MCP path.
- Desktop only, and said so in the app: terminal tabs, building code components (Node.js and TypeScript), `.fig` files compressed with Zstandard, and the GPU renderer of the desktop shell.
