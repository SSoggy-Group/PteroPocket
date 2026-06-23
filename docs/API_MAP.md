# PteroPocket API Map

## Verification baseline

Verified on **2026-06-22** against:

- Pterodactyl Panel **v1.13.0**, released 2026-06-15.
- Pterodactyl Wings **v1.13.0**, released 2026-06-15.

Primary sources:

- [Panel v1.13.0 release](https://github.com/pterodactyl/panel/releases/tag/v1.13.0)
- [Wings v1.13.0 release](https://github.com/pterodactyl/wings/releases/tag/v1.13.0)
- [Panel v1.13.0 Client API routes](https://github.com/pterodactyl/panel/blob/v1.13.0/routes/api-client.php)
- [Panel v1.13.0 Client API controllers](https://github.com/pterodactyl/panel/tree/v1.13.0/app/Http/Controllers/Api/Client)
- [Panel v1.13.0 Client request validators](https://github.com/pterodactyl/panel/tree/v1.13.0/app/Http/Requests/Api/Client)
- [Panel v1.13.0 Client transformers](https://github.com/pterodactyl/panel/tree/v1.13.0/app/Transformers/Api/Client)
- [Panel v1.13.0 permissions](https://github.com/pterodactyl/panel/blob/v1.13.0/app/Models/Permission.php)
- [Wings v1.13.0 WebSocket handler](https://github.com/pterodactyl/wings/blob/v1.13.0/router/websocket/websocket.go)
- [Wings v1.13.0 WebSocket messages](https://github.com/pterodactyl/wings/blob/v1.13.0/router/websocket/message.go)
- [Wings v1.13.0 events](https://github.com/pterodactyl/wings/blob/v1.13.0/server/events.go)

Re-verify before implementation and before release. Pterodactyl forks and older provider installations may differ.

## API rules

### Base URL

```text
{normalizedPanelUrl}/api/client
```

Normalization:

- Require `https://` in production.
- Remove trailing slash.
- Reject username/password, query, and fragment in panel URL.
- Preserve non-default port.
- Do not append `/api/client` if user pasted full API path; detect and normalize to panel origin/base path once.
- Do not follow authenticated redirects to different origin.

### Authentication

```http
Authorization: Bearer <Client API key>
Accept: application/json
Content-Type: application/json
```

Use Client API keys only. Current standard account key prefix is `ptlc_`. Application keys use `ptla_` and are rejected by Client API middleware. Prefix is a helpful validation hint, not sole compatibility check.

### Server identifier

Use full `attributes.uuid` for `{server}` after discovery.

Current route binding also accepts:

- Eight-character legacy short UUID.
- `serv_...` identifier when new server identifiers are enabled.

Full UUID is least ambiguous across current v1 configurations. Keep returned `server_identifier` for future migration, but do not use `internal_id`.

### Common response envelope

Single item:

```json
{
  "object": "server",
  "attributes": {},
  "meta": {}
}
```

List:

```json
{
  "object": "list",
  "data": [],
  "meta": {
    "pagination": {
      "total": 0,
      "count": 0,
      "per_page": 50,
      "current_page": 1,
      "total_pages": 1
    }
  }
}
```

Errors:

```json
{
  "errors": [
    {
      "code": "HttpExceptionName",
      "status": "403",
      "detail": "Safe message from panel",
      "meta": {
        "source_field": "signal",
        "rule": "in"
      }
    }
  ]
}
```

Do not assume all proxies preserve JSON. Error parser must accept JSON, text, empty body, timeout, and network errors.

## Common error handling

| Category | Typical status | App behavior |
|---|---:|---|
| Missing/invalid/expired Client key | 401 | Stop retries; ask user to replace key |
| Application key used on Client API | 403 | Explain Client API key required |
| Missing server permission | 403 | Disable/hide action; explain permission |
| Missing server/resource | 404 | Remove stale item after refresh; preserve user draft |
| Server state conflict | 409 or panel-specific 4xx | Explain installing/suspended/restoring/maintenance state |
| Invalid body or variable rule | 422 | Attach safe field detail to control |
| Rate limit | 429 | Honor `Retry-After` when present; back off |
| Panel-to-Wings failure | 502/504 | Show panel reachable but node unavailable |
| Panel failure | 500 | Retry manually; no blind mutation retry |
| Offline/DNS/TLS/timeout | none | Preserve stale data; show network category |

Mutation retry rule: never automatically retry non-idempotent create/delete/power requests unless client can prove request was not delivered. User-triggered retry only.

## REST endpoints

### 1. List accessible servers

| Field | Value |
|---|---|
| Method | `GET` |
| Path | `/api/client` |
| Purpose | Load owner and subuser-accessible servers |
| Permission | Authenticated Client API key; returned set depends on account access |
| Query | `page`, `per_page` up to 100, `filter[*]`, optional `type` supported by panel but not needed in MVP |
| Body | None |
| Screen | Add Panel validation, Server List |

Response data needed:

- `data[].attributes.uuid`
- `identifier`, `server_identifier`, `__deprecated_uuid_short`
- `name`, `description`, `node`
- `is_node_under_maintenance`
- `sftp_details`
- `limits`
- `feature_limits`
- `status`
- `is_transferring`
- `relationships.allocations.data`
- `relationships.variables.data` when permitted
- `meta.pagination`

Notes:

- `status` is panel operational status such as `suspended`, `installing`, `install_failed`, `reinstall_failed`, or `restoring_backup`; it is not always live process state.
- Live running/offline state comes from resources/WebSocket.
- Default page size is 50; panel caps at 100.
- Do not issue unbounded resource requests for every page at once.

Error cases:

- `401` invalid key.
- `403` Application key or IP restriction.
- `429` rate limit.
- Network/TLS/invalid response.

### 2. Get server details and permissions

| Field | Value |
|---|---|
| Method | `GET` |
| Path | `/api/client/servers/{server}` |
| Purpose | Load full server record and effective user permissions |
| Permission | Any account with access to server |
| Body | None |
| Screen | Server Overview; feature navigation |

Response data needed:

- All server fields listed above.
- `invocation`, `docker_image`, `egg_features`.
- `meta.is_server_owner`.
- `meta.user_permissions`.

Permission normalization:

- Owner: treat `meta.is_server_owner: true` as wildcard `*`.
- Subuser: use exact strings from `meta.user_permissions`.
- Never infer permission from visible UI or failed call alone.

Errors:

- `404` inaccessible, invalid, or stale server UUID. Panel conceals inaccessible servers.
- State data may still load while suspended or under maintenance, but most actions are blocked by middleware.

### 3. Get current resources

| Field | Value |
|---|---|
| Method | `GET` |
| Path | `/api/client/servers/{server}/resources` |
| Purpose | Current state and resource snapshot |
| Permission | Server access; no dedicated subuser permission in v1.13.0 |
| Body | None |
| Screen | Server List previews, Server Overview |

Response:

```json
{
  "object": "stats",
  "attributes": {
    "current_state": "running",
    "is_suspended": false,
    "resources": {
      "memory_bytes": 0,
      "cpu_absolute": 0,
      "disk_bytes": 0,
      "network_rx_bytes": 0,
      "network_tx_bytes": 0,
      "uptime": 0
    }
  }
}
```

Notes:

- Panel caches result up to 20 seconds.
- Do not poll faster than useful. Overview REST fallback: 15–20 seconds while foreground. Prefer WebSocket stats when connected.
- Pause polling in background.
- For server list, use limited concurrency and slower refresh.

Errors:

- `502`/`504` node unreachable.
- Suspended may return response with `is_suspended`.
- `429` if list refresh fans out too aggressively.

### 4. Send power action

| Field | Value |
|---|---|
| Method | `POST` |
| Path | `/api/client/servers/{server}/power` |
| Purpose | Start, stop, restart, or kill server |
| Permission | `control.start`, `control.stop`, or `control.restart`; `kill` uses `control.stop` |
| Screen | Server Overview |

Body:

```json
{ "signal": "start" }
```

Allowed signals:

- `start`
- `stop`
- `restart`
- `kill`

Success:

- `204 No Content`.
- Treat as signal accepted, not proof final state reached.
- UI enters pending state and waits for WebSocket status or resource refresh.

Errors:

- `403` missing permission.
- `409` incompatible server state.
- `422` invalid signal.
- `502`/`504` Wings unavailable.
- Timeout with unknown delivery status: do not automatically resend.

### 5. Request WebSocket credentials

| Field | Value |
|---|---|
| Method | `GET` |
| Path | `/api/client/servers/{server}/websocket` |
| Purpose | Obtain short-lived WebSocket JWT and Wings socket URL |
| Permission | `websocket.connect` |
| Body | None |
| Screen | Console; Overview live stats while subscribed |

Response:

```json
{
  "data": {
    "token": "<short-lived JWT>",
    "socket": "wss://node.example.com/api/servers/<full-server-uuid>/ws"
  }
}
```

Current v1.13.0 token lifetime: **10 minutes**.

Security:

- Token and socket URL are secrets.
- Keep in memory only.
- Never persist or log.
- Fetch fresh token for new connection.
- Refresh through same endpoint.
- WebSocket URL may use different host from panel.

Errors:

- `403` missing `websocket.connect`.
- `403` transfer-log permission edge case during server transfer.
- `429` endpoint has server-resource rate limiting in addition to Client API limiter.
- v1.13.0 WebSocket token limit is 5 requests per minute per server.
- Node URL unreachable or TLS mismatch after successful token response.

### 6. List directory

| Field | Value |
|---|---|
| Method | `GET` |
| Path | `/api/client/servers/{server}/files/list` |
| Purpose | List files/folders |
| Permission | `file.read` |
| Query | `directory=/path`, defaults to `/` |
| Body | None |
| Screen | File Browser |

Response data per `file_object`:

- `name`
- `mode`
- `mode_bits`
- `size`
- `is_file`
- `is_symlink`
- `mimetype`
- `created_at`
- `modified_at`

Errors:

- `403` missing read permission.
- `404` directory missing.
- `502`/`504` Wings unavailable.
- Malicious/odd filenames: render as text; never interpret as markup.

### 7. Read file contents

| Field | Value |
|---|---|
| Method | `GET` |
| Path | `/api/client/servers/{server}/files/contents` |
| Purpose | Read small text file |
| Permission | `file.read-content` |
| Query | `file=/path/file.ext` |
| Body | None |
| Response | Raw `text/plain` |
| Screen | File Preview, File Editor |

Notes:

- Panel enforces configured max edit size.
- v1.13.0 default is 4 MiB; installation may override.
- App soft editing limit should be smaller, default 1 MiB.
- Response is not Fractal JSON.

Errors:

- `403` missing permission.
- `404` file missing.
- `4xx` file too large or unsuitable; exact detail: verify on target panel.
- `502`/`504` Wings error.

### 8. Write file contents

| Field | Value |
|---|---|
| Method | `POST` |
| Path | `/api/client/servers/{server}/files/write?file={encodedPath}` |
| Purpose | Replace full file content |
| Permission | Effective v1.13.0 request checks `file.create` |
| Content-Type | `text/plain` |
| Body | Raw file text |
| Response | `204 No Content` |
| Screen | File Editor |

Important:

- Endpoint overwrites content; no ETag/version precondition exposed.
- App should compare latest directory metadata before save when practical.
- `file.create` requirement is surprising because permission description suggests `file.update` edits content. **Verify in docs and on target panel before implementation.**
- Never send editor content through JSON wrapper.

Errors:

- `403` missing effective permission.
- `404` path issue.
- `413` or other body-size rejection from proxy/panel.
- `502`/`504` Wings failure.
- Timeout leaves delivery uncertain; retain local draft and compare remote before retry.

### 9. Rename files or folders

| Field | Value |
|---|---|
| Method | `PUT` |
| Path | `/api/client/servers/{server}/files/rename` |
| Purpose | Rename one or more entries |
| Permission | `file.update` |
| Response | `204 No Content` |
| Screen | File Browser |

Body:

```json
{
  "root": "/plugins",
  "files": [
    { "from": "old.yml", "to": "new.yml" }
  ]
}
```

Errors:

- Name collision.
- Invalid path/name.
- Missing permission.
- Source changed or disappeared.

### 10. Delete files or folders

| Field | Value |
|---|---|
| Method | `POST` |
| Path | `/api/client/servers/{server}/files/delete` |
| Purpose | Delete selected entries |
| Permission | `file.delete` |
| Response | `204 No Content` |
| Screen | File Browser |

Body:

```json
{
  "root": "/plugins",
  "files": ["old.jar", "unused-folder"]
}
```

Safety:

- No undo.
- Confirm exact count/names.
- Typed confirmation for large or root-level deletion.
- Do not auto-retry.

### 11. Create folder

| Field | Value |
|---|---|
| Method | `POST` |
| Path | `/api/client/servers/{server}/files/create-folder` |
| Purpose | Create directory |
| Permission | `file.create` |
| Response | `204 No Content` |
| Screen | File Browser |

Body:

```json
{
  "root": "/plugins",
  "name": "NewFolder"
}
```

Errors:

- Existing name.
- Invalid name/path.
- Missing permission.
- Disk/state conflict.

### 12. Request file upload URL

| Field | Value |
|---|---|
| Method | `GET` |
| Path | `/api/client/servers/{server}/files/upload` |
| Purpose | Obtain short-lived signed Wings upload URL |
| Permission | `file.create` |
| Body | None |
| Response | `object: signed_url`, `attributes.url` |
| Screen | File Browser, Upload Queue |

Signed upload step:

```http
POST <attributes.url>?directory=/target/path
Content-Type: multipart/form-data

files=<binary file>
```

Notes:

- Panel-issued signed URL expires after 15 minutes in v1.13.0.
- Actual bytes go to signed Wings endpoint. This is approved flow, not direct daemon credential access.
- Request fresh URL per retry.
- Use multipart field name `files`.
- Node upload size limit varies by installation; verify through errors and test panel.
- Do not log URL or JWT query.
- Do not follow signed URL redirects to unexpected origin.

Errors:

- Upload too large.
- Destination unavailable.
- Signed token expired.
- Device loses network.
- Duplicate filename may overwrite based on Wings behavior; preflight directory check and warn. **Verify overwrite semantics on target panel.**

### 13. Request file download URL

| Field | Value |
|---|---|
| Method | `GET` |
| Path | `/api/client/servers/{server}/files/download` |
| Purpose | Obtain short-lived signed file download URL |
| Permission | `file.read-content` in effective v1.13.0 route/controller flow |
| Query | `file=/path/file.ext` |
| Response | `object: signed_url`, `attributes.url` |
| Screen | File Preview, File Browser |

Notes:

- Signed URL expires after 15 minutes in v1.13.0.
- Stream to app cache/share destination; do not load full file into JS memory.
- Delete temporary download after share/export when possible.
- Never persist signed URL.

### 14. Compress entries

| Field | Value |
|---|---|
| Method | `POST` |
| Path | `/api/client/servers/{server}/files/compress` |
| Purpose | Create archive from selected entries |
| Permission | `file.archive` |
| Response | New `file_object` for archive |
| Screen | File Browser |

Body:

```json
{
  "root": "/plugins",
  "files": ["config", "plugin.jar"]
}
```

Notes:

- Can take longer than normal API timeout.
- Use extended timeout around 60 seconds, but timeout does not prove failure.
- Refresh directory after timeout because archive may complete later.
- Disk limit may block archive.

### 15. Decompress archive

| Field | Value |
|---|---|
| Method | `POST` |
| Path | `/api/client/servers/{server}/files/decompress` |
| Purpose | Extract archive into current directory |
| Permission | Effective v1.13.0 request checks `file.create` |
| Response | `204 No Content` |
| Screen | File Browser |

Body:

```json
{
  "root": "/plugins",
  "file": "archive.tar.gz"
}
```

Notes:

- May overwrite existing paths. Strong confirmation required.
- Endpoint can run up to several minutes.
- Panel frontend uses long timeout; app should show asynchronous “may still be running” state after timeout.
- Permission differs from `file.archive`. **Verify in docs and on target panel.**

### 16. List backups

| Field | Value |
|---|---|
| Method | `GET` |
| Path | `/api/client/servers/{server}/backups` |
| Purpose | Paginated backup list |
| Permission | `backup.read` |
| Query | `page`, `per_page` capped at 50; default 20 |
| Screen | Backups |

Response data:

- `uuid`
- `is_successful`
- `is_locked`
- `name`
- `ignored_files`
- `checksum`
- `bytes`
- `created_at`
- `completed_at`
- `meta.pagination`
- `meta.backup_count`

Status derivation:

- `completed_at === null` and not failed: creating.
- `completed_at !== null && is_successful`: completed.
- `completed_at !== null && !is_successful`: failed.
- Verify edge cases on target panel.

### 17. Create backup

| Field | Value |
|---|---|
| Method | `POST` |
| Path | `/api/client/servers/{server}/backups` |
| Purpose | Start backup |
| Permission | `backup.create`; lock flag honored only if user also has `backup.delete` |
| Screen | Create Backup |

Body:

```json
{
  "name": "Before update",
  "is_locked": true,
  "ignored": "cache\nlogs/latest.log"
}
```

All fields optional. `ignored` is newline-separated string.

Response:

- Newly created backup object.

Errors:

- Feature limit reached.
- Backup already active/resource lock.
- Invalid name.
- Server state conflict.
- Node/storage failure.
- Timeout with unknown creation state: refresh list before retry.

### 18. View backup

| Field | Value |
|---|---|
| Method | `GET` |
| Path | `/api/client/servers/{server}/backups/{backup}` |
| Purpose | Refresh one backup |
| Permission | `backup.read` |
| Screen | Backup details; optional MVP optimization |

Use when waiting for one backup completion without refreshing entire page. Poll conservatively if WebSocket backup event unavailable.

### 19. Request backup download

| Field | Value |
|---|---|
| Method | `GET` |
| Path | `/api/client/servers/{server}/backups/{backup}/download` |
| Purpose | Obtain download URL |
| Permission | `backup.download` |
| Response | `object: signed_url`, `attributes.url` |
| Screen | Backups |

Notes:

- Returned URL may point to Panel, Wings, or storage provider depending backup driver.
- Treat entire URL as secret.
- Stream/download outside JS memory.
- Failed/incomplete backup cannot be downloaded.

### 20. Toggle backup lock

| Field | Value |
|---|---|
| Method | `POST` |
| Path | `/api/client/servers/{server}/backups/{backup}/lock` |
| Purpose | Lock unlocked backup or unlock locked backup |
| Permission | `backup.delete` |
| Body | None |
| Response | Updated backup object |
| Screen | Backups |

Important:

- Same endpoint toggles current state. No separate lock/unlock payload.
- Avoid duplicate requests.
- Refresh backup after timeout before retry because state may already have toggled.

### 21. Delete backup

| Field | Value |
|---|---|
| Method | `DELETE` |
| Path | `/api/client/servers/{server}/backups/{backup}` |
| Purpose | Permanently delete backup |
| Permission | `backup.delete` |
| Response | `204 No Content` |
| Screen | Backups |

Errors:

- Locked backup.
- Missing backup.
- Storage deletion failure.
- Do not auto-retry after timeout.

### 22. Get startup configuration

| Field | Value |
|---|---|
| Method | `GET` |
| Path | `/api/client/servers/{server}/startup` |
| Purpose | Load startup variables and command metadata |
| Permission | `startup.read` |
| Body | None |
| Screen | Startup |

Response:

- `data[]` egg variables:
  - `name`
  - `description`
  - `env_variable`
  - `default_value`
  - `server_value`
  - `is_editable`
  - `rules`
- `meta.startup_command`
- `meta.docker_images`
- `meta.raw_startup_command`

Do not assume variable is non-secret. API has no secret classification.

### 23. Update startup variable

| Field | Value |
|---|---|
| Method | `PUT` |
| Path | `/api/client/servers/{server}/startup/variable` |
| Purpose | Update one editable user-viewable variable |
| Permission | `startup.update` |
| Screen | Startup |

Body:

```json
{
  "key": "SERVER_PORT",
  "value": "25565"
}
```

Response:

- Updated egg variable.
- `meta.startup_command`.
- `meta.raw_startup_command`.

Errors:

- Variable missing/not viewable.
- Variable read-only.
- `422` egg-specific validation failure.
- Preserve exact string value, including empty string.

### 24. List server activity

| Field | Value |
|---|---|
| Method | `GET` |
| Path | `/api/client/servers/{server}/activity` |
| Purpose | Paginated server activity |
| Permission | `activity.read` |
| Query | `page`, `per_page` up to 100, `sort=timestamp` or `-timestamp`, `filter[event]=...`, `include=actor` |
| Screen | Activity |

Response fields:

- `id`
- `batch`
- `event`
- `is_api`
- `ip` when API permits
- `description`
- `properties`
- `has_additional_metadata`
- `timestamp`
- actor relationship when requested and available
- pagination

Notes:

- Current controller documents event partial filter and timestamp sort.
- Panel frontend type mentions IP filter, but v1.13.0 server controller only explicitly allows event filter. **Do not ship IP filter without target verification.**
- Admin activity may be hidden by panel configuration.
- Respect hidden/redacted IP values.

## Existing Client endpoint not selected for primary MVP

### REST command endpoint

```text
POST /api/client/servers/{server}/command
Body: { "command": "say hello" }
Permission: control.console
Response: 204
```

PteroPocket MVP sends commands over WebSocket as requested. REST endpoint can become fallback only after explicit compatibility testing. Do not silently switch transport because duplicate command delivery would be dangerous after timeout/reconnect.

### Backup restore

```text
POST /api/client/servers/{server}/backups/{backup}/restore
Body: { "truncate": true | false }
Permission: backup.restore
Response: 204
```

Excluded from recommended MVP. Add post-MVP with typed confirmation and dedicated test plan.

### Settings reinstall

```text
POST /api/client/servers/{server}/settings/reinstall
Permission: settings.reinstall
```

Excluded from v1. Keep warning language in security plan because future implementation is high-risk.

## WebSocket plan

### Connection flow

1. Confirm server has `websocket.connect`.
2. Call `GET /api/client/servers/{server}/websocket`.
3. Receive `data.socket` and `data.token`.
4. Open socket URL.
5. On socket open, send:

```json
{
  "event": "auth",
  "args": ["<token>"]
}
```

6. Wait for `auth success`.
7. Send:

```json
{ "event": "send logs", "args": [] }
```

8. Optionally request immediate stats:

```json
{ "event": "send stats", "args": [] }
```

9. Subscribe UI to normalized console/status/stats state.

### Message envelope

Incoming and outgoing messages:

```ts
interface WingsMessage {
  event: string;
  args?: string[];
}
```

Treat missing/non-array `args`, invalid JSON, oversized messages, and unknown events as recoverable protocol errors. Unknown event should be ignored and optionally counted in local redacted diagnostics.

### Origin requirement

Wings v1.13.0 accepts WebSocket upgrade only when `Origin` equals:

- Configured panel URL, or
- One entry in Wings `allowed_origins`.

Release-blocking spike:

- Verify Expo/React Native WebSocket sends controllable `Origin` on real iOS and Android.
- Preferred value: exact panel base URL expected by Wings.
- If standard API cannot set it, evaluate smallest audited native transport in Expo development build.
- Do not advise wildcard origin as normal setup.
- Exact behavior remains **verify on pinned Expo/React Native runtime and test panel**.

### Events to listen for

Core MVP:

| Event | `args[0]` | Use |
|---|---|---|
| `auth success` | none | Mark authenticated |
| `console output` | one console line/chunk | Append bounded console line |
| `status` | `offline`, `starting`, `running`, `stopping` | Live process state |
| `stats` | JSON string | Normalize resource stats |
| `token expiring` | none | Fetch fresh token and re-auth |
| `token expired` | none | Refresh immediately; reconnect if needed |
| `jwt error` | safe daemon detail | Refresh or fail auth |
| `daemon error` | error detail | Show console operation error |
| `throttled` | event name | Slow command/auth/log requests |

Useful while related screens active:

| Event | Use |
|---|---|
| `backup completed` | Refresh backups |
| `backup restore completed` | Refresh server and backups post-MVP |

Known but not required for MVP UI:

- `daemon message`
- `install output`
- `install started`
- `install completed`
- `transfer logs`
- `transfer status`

Ignore safely unless feature is implemented and permission allows.

### Stats event shape

`args[0]` is JSON string similar to:

```json
{
  "memory_bytes": 536870912,
  "memory_limit_bytes": 1073741824,
  "cpu_absolute": 12.4,
  "network": {
    "rx_bytes": 1000,
    "tx_bytes": 2000
  },
  "uptime": 123456,
  "state": "running",
  "disk_bytes": 987654321
}
```

`uptime` is milliseconds. Normalize WebSocket and REST stats into one app model.

### Events to send

| Event | Args | Permission/notes |
|---|---|---|
| `auth` | `[token]` | Required |
| `send logs` | none/empty | Wings returns configured tail only while environment is running |
| `send stats` | none/empty | Immediate snapshot |
| `send command` | `[command]` | `control.console`; server must not be offline |

Supported by Wings but not used for MVP power flow:

| Event | Args | Note |
|---|---|---|
| `set state` | `[start|stop|restart|kill]` | PteroPocket uses REST `/power` instead |

### Console history

Wings default initial tail: **150 lines**, configurable by node operator.

App limits:

- Default retained history: 1,000 lines.
- User options: 500, 1,000, 2,000.
- Secondary byte ceiling: 2 MiB default.
- Per incoming line/chunk ceiling: 32 KiB; truncate with visible marker.
- Drop oldest lines in batches to reduce render churn.
- Do not persist console history by default.
- Clear buffer when user logs out or wipes data.

Rendering:

- Virtualized list.
- Batch state updates at 50–100 ms during bursts.
- Pause auto-scroll only, not ingestion.
- Strip unsafe terminal control sequences. ANSI color support must use vetted parser.

### Command handling

- Keep one in-flight UI send action only long enough to serialize local write.
- WebSocket protocol provides no command acknowledgment.
- Mark “sent” when socket write succeeds, not “executed”.
- Do not auto-resend command after reconnect.
- Do not persist command history by default.
- Limit command length app-side to reasonable value; Wings read limit is 4 KiB for incoming WebSocket messages in v1.13.0.
- Show `throttled` event. Wings v1.13.0 applies a burst/rate limiter to commands; app should send only at human interaction pace.

### Token refresh

Current Panel v1.13.0 issues 10-minute WebSocket JWT.

Strategy:

- Keep issuance time and decode `exp` claim for scheduling only; never treat decoded token as verified authority.
- Single-flight refresh around 60–90 seconds before `exp`.
- Also refresh on `token expiring`, `token expired`, and refreshable `jwt error`.
- Fetch new token through Client API.
- Send new `auth` event over existing open socket.
- On `auth success`, keep existing subscriptions; Wings avoids duplicate listener registration for token refresh.
- If refresh fails before expiry, retry Client API with bounded exponential backoff.
- If token expires, close and reconnect after fresh token.
- If Client key returns `401`, stop and require credential update.

### Reconnect strategy

Reconnect only while:

- App is foreground.
- At least one active screen needs live socket.
- User remains connected to panel.

Backoff:

- 1 s, 2 s, 4 s, 8 s, 15 s, 30 s max.
- Add 20% jitter.
- Reset after stable authenticated connection.
- After 10 consecutive failures, show persistent Retry action; low-frequency retry may continue only while foreground.

On reconnect:

- Request fresh WebSocket credentials.
- Create new socket.
- Re-authenticate.
- Request logs and stats once.
- Deduplicate event listeners before replacing connection.
- Do not resend commands or power actions.

Stop reconnecting on:

- User leaves all live screens and no overview subscriber remains.
- App backgrounds beyond short grace period.
- Logout.
- `403` missing permission.
- Suspended/blocked close codes such as current Wings `4409`/`4400`.

### Memory and lifecycle controls

- One socket per selected server, shared by subscribed screens.
- No sockets for every server-list row.
- Close when last subscriber leaves after short grace period.
- Remove all handlers on close.
- Keep latest stats only; never queue stats history unless chart feature explicitly added.
- Throttle resource UI rendering to at most 1 update/second.
- Bound console by lines and bytes.
- Cancel token timers and reconnect timers on cleanup.
- Ignore late events from superseded connection using connection generation ID.
- Never store token, socket URL, console, or commands in persistent query cache.

## Rate limits

Panel v1.13.0 default Client API limit:

- 256 requests per minute per authenticated user.
- Installation can override `APP_API_CLIENT_RATELIMIT`.

Additional v1.13.0 server-resource limits relevant to planning:

- WebSocket token: 5 per minute per server.
- Backup restore: 3 per 15 minutes per server.
- File pull, not in MVP: 5 per 10 minutes per server.

Reverse proxies and custom forks may add stricter limits. Verify on target panel.

App controls:

- Limit parallel server resource requests.
- Back off on `429`.
- Use pagination.
- Avoid polling when WebSocket provides live stats.
- Pause in background.
- Debounce search.
- Coalesce duplicate reads through query cache.
- Never retry mutation automatically.

## Permission map used by MVP

| Feature | Permission |
|---|---|
| WebSocket connect/read console/live stats | `websocket.connect` |
| Send console command | `control.console` |
| Start | `control.start` |
| Stop | `control.stop` |
| Kill | `control.stop` |
| Restart | `control.restart` |
| List files | `file.read` |
| Read/download file | `file.read-content` |
| Create folder/upload/write/decompress in v1.13.0 | `file.create` |
| Rename | `file.update` |
| Delete file/folder | `file.delete` |
| Compress | `file.archive` |
| List/view backups | `backup.read` |
| Create backup | `backup.create` |
| Lock/unlock/delete backup | `backup.delete` |
| Download backup | `backup.download` |
| View startup | `startup.read` |
| Edit startup variable | `startup.update` |
| View activity | `activity.read` |

Server owner receives wildcard semantics.

## API verification checklist before implementation

- Confirm target minimum Panel/Wings version.
- Re-check route paths at chosen tag.
- Re-check file write and decompress permission behavior.
- Test signed upload multipart field and overwrite behavior.
- Test backup status derivation.
- Test `Origin` behavior on iOS and Android.
- Confirm token lifetime and refresh events.
- Confirm proxy preserves WebSocket upgrade.
- Confirm response shape with owner and restricted subuser.
- Confirm self-hosted panels behind subpath, if supported.
- Confirm HTTP redirect behavior and disallow cross-origin auth redirects.
- Confirm activity filter support.
