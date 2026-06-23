# PteroPocket Security Plan

## Security goals

1. Client API key remains on user device and intended panel.
2. App never becomes credential relay.
3. Destructive actions require informed intent.
4. Compromised or malformed panel cannot cause unbounded memory, unsafe local file access, or secret logging.
5. Lost phone exposure is limited by device security, optional app lock, secure storage, and fast wipe/revocation guidance.
6. Error handling remains useful without leaking secrets.

## Trust boundaries

Trusted conditionally:

- User’s operating system secure storage.
- User-configured Pterodactyl Panel.
- Wings URL and short-lived tokens returned by authenticated panel.
- Signed upload/download URL returned by authenticated panel.

Untrusted:

- All network responses until parsed.
- Panel URL typed/pasted by user.
- Redirect targets.
- TLS certificates that fail platform validation.
- Filenames, paths, console output, activity metadata, startup values, error details.
- Clipboard.
- Device logs, crash reports, screenshots, app switcher snapshots.
- Rooted/jailbroken devices.

## Credential policy

### Client API keys only

- Accept Pterodactyl Client API keys.
- Do not support Application API keys in v1.
- Client API path is `/api/client`.
- Use Bearer token authentication.
- If panel returns Application-key rejection, explain how to create Client key.
- Do not attempt key conversion or account login automation.

### Secure device storage

Use `expo-secure-store` or equivalent Expo-supported secure storage.

Reference: [Expo SecureStore documentation](https://docs.expo.dev/versions/latest/sdk/securestore/).

Current Expo behavior to account for:

- Android uses encrypted SharedPreferences backed by Android Keystore.
- iOS uses Keychain generic-password storage.
- iOS Keychain data may persist across uninstall/reinstall with same bundle ID.
- Android secure data is not preserved after uninstall.
- Biometric-protected entries can become inaccessible after biometric enrollment changes.
- SecureStore values should remain small.

Recommended options:

- iOS accessibility: `WHEN_UNLOCKED_THIS_DEVICE_ONLY` if supported cleanly across target versions.
- Optional `requireAuthentication` only after real-device testing and clear recovery UX.
- Stable `keychainService` per app/panel.
- Exclude SecureStore data from Android backup through Expo configuration.

Credential record stores only key. Panel URL and display name are non-secret metadata stored separately.

### No own backend

- No PteroPocket server.
- No key escrow.
- No cloud sync.
- No proxy.
- No analytics payload containing panel host, server IDs, filenames, commands, console, startup values, or API errors.
- Future notifications must not require API key upload. If this cannot be achieved, do not build remote push notifications.

### Secret lifetime

- Read key from secure storage when creating authorized Client API request.
- Avoid long-lived global string copies.
- Never put key in navigation params, Redux/query persistence, component props tree, URL, or WebSocket payload.
- Clear references on logout and wipe. JavaScript cannot guarantee memory zeroization; minimize copies and lifetime.

## Network security

### HTTPS-first URL handling

Production v1 policy:

- Require HTTPS panel URL.
- Reject `http://`.
- Development builds may permit HTTP only through explicit build-time flag for local test panels.
- Never add global cleartext exceptions for release.

Reason: Bearer Client API key grants user-level server access. HTTP exposes it to network observers.

### URL normalization

Before network request:

- Parse with standards-compliant URL parser.
- Require `https:` scheme.
- Require hostname.
- Preserve explicit port.
- Reject embedded username/password.
- Reject query and fragment.
- Remove trailing slash.
- Detect accidental `/api/client` suffix and normalize once.
- Reject control characters and whitespace after trim.
- Apply length ceiling.

Do not block private IPs. Self-hosted panels often use private DNS/IP. Still require valid HTTPS in production.

### Redirect policy

Authenticated API requests:

- Do not follow redirect to different origin.
- If same-origin redirect changes base path, surface configuration error rather than silently adopting it.
- Never forward `Authorization` to new host.
- Signed download/upload redirects require allowlist policy:
  - Same signed URL origin, or
  - Expected storage redirect produced by URL.
  - Never forward Client API Bearer header to signed URL.

### TLS

- Use platform certificate validation.
- Do not implement “trust all certificates”.
- Do not suppress hostname mismatch or expired certificate.
- Self-signed certificate support only through OS-installed trust chain or future carefully designed certificate pin/import flow.
- Categorize certificate errors clearly.

### Panel-issued Wings access

Allowed:

- WebSocket URL and short-lived JWT from Client API.
- Signed file upload/download URL from Client API.
- Signed backup download URL from Client API.

Not allowed:

- Node token.
- Wings configuration token.
- Private Wings REST calls.
- Reconstructing Wings endpoints manually.
- Persisting panel-issued signed URLs/JWTs.

### WebSocket Origin

Wings checks `Origin`. App must send expected origin without weakening Wings security.

- Test exact native behavior on real iOS/Android.
- Preferred Origin: configured panel base URL.
- If custom native transport is required, keep implementation minimal and audited.
- Never advise `allowed_origins: ["*"]` as normal fix.
- Fail closed with compatibility message if origin cannot be set.

## Logging and diagnostics

Never log:

- Client API key.
- `Authorization` header.
- WebSocket JWT.
- Signed URL or query token.
- File content.
- Console output.
- Commands.
- Startup variable values.
- Backup checksum unless user explicitly views it.
- Full activity metadata.
- Raw request/response body.

Safe diagnostics:

- App version.
- OS version.
- Panel host only after user opts to include.
- Endpoint label, not full URL.
- HTTP status.
- Pterodactyl error code.
- Redacted detail.
- WebSocket phase and close code.
- Local generated debug ID.

Redaction:

```ts
const SECRET_PATTERNS = [
  /ptlc_[A-Za-z0-9]+/g,
  /ptla_[A-Za-z0-9]+/g,
  /Bearer\s+[^\s]+/gi,
  /([?&](?:token|jwt|signature|X-Amz-Signature)=)[^&\s]+/gi,
];
```

Regex is defense-in-depth, not permission to log raw values.

Production:

- Disable verbose network logging.
- Review crash-reporting SDK before addition.
- Default to no third-party crash reporter in v1.
- If added later, configure before first request and test redaction.

## Local-only storage plan

### Secure

- Client API key.
- Optional app-lock secret/config requiring secure protection.

### Non-secret persistent

- Panel ID.
- Display name.
- Normalized URL.
- Preferences.
- Compatibility flags.

### Cache

- Server list/details.
- Resource snapshot.
- Backup/activity pages.
- Directory metadata.

Cache rules:

- No file contents by default.
- No console.
- No commands.
- No startup values beyond active screen/query lifetime unless product explicitly needs offline read; safest MVP keeps them memory-only.
- No signed URLs.
- Cache encrypted-at-rest only if chosen local database supports it; otherwise keep sensitive categories out.
- Clear cache on logout, panel replacement, wipe, and app upgrade migration failure.

### Temporary files

- Downloads go to app cache directory.
- Use random local filename, not raw remote path, then present safe display name.
- Delete after share/export where possible.
- Periodic cleanup on app start.
- Never unzip remote archive locally for MVP.

## Dangerous action policy

### Confirmation levels

Level 1 — explicit action button:

- Start.
- Refresh.
- Download.

Level 2 — standard confirmation:

- Stop.
- Restart.
- Save startup variable.
- Save file edit.
- Unlock backup.
- Compress/decompress when overwrite risk is absent/unknown.

Level 3 — strong confirmation:

- Kill.
- Delete file/folder.
- Delete backup.
- Overwrite remote file after conflict.
- Decompress over existing paths.
- Restore backup.
- Reinstall.
- Wipe local data.

### Required warning content

Kill:

- Server process is force-terminated.
- Unsaved process data may be lost/corrupted.
- Requires `control.stop`.
- Typed server name for confirmation.

Delete:

- Exact item count and names where feasible.
- Permanent, no undo.
- Folder deletion includes contents.

Reinstall:

- Installation script runs again.
- Existing files may be modified.
- Create/download backup first.
- Server name typed confirmation.
- Excluded from v1.

Overwrite/file edit:

- Entire file content is replaced.
- Show path.
- Detect metadata conflict when practical.
- Preserve local draft on failure.

Backup restore:

- Server stops.
- With truncate: current files deleted before restore.
- Without truncate: backup overlays existing files.
- Excluded from recommended MVP.

### Stale-state protection

- Disable duplicate mutation while request pending.
- Re-check current permissions from loaded server.
- Refresh server state before highest-risk action when state is stale.
- Use server UUID, not mutable name, as action target.
- Show name and current state in confirmation.
- After timeout, treat delivery as unknown and refresh before retry.

## File security

- Normalize remote paths.
- Do not map remote path directly to local filesystem path.
- Escape/render filenames as plain text.
- Bound filename/path length in UI.
- Reject NUL/control characters for app-created names.
- Preserve valid unusual names received from server.
- Do not execute or preview HTML.
- Treat MIME type as hint only.
- File editor handles text only.
- Do not load huge file into JS memory.
- Do not automatically open downloaded executable/archive.
- Upload uses user-selected files only.
- Warn on duplicate destination filename.

## Console security

- Bound lines, bytes, and line length.
- Sanitize ANSI/control sequences.
- No persisted history by default.
- No automatic command retry.
- No command autocomplete from remote output.
- Hide console from app switcher if platform API and UX permit; verify impact.
- Clear on logout/wipe.
- Copy action is explicit; show brief clipboard-risk note for sensitive environments.

## Permission enforcement

UI permission checks improve UX, not security boundary. Panel remains authority.

- Derive capability model from `meta.user_permissions` or owner status.
- Hide feature navigation when no read permission.
- Disable action with explanation when read screen exists but write permission absent.
- Handle `403` even after positive local check because permissions can change.
- Refresh server detail after permission-related error.
- Never infer owner from key prefix.

## Threat model

| Threat | Impact | Controls | Residual risk |
|---|---|---|---|
| Lost unlocked phone | Server control, file/console access | Device lock, optional app lock, secure storage, no background socket, logout/wipe guidance | Attacker with active unlocked session can act |
| Malware/rooted device | Key extraction | OS secure storage, minimal secret copies, device-compromise warning | Cannot fully protect on compromised OS |
| Network interception | Key theft | HTTPS-only, platform TLS, no bypass | Compromised trusted CA/device remains risk |
| Malicious panel URL | Credential exfiltration | Validate URL, show host before save, no redirects, test before persist | User can intentionally trust malicious host |
| Compromised panel | Malicious data/actions | Bounded parsing, plain-text rendering, confirmations, no local execution | Panel already controls servers and can return deceptive data |
| Log/crash leak | Key/token/file leakage | No raw logging, redaction, no third-party reporter v1 | Native/network libraries may emit diagnostics; release audit needed |
| WebSocket token leak | Temporary console/control access | 10-minute token, memory only, no logs | Token usable until expiry within granted permissions |
| Signed URL leak | Temporary file/backup access | Memory only, no logs, cleanup | URL usable until expiry |
| Mis-tap | Data loss/downtime | Action separation, confirmations, typed high-risk confirmation | User may still confirm wrong target |
| Replay after timeout | Duplicate create/action | No automatic mutation retry, refresh before retry | Server may process first request without visible response |
| Console spam | App crash | Line/byte limits, batching, virtualization | Extreme native message rate may still stress bridge |
| Huge/malformed API response | Memory/crash | Timeouts, size-conscious parsing, pagination, validation | Native fetch may buffer before JS checks |
| Clipboard leakage | Secrets exposed to other apps | Explicit copy only, warnings, avoid auto-copy | OS clipboard remains external trust boundary |

## Lost phone response

User guidance:

1. Revoke Client API key in Pterodactyl account immediately.
2. Use device remote lock/wipe.
3. Review server activity logs for API actions.
4. Rotate server-side secrets if file/startup access could expose them.
5. Create new Client API key before reconnecting replacement phone.

App behavior:

- Optional app lock on launch/resume.
- No background WebSocket after grace period.
- No credential notification content.
- Logout/wipe removes secure key and local data.

## Bad panel URL behavior

### Invalid syntax

- No network request.
- Inline correction.

### HTTP URL

- Production: reject and explain HTTPS requirement.

### DNS/unreachable

- Do not save key.
- Show host and retry.

### Invalid certificate

- Do not connect.
- Explain certificate must be valid/trusted.
- No bypass button.

### Redirect

- Do not forward key across origin.
- Ask user to enter final canonical HTTPS panel URL.

### Valid hostile panel

- App cannot determine owner intent.
- Show exact hostname before “Test & Save”.
- Save only after authenticated Client API response shape validates.
- Never reuse same key automatically for another host.

### Panel returns unexpected signed URL

- Validate `https`/`wss`.
- Do not attach Client API key to signed transfer.
- Require user action before download.
- WebSocket/socket host may differ legitimately; diagnostics must show this without token.

## Logout and wipe

### Logout current panel

Order:

1. Close WebSockets.
2. Cancel requests, timers, uploads, downloads.
3. Clear in-memory tokens, console, commands, drafts.
4. Delete Client API key from secure storage.
5. Clear API/query caches.
6. Delete temp files.
7. Delete panel metadata.
8. Return to Welcome.

If secure deletion fails:

- Show blocking error.
- Retry deletion.
- Do not claim logout complete.

### Wipe all local data

- Strong confirmation.
- Perform logout sequence.
- Reset preferences.
- Remove all panel records.
- Remove temp/download/cache files.
- Record no tombstone containing panel identity.

iOS note:

- Keychain items may survive uninstall. App must delete known SecureStore keys during in-app wipe.
- On reinstall, app should not silently reconnect with orphaned key. Require explicit panel setup or migration flow.

## Security testing gates

Release blocked until:

- Key absent from JS/native logs during all flows.
- Key absent from crash/error output.
- Cross-origin redirect test does not forward Bearer header.
- HTTP URL rejected in release build.
- Invalid/self-signed certificate rejected.
- Logout deletes secure key.
- Wipe clears caches/temp files.
- Console survives spam test without unbounded growth.
- Signed URLs never persisted.
- Real-device biometric/app-lock behavior tested.
- WebSocket Origin tested on iOS and Android.
- Restricted subuser cannot invoke hidden actions.
- Timeout/retry does not duplicate dangerous mutation.

## Security decisions requiring later verification

- Exact Expo/React Native WebSocket header control.
- Best `expo-secure-store` accessibility/authentication options for pinned SDK.
- App-switcher snapshot protection approach on both platforms.
- Whether any chosen query/cache library persists by default.
- Upload overwrite behavior.
- File write/decompress permission quirks across supported Pterodactyl versions.
- Hosting-provider custom proxy redirect behavior.
