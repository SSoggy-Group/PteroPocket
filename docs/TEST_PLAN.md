# PteroPocket Test Plan

## Test strategy

Testing layers:

1. Unit tests for pure logic.
2. Component tests for states and confirmations.
3. API contract tests with fixtures/mock server.
4. Integration tests against disposable Pterodactyl panel.
5. Real-device tests for networking, secure storage, files, keyboard, backgrounding.
6. Manual destructive tests only on disposable servers.

Supported baseline at planning time:

- Pterodactyl Panel v1.13.0.
- Wings v1.13.0.
- Older versions: compatibility matrix after evidence.

## Automated test priorities

Unit:

- Panel URL normalization.
- Cross-origin redirect policy.
- Secret redaction.
- Fractal response normalizers.
- Permission capabilities.
- Resource ratio/formatting.
- Path normalization.
- Backup state derivation.
- Error mapping.
- WebSocket reducer and backoff.
- Console buffer line/byte eviction.
- Token refresh scheduling.

Component:

- Loading/empty/error states.
- Permission-disabled actions.
- Dangerous confirmation copy.
- Dirty file editor back behavior.
- Backup forms.
- Startup validation.
- Console reconnect state.

Contract:

- Request method/path/body/header.
- Text response for file contents.
- Empty `204` handling.
- Pagination.
- Signed URL handling.
- `422` field errors.

## Manual testing checklist

### First launch

- [ ] Welcome renders with no stale panel.
- [ ] Add Panel reachable.
- [ ] Back navigation works.
- [ ] Large text does not clip.

### Add panel

- [ ] Valid HTTPS URL and Client key connect.
- [ ] URL trailing slash normalizes.
- [ ] Pasted `/api/client` suffix normalizes.
- [ ] Non-default port works.
- [ ] Invalid URL rejected locally.
- [ ] HTTP rejected in release build.
- [ ] Invalid TLS certificate rejected.
- [ ] Application key explains Client key requirement.
- [ ] Invalid/revoked key stores nothing.
- [ ] Valid zero-server account connects.
- [ ] Relaunch restores session.

### Server list

- [ ] First page loads.
- [ ] Later pages load once.
- [ ] Search works and clears.
- [ ] Pull-to-refresh works.
- [ ] Resource preview failures stay row-local.
- [ ] Status labels include icon/text.
- [ ] Long names/descriptions render.
- [ ] Empty state explains permissions/account.

### Overview

- [ ] Server detail loads by full UUID.
- [ ] Process state and panel operational state are distinguishable.
- [ ] CPU/memory/disk/network/uptime values correct.
- [ ] Unlimited limits display correctly.
- [ ] Stale resource timestamp appears.
- [ ] Node failure message differs from auth failure.

### Power

- [ ] Start available only with permission/state.
- [ ] Stop confirmation.
- [ ] Restart confirmation.
- [ ] Kill strong confirmation and typed server name.
- [ ] Pending state prevents double action.
- [ ] Accepted signal transitions through refresh/live status.
- [ ] Timeout does not auto-resend.

### Console

- [ ] Connect/auth success.
- [ ] Recent logs requested once.
- [ ] Live output streams.
- [ ] Status updates.
- [ ] Stats update overview.
- [ ] Auto-scroll pauses/resumes.
- [ ] Jump to latest.
- [ ] Clear affects local buffer only.
- [ ] Long-press copy.
- [ ] Font size setting.
- [ ] Offline server state clear.
- [ ] Leaving screen closes socket after grace period when no subscribers.

### Command input

- [ ] Missing permission disables composer.
- [ ] Offline disables composer.
- [ ] Send writes once.
- [ ] Unsent command remains through reconnect.
- [ ] Sent command clears appropriately.
- [ ] Command not persisted after logout/relaunch.
- [ ] Oversized command blocked.

### Files

- [ ] Root lists.
- [ ] Folder navigation/breadcrumbs.
- [ ] Empty folder state.
- [ ] Create folder.
- [ ] Rename file/folder.
- [ ] Delete file/folder confirmation.
- [ ] Multi-select.
- [ ] Upload progress/cancel/retry.
- [ ] Duplicate upload warning.
- [ ] Download/export.
- [ ] Compress.
- [ ] Decompress warning.
- [ ] Strange Unicode/spaces render.
- [ ] Symlink marked.

### File editor

- [ ] Small text file loads.
- [ ] Binary file refuses edit.
- [ ] Large file refuses edit cleanly.
- [ ] Dirty indicator.
- [ ] Back warns before discard.
- [ ] Save sends exact content.
- [ ] Save failure preserves draft.
- [ ] Remote metadata conflict blocks silent overwrite.
- [ ] Overwrite requires strong confirmation.

### Backups

- [ ] Empty state.
- [ ] Pagination.
- [ ] Create with no optional values.
- [ ] Create with name/ignored paths/lock.
- [ ] In-progress state.
- [ ] Success/failure state.
- [ ] Download.
- [ ] Lock/unlock.
- [ ] Delete confirmation.
- [ ] Feature limit reached.
- [ ] Restore absent from MVP.

### Startup

- [ ] Command displays.
- [ ] Read-only/editable variables correct.
- [ ] Empty string preserved.
- [ ] Valid update.
- [ ] Validation error inline.
- [ ] Values absent from logs.

### Activity

- [ ] Newest-first default.
- [ ] Pagination.
- [ ] Event filter.
- [ ] Actor displayed when included.
- [ ] Null actor handled.
- [ ] Hidden IP remains hidden.
- [ ] Unknown metadata safe.

### Settings

- [ ] Test connection.
- [ ] Replace key atomically.
- [ ] Console settings apply.
- [ ] Clear cache keeps credential.
- [ ] Logout removes credential/data.
- [ ] Wipe removes all.
- [ ] About/privacy/unofficial notice.

## API testing checklist

### Headers and auth

- [ ] `Authorization: Bearer <Client key>` sent only to panel origin.
- [ ] `Accept: application/json`.
- [ ] JSON content type only for JSON requests.
- [ ] File write uses `text/plain`.
- [ ] Signed URL request does not receive Client Bearer header.
- [ ] Authorization stripped on redirect.

### Server endpoints

- [ ] `GET /api/client` pagination maps correctly.
- [ ] `GET /servers/{uuid}` permissions map correctly.
- [ ] `GET /resources` REST shape maps correctly.
- [ ] `POST /power` sends exact signal.

### File endpoints

- [ ] Directory query encoded.
- [ ] File path query encoded once.
- [ ] Rename payload `root/files/from/to`.
- [ ] Delete payload `root/files`.
- [ ] Create folder payload.
- [ ] Upload URL response parsed.
- [ ] Multipart field name `files`.
- [ ] Upload directory query.
- [ ] Download URL response parsed.
- [ ] Compress payload.
- [ ] Decompress payload.
- [ ] `204` bodies accepted.

### Backup endpoints

- [ ] List pagination/count.
- [ ] Create snake_case `is_locked`.
- [ ] Ignored paths newline format.
- [ ] View one.
- [ ] Download URL.
- [ ] Lock endpoint toggle.
- [ ] Delete `204`.

### Startup/activity

- [ ] Startup meta fields mapped.
- [ ] Variable `key/value`.
- [ ] Empty value not omitted.
- [ ] Activity actor include.
- [ ] Timestamp sort and event filter.

### Errors

- [ ] JSON error array.
- [ ] Text error.
- [ ] Empty error.
- [ ] `401`, `403`, `404`, `409`, `422`, `429`, `500`, `502`, `504`.
- [ ] Timeout.
- [ ] Malformed JSON.
- [ ] HTML reverse-proxy page.
- [ ] Field error maps `source_field`.
- [ ] `Retry-After` honored.

## WebSocket testing checklist

### Handshake

- [ ] Token endpoint returns token/socket.
- [ ] Origin accepted on real iOS.
- [ ] Origin accepted on real Android.
- [ ] Invalid Origin fails with clear compatibility message.
- [ ] `wss` certificate validates.
- [ ] Socket host different from panel works.

### Protocol

- [ ] `auth` envelope correct.
- [ ] `auth success`.
- [ ] `send logs`.
- [ ] `send stats`.
- [ ] `console output`.
- [ ] `status`.
- [ ] `stats` JSON.
- [ ] `daemon error`.
- [ ] `jwt error`.
- [ ] `throttled`.
- [ ] Unknown event ignored.
- [ ] Malformed message handled.

### Token lifecycle

- [ ] Connection remains usable past 10 minutes.
- [ ] Proactive refresh.
- [ ] `token expiring` refresh.
- [ ] `token expired` recovery.
- [ ] Refresh single-flight.
- [ ] Refresh `401` stops and asks for key update.
- [ ] Old timer cleared after reconnect.

### Reconnect/lifecycle

- [ ] Wi-Fi off/on.
- [ ] Cellular switch.
- [ ] Airplane mode.
- [ ] Node restart.
- [ ] Panel unavailable during token refresh.
- [ ] App background/resume.
- [ ] Screen enter/leave repeatedly.
- [ ] No duplicate listeners.
- [ ] No duplicate command.
- [ ] Close codes `4400`/`4409` stop loop.

### Performance

- [ ] 10,000 output lines.
- [ ] 32 KiB+ line.
- [ ] Console buffer never exceeds configured line/byte limit.
- [ ] UI remains scrollable.
- [ ] Stats rendering capped.
- [ ] Memory returns after leaving console.

## Security testing checklist

- [ ] Client key absent from JS logs.
- [ ] Client key absent from native logs.
- [ ] Bearer header absent from error objects shown to user.
- [ ] JWT/signed URL absent from logs and persistent storage.
- [ ] File content/commands/startup values absent from logs.
- [ ] Redaction handles `ptlc_`, `ptla_`, Bearer, token query, AWS signature.
- [ ] HTTP rejected in release.
- [ ] Invalid certificate rejected.
- [ ] Cross-origin redirect strips auth.
- [ ] Bad panel cannot inject markup through filename/error/console.
- [ ] Remote path cannot escape server root in local logic.
- [ ] Download local filename cannot escape cache directory.
- [ ] Secure-store Android backup exclusion configured.
- [ ] iOS wipe removes known Keychain items.
- [ ] Biometric enrollment change recovery.
- [ ] App lock tested on real devices.
- [ ] App-switcher snapshot reviewed.
- [ ] Clipboard use explicit.
- [ ] No third-party SDK captures network payload.

## Offline testing checklist

- [ ] Launch offline with saved panel.
- [ ] Cached server list clearly stale.
- [ ] No fake “offline server” inference from phone offline.
- [ ] Pull-to-refresh shows network error without clearing data.
- [ ] Power unavailable or asks retry after connectivity.
- [ ] Console shows disconnected.
- [ ] Dirty file draft survives connectivity loss.
- [ ] Upload pause/failure/cancel state.
- [ ] Download failure cleans partial temp file.
- [ ] Reconnect after network returns.
- [ ] Background while offline does not spin retries.

## Permission testing checklist

Create separate subusers:

1. Read-only overview + WebSocket.
2. Console viewer without command permission.
3. Power start only.
4. File list only.
5. File read-content without create/update/delete.
6. Backup read only.
7. Backup create without delete.
8. Startup read only.
9. Activity denied.

For each:

- [ ] Navigation visibility correct.
- [ ] Controls disabled/hidden correctly.
- [ ] Direct route access still handles `403`.
- [ ] Permission change during session handled.
- [ ] Owner wildcard works.
- [ ] `kill` maps to `control.stop`.
- [ ] Backup lock maps to `backup.delete`.
- [ ] File write/decompress effective `file.create` behavior verified.

## Real-device testing checklist

### iOS

- [ ] Current supported iPhone.
- [ ] One older supported iPhone.
- [ ] Face ID/Touch ID secure storage.
- [ ] Keychain uninstall/reinstall behavior.
- [ ] WebSocket Origin.
- [ ] Background suspension.
- [ ] File picker/upload.
- [ ] Share/download.
- [ ] Keyboard/editor/console.
- [ ] Dynamic type and VoiceOver.

### Android

- [ ] Current Pixel/stock Android.
- [ ] One OEM device if available.
- [ ] Biometric secure storage.
- [ ] Auto Backup exclusion.
- [ ] WebSocket Origin.
- [ ] Doze/background.
- [ ] File picker/upload.
- [ ] Share/download.
- [ ] Hardware back with dirty editor.
- [ ] TalkBack and font scaling.

### Network

- [ ] Wi-Fi.
- [ ] Cellular.
- [ ] IPv4/IPv6 if available.
- [ ] VPN.
- [ ] Reverse proxy/CDN panel.
- [ ] Different panel and Wings hosts.

## Test panel setup suggestions

Use isolated lab, never production.

Recommended:

- Pterodactyl Panel v1.13.0.
- Wings v1.13.0.
- Valid public/trusted HTTPS.
- Panel and Wings on different hostnames to exercise real flow.
- Disposable game server with low resource limits.
- Server image/process that emits controllable console output.
- Test directory with:
  - Empty folder.
  - Unicode and spaces.
  - Small text files.
  - Binary file.
  - 1 MiB and 5 MiB text files.
  - Archives.
  - Nested folders.
- Backup driver available locally; S3-compatible driver if practical.
- Owner account and permission-specific subusers.
- API key with IP restriction for negative test.

Useful disposable workload:

- Simple shell/container process that emits timestamped line every second and accepts stdin commands.
- Separate spam mode producing thousands of lines.
- Command to create/update known test file.
- Never use real player data.

Compatibility matrix later:

| Panel | Wings | Proxy | iOS | Android | Result |
|---|---|---|---|---|---|
| 1.13.0 | 1.13.0 | Direct |  |  | Baseline |
| 1.13.0 | 1.13.0 | Nginx |  |  |  |
| 1.13.0 | 1.13.0 | Cloudflare |  |  |  |
| Older supported candidate | Matching |  |  |  | Verify before claim |

## Dangerous action testing rules

These rules are mandatory.

1. Use disposable server only.
2. Snapshot/backup test data before destructive run.
3. Label server clearly: `PTEROPOCKET-TEST-DESTROYABLE`.
4. Never test against production, community, customer, or personal valuable server.
5. Confirm selected panel and server UUID before action.
6. Keep independent recovery access to panel.
7. Test one dangerous behavior at a time.
8. Record expected data loss.
9. Do not automate repeated kill/delete/reinstall against shared infrastructure.
10. Stop if target identity is ambiguous.

Specific:

- Kill: use process with no valuable state.
- File delete: test only under `/pteropocket-test`.
- Decompress overwrite: use generated fixtures.
- Backup delete: create dedicated test backup.
- Restore/reinstall: post-MVP only; dedicated server and fresh backup.
- Wipe: confirm credential revocation path remains available.

## Release gates

- [ ] All Phase 10 done criteria.
- [ ] No open critical/high security issue.
- [ ] No known secret leakage.
- [ ] WebSocket reliable on real iOS/Android.
- [ ] Permission matrix complete.
- [ ] Dangerous action confirmations reviewed by another person.
- [ ] Offline and timeout behavior complete.
- [ ] App store build uses release network policy.
- [ ] Known limitations documented.

