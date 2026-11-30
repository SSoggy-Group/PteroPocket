# AGENTS.md

## Layout

- The active app is the Flutter project in `app/` (Android + iOS). Run all Flutter commands from there.
- The repo root holds an older plain-HTML PWA (`index.html`, `js/`, `styles.css`, `sw.js`, `manifest.webmanifest`, `proxy/`, `icons/`). The Flutter app does not use it; leave it alone unless the task is explicitly about the legacy web app.
- `HANDOFF.md` contains verified panel findings and next steps, but it is a status snapshot, not maintained docs. Trust the code and the commands below over its environment notes.

## Commands

```bash
cd app
flutter pub get
flutter analyze                 # must report "No issues found!"
flutter test                    # unit tests only; no panel or network needed
flutter test test/pteropocket_test.dart
flutter test test/pteropocket_test.dart --plain-name "drops an api suffix pasted from a browser"
flutter run
flutter build apk --debug
```

- Requires Flutter 3.44 / Dart 3.12. `flutter` is on PATH; fallback: `/opt/homebrew/Caskroom/flutter/3.44.0/flutter/bin/flutter`.
- Run Flutter commands one at a time. Concurrent `flutter analyze` / `flutter test` can collide over `ios/Flutter/ephemeral/Packages/.packages`.
- There is no CI or codegen. `flutter analyze` plus `flutter test` are the verification steps.
- iOS is not buildable on this machine (no Xcode; `xcode-select` points at CommandLineTools), so don't treat an iOS build failure as a Dart/Flutter regression.

## Architecture

- `lib/main.dart` is the entrypoint. `AppState` in `lib/app_state.dart` is the app-wide `ChangeNotifier` holding accounts, the active `PteroApi`, the server list, stats, and polling. There is no provider/bloc/riverpod; screens use `AnimatedBuilder` plus local `setState`. Polling runs every 5 seconds while `ServersScreen` is mounted and pauses when the app backgrounds.
- `lib/api.dart` is the only panel HTTP layer (`PteroApi`). Screens read it from `app.api`; add new panel calls there. The one exception is `lib/minecraft_status.dart`, which calls `api.mcsrvstat.us` directly for optional player status and must never receive the panel key.
- Panel routes differ by implementation; keep these `api.dart` behaviors:
  - the server list is `GET /api/client`, not `/api/client/servers`;
  - per-server routes resolve once per uuid and cache: use `meta.daemonType` when present (Hydrodactyl: `/api/client/servers/{daemonType}/{uuid}/...`), otherwise `/api/client/servers/{uuid}/...`, with a Wings fallback for forks;
  - paginated endpoints use `_getAllPages`; files and allocations are non-paginated Fractal lists;
  - `can()` is intentionally permissive when a panel omits `meta.user_permissions`; owners bypass permission checks.
- `lib/console_socket.dart` speaks the Wings websocket. Preserve the handshake: fetch credentials from `/websocket`, connect to the returned `socket` with `Origin: <account.baseUrl>` (Wings rejects a missing/wrong Origin), send `{"event":"auth","args":[token]}`, then `send logs` / `send stats` on `auth success`; re-auth on `token expiring` / `token expired`.
- `lib/models.dart` parses defensively with `asMap`, `asList`, `asString`, `asInt`, `asDouble`, `asBool`, `asDate`, and `unwrapAttributes`. Forks disagree on field shapes, so use these helpers in new models instead of direct casts.
- `lib/storage.dart` stores accounts and keys in the platform keystore via `flutter_secure_storage`, with a SharedPreferences fallback. Never print, log, or display a full key; show `Account.maskedKey`. HTTPS only: Android blocks cleartext and `AppState.addAccount` rejects `http://`.
- Signed file upload/download URLs point at the node. Do not attach the panel API key to those requests.
- Power actions are asynchronous on the node: `AppState.sendPower` polls `/resources` for about 40 seconds and keeps a pending notice in the UI. Don't turn that into a fire-and-forget request.
- UI colors and text styles come from `Palette`, `T`, and `kSans` / `kDisplay` / `kMono` in `lib/theme.dart`, with shared components in `lib/widgets.dart`. `app/README.md` still documents an older warm palette; `theme.dart` is authoritative.

## Testing

- `test/pteropocket_test.dart` covers URL normalization, formatting, model parsing, and key masking.
- `test/console_socket_test.dart` starts a loopback `HttpServer` + WebSocket mock, asserts the `Origin` header, and verifies auth/log/stats handling. It needs no panel, API key, or external service.
