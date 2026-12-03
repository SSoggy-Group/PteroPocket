# Handoff — current state

Native Pteropocket app (Android + iOS) in `app/`. Flutter 3.44 / Dart 3.12.
The old plain-HTML PWA at the repo root is unused by the app.

## Status

| Area | State |
| --- | --- |
| Panel Client API wrapper | **fixed and verified** — Pterodactyl + Hydrodactyl paths, key prefixes, all server actions; power actions now poll until the node reports a state |
| Wings websocket console | `Origin` header, handshake, events, token refresh, reconnect, 15 s auth timeout, close codes, trace, latest.log fallback; loopback mock test passes |
| Screens | connect, servers + search/skeletons, dashboard, console + trace/latest.log, players (whitelist/bans/ops + online), files + editor + upload, backups + lock, network, startup, activity, settings |
| Design system | `app/lib/theme.dart` — deep blue-slate (`#0B0F19` / `#16202D`), sky `#38BDF8`, Schibsted Grotesk + Manrope, system mono, static aurora |
| Storage | accounts in platform keychain via `flutter_secure_storage`, prefs fallback; keys masked to last 4 chars |
| Fonts | Schibsted Grotesk 400/500/600/700 + Manrope 400/600/700, bundled |
| `flutter analyze` | **clean** — "No issues found!" |
| `flutter test` | **13/13 pass** — URL normalisation, formatting, model parsing |
| `flutter build apk --debug` | **verified** — `app-debug.apk` builds in ~15 s after the first run |
| iOS build | **not verified** — no Xcode / CocoaPods on this Mac |

## What was wrong before (fixed)

1. **Server list 404'd on every panel.** `servers()` called
   `/api/client/servers`; the list is `GET /api/client`. `clientAccount()`
   called `/api/client`, but the account is `/api/client/account`.
2. **Hydrodactyl server actions 404'd.** Hydrodactyl moved daemon routes to
   `/api/client/servers/{daemonType}/{uuid}/...` and advertises
   `meta.daemonType` (`wings`, `elytra`, …). `api.dart` now resolves and caches
   that per server, with fallbacks for forks.
3. **Key prefix assumption.** Hydrodactyl client keys are `hydro_…`, not
   `ptlc_…`. The app accepts any opaque token and the UI/docs say both.
4. **The theme was the marketing site's**, not the panel's. Replaced with the
   tokens from `resources/scripts/assets/tailwind.css` in the Hydrodactyl repo.

## Verified against a real Hydrodactyl panel (v6.4.2)

Using a freshly created `hydro_…` client key:

- `GET /api/client` → server list (paginated) ✅
- `GET /api/client/account` → account ✅
- `GET /api/client/servers/{uuid}` → meta `daemonType: wings` ✅
- `GET /api/client/servers/{uuid}/websocket` → **404** (old path) ✅ expected
- `GET /api/client/servers/wings/{uuid}/websocket` → 200 ✅
- `GET /api/client/servers/wings/{uuid}/files/list` → 200 ✅
- `GET /api/client/servers/wings/{uuid}/resources` → 200 ✅

**Alias gotcha:** the panel's `.me` host now 301s to `.com`, and the
`Authorization` header is dropped across hosts (correct per HTTP), producing a
401. The app detects a 401 whose final URL host differs from the configured one
and tells the user to use the canonical address. Always enter the host the panel
actually serves, not an alias.

**Blocked:** the node on that panel is not serving consoles. Every server reports
`offline`, and the panel's *own* websocket closes with `1011 Backend error`
after ~80–130 ms (same for an untouched server), so this is the node/Wings, not
the app. Live console output still needs a healthy Wings node to confirm.

## Next steps, in order

1. Find out why the console fails on the user's Pixel: open the console tab,
   tap the ⓘ, and read the error/close code/node. If the panel's own web
   console also fails, Wings is down; if only the app fails, check the node
   certificate / port / Origin.
2. Verify the Players tab against a live Minecraft server: console commands
   (`whitelist add`, `ban`, `pardon`, `op`, `deop`) and the JSON list reload.
3. File **upload / download** — needs `file_picker` (MIT) and, for saving
   downloads, `share_plus`. The API already exposes the signed upload/download
   URLs. Propose before adding.
4. Multi-select + bulk actions in the file manager.
5. Local notification when a backup finishes (`flutter_local_notifications`).
6. Landscape/tablet layout; biometric lock (`local_auth`).

## Toolchain notes

- Flutter is **not on PATH**; use
  `/opt/homebrew/Caskroom/flutter/3.44.0/flutter/bin/flutter`.
- JDK 17 and 25 both exist; Gradle 9.1 / AGP 9.0.1 / target SDK 36 build fine.
- Only a Wear OS AVD existed; a phone `system-images;android-36;google_apis;arm64-v8a`
  image was downloading when this was written (Google's CDN is slow on this
  connection; the SDK manager restarts rather than resumes). A Wear AVD cloned
  to 1080×1920 still letterboxes the app to 454×454, so it is only useful for
  boot/render smoke tests.
- The connect screen was rendered on that AVD at phone resolution and looks
  correct; the Wear IME drops field state when it closes, so the full form flow
  still needs a real phone/emulator.
- `flutter doctor` still lists Android licenses as unknown, but Gradle accepted
  them and the APK builds.

## Rules of thumb for whoever continues

- Keep the API layer in `api.dart`; screens must not `http` anything directly.
- Models parse defensively (`asMap`/`asInt` helpers in `models.dart`) because
  panels differ between Pterodactyl 1.x, Hydrodactyl and forks.
- Console handshake must stay: `GET …/websocket` → connect `socket` → send
  `{"event":"auth","args":[token]}` → on `auth success` send `send logs` and
  `send stats`; re-auth on `token expiring`/`token expired`.
- Never log or display a full API key.
- HTTPS only (`android:usesCleartextTraffic="false"`); `allowBackup=false` so
  the keystore-backed key is not backed up.
