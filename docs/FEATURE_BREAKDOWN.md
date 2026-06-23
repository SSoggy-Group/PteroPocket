# PteroPocket Feature Breakdown

## 1. Add panel

### User story

As server owner or subuser, I want to connect my panel with URL and Client API key so app can load servers without creating another account.

### User flow

1. Open Welcome.
2. Tap Add Panel.
3. Enter optional display name, HTTPS URL, Client API key.
4. App validates locally.
5. App calls server list endpoint.
6. On success, key enters secure storage and panel metadata enters local storage.
7. Open Server List.

### API endpoints

- `GET /api/client`

### UI details

- Secure key field.
- Exact host shown before submit.
- Four-step connection progress.
- Key never shown after save.
- Link explaining Client key vs Application key.

### Edge cases

- URL includes `/api/client`.
- URL has trailing slash or non-default port.
- HTTP URL.
- Invalid certificate.
- Redirect to another origin.
- Application key.
- IP-restricted key.
- Valid key with zero servers.
- Panel returns HTML/proxy error.

### Acceptance criteria

- Invalid input makes no request.
- Production refuses HTTP.
- Cross-origin redirect never receives Bearer header.
- Key saved only after valid authenticated response.
- Failed setup leaves no persisted key.
- Zero-server account can still connect and sees useful empty state.

## 2. Server list

### User story

As user, I want all accessible servers in one list so I can identify which need attention.

### User flow

1. App loads first page.
2. User searches or filters.
3. Resource previews load with limited concurrency.
4. User pulls to refresh or scrolls for next page.
5. Tap server opens Overview.

### API endpoints

- `GET /api/client`
- `GET /api/client/servers/{server}/resources`

### UI details

- Name, description, status, primary address.
- CPU/memory preview.
- Attention banner for suspended/installing/maintenance.
- Stale indicator when resource preview fails.

### Edge cases

- Hundreds of servers.
- Duplicate names.
- No description/allocation.
- Partial resource failures.
- `429` from fan-out.
- Server removed between pages.
- User loses access.

### Acceptance criteria

- Pagination honors metadata.
- Search debounced.
- No WebSocket per row.
- At most configured number of parallel resource calls.
- One failed row does not fail list.
- Pull-to-refresh preserves visible data until replacement succeeds.

## 3. Server overview

### User story

As user, I want current state, limits, and key actions on one screen so I can assess server quickly.

### User flow

1. Load server details.
2. Load REST resource snapshot.
3. If live connection available/subscribed, merge WebSocket status/stats.
4. User follows quick link or power action.

### API endpoints

- `GET /api/client/servers/{server}`
- `GET /api/client/servers/{server}/resources`
- `GET /api/client/servers/{server}/websocket` only while live subscription is active

### UI details

- State card.
- CPU, memory, disk, network, uptime grid.
- Power controls.
- Operational-state banner.
- Permission-aware feature tabs.

### Edge cases

- Panel status and process state differ.
- Node unavailable.
- Suspended server.
- Unlimited limits (`0`).
- Transfer/install/restore state.
- Live stats stale after socket disconnect.

### Acceptance criteria

- Panel status and process state are displayed distinctly when needed.
- Stats show units and configured limits.
- Stale live data receives timestamp/label.
- Restricted feature controls are hidden/disabled with explanation.
- Screen remains useful when WebSocket unavailable.

## 4. Resource stats

### User story

As user, I want readable live resource usage so I can diagnose overload.

### User flow

1. REST snapshot loads.
2. WebSocket stats replace snapshot when authenticated.
3. App renders latest values at controlled cadence.
4. Backgrounding pauses live work.

### API endpoints/events

- `GET /api/client/servers/{server}/resources`
- WebSocket `stats`
- WebSocket send `send stats`

### UI details

- Large values.
- Thin progress bars.
- CPU, memory, disk, RX/TX, uptime.
- No decorative graphs in MVP.

### Edge cases

- Negative/malformed values.
- Memory limit missing in WebSocket payload.
- Server offline but disk non-zero.
- CPU above configured limit or above 100%.
- High event frequency.

### Acceptance criteria

- Normalizer handles REST and WebSocket shapes.
- Latest stats only retained.
- UI updates at most once per second.
- Non-finite values rejected.
- Offline state shows CPU/memory appropriately while preserving disk.

## 5. Power actions

### User story

As authorized user, I want to start, stop, restart, or force-kill server safely.

### User flow

1. Tap action.
2. App checks permission and current state.
3. Show appropriate confirmation.
4. Send REST power signal.
5. Mark action pending.
6. Wait for live status or refresh resources.
7. Show result or timeout state.

### API endpoints

- `POST /api/client/servers/{server}/power`
- `GET /api/client/servers/{server}/resources`

### UI details

- Start/stop/restart together.
- Kill separated under danger.
- Pending state blocks duplicates.
- “Signal sent” wording before final state arrives.

### Edge cases

- Request timeout after server accepted action.
- Permission revoked.
- Server changes state between tap and response.
- Stop command hangs; user then chooses kill.
- Node unavailable.

### Acceptance criteria

- Exact signal values used.
- Kill requires typed server name.
- No automatic retry.
- Timeout triggers state refresh before user retry.
- Action availability matches permission and state.

## 6. Console

### User story

As user, I want live console output so I can inspect server behavior away from desktop.

### User flow

1. Open Console.
2. Request WebSocket token/URL.
3. Connect and authenticate.
4. Request recent logs and stats.
5. Stream output.
6. Reconnect/token-refresh as needed.
7. Close after screen/subscribers leave.

### API endpoints/events

- `GET /api/client/servers/{server}/websocket`
- Send `auth`
- Send `send logs`
- Send `send stats`
- Listen `auth success`, `console output`, `status`, `stats`, `token expiring`, `token expired`, `jwt error`, `daemon error`, `throttled`

### UI details

- Terminal surface.
- Connection chip.
- Pause auto-scroll.
- Jump to latest.
- Clear local view.
- Copy line.
- Font size control.

### Edge cases

- WebSocket Origin rejected.
- Token expires.
- Socket URL host differs from panel.
- Node TLS failure.
- Server offline returns no recent logs.
- Console spam/huge line.
- App backgrounds.

### Acceptance criteria

- Real-device iOS and Android Origin test passes.
- Token never persists/logs.
- History bounded by lines and bytes.
- List remains responsive under spam test.
- Exactly one listener set per active connection.
- Reconnect does not duplicate lines because of duplicate handlers.
- Background closes connection after grace period.

## 7. Command input

### User story

As authorized user, I want to send console command quickly and know whether it was transmitted.

### User flow

1. Enter command.
2. Tap Send.
3. App validates connected/authenticated/permission state.
4. Send WebSocket `send command`.
5. Clear composer after socket write.

### API endpoints/events

- WebSocket send `send command`
- Listen `daemon error`, `throttled`, `status`

### UI details

- Composer above keyboard.
- Send button.
- Unsent text preserved through reconnect.
- Optional session-only command history.

### Edge cases

- Connection drops at send.
- No server-side acknowledgment.
- Command contains secret.
- Server offline/starting but not attached.
- Oversized command.
- Rate throttling.

### Acceptance criteria

- UI says “sent”, never “executed”.
- Command not auto-retried.
- Command not logged or persisted by default.
- Missing `control.console` disables composer.
- Message remains under safe WebSocket size.

## 8. File browser

### User story

As authorized user, I want to browse and manage server files without full SFTP client.

### User flow

1. Open Files at root.
2. Navigate folders through rows/breadcrumbs.
3. Long-press/select entries.
4. Create folder, rename, delete, upload, download, compress, or decompress based on permission.
5. Refresh directory after mutation.

### API endpoints

- `GET .../files/list`
- `POST .../files/create-folder`
- `PUT .../files/rename`
- `POST .../files/delete`
- `GET .../files/upload`
- `GET .../files/download`
- `POST .../files/compress`
- `POST .../files/decompress`

### UI details

- Breadcrumbs.
- Folders first.
- Size and modified time.
- Selection mode.
- Bottom action bar.
- No swipe-to-delete.

### Edge cases

- Empty/huge directory.
- Strange filename/control characters.
- Symlink.
- Path disappears.
- Mixed file/folder selection.
- Archive operation times out but continues.
- Duplicate upload name.
- Signed URL expires.

### Acceptance criteria

- Paths normalized and never escape server root.
- Permissions control each action.
- Delete requires strong confirmation.
- Upload/download streams without loading full data into JS.
- Signed URLs not persisted/logged.
- Directory refresh follows mutations.

## 9. File editor

### User story

As authorized user, I want to change small text config files safely.

### User flow

1. Open likely text file.
2. Load content.
3. Edit locally.
4. Tap Save.
5. Re-check latest metadata when practical.
6. If conflict, require explicit choice.
7. Send full replacement content.
8. Preserve draft on failure.

### API endpoints

- `GET .../files/contents`
- `POST .../files/write?file=...`
- `GET .../files/list` for conflict check

### UI details

- Monospace editor.
- Dirty indicator.
- Save.
- Back interception.
- Conflict sheet.
- Size warning.

### Edge cases

- Binary file.
- File exceeds app or panel limit.
- Invalid UTF-8.
- Remote file changes.
- Save timeout.
- Permission quirk requiring `file.create`.
- File deleted/renamed remotely.

### Acceptance criteria

- App soft limit defaults to 1 MiB.
- Save replaces raw text body with correct content type.
- Dirty draft survives transient error.
- Back cannot silently discard changes.
- Conflict cannot silently overwrite.
- File contents never logged.

## 10. Backups

### User story

As user, I want to create and manage backups so I can protect server before changes.

### User flow

1. Load backup page.
2. Create optional named backup.
3. Refresh through WebSocket completion event or conservative polling.
4. Download, lock/unlock, or delete completed backup.

### API endpoints/events

- `GET .../backups`
- `POST .../backups`
- `GET .../backups/{backup}`
- `GET .../backups/{backup}/download`
- `POST .../backups/{backup}/lock`
- `DELETE .../backups/{backup}`
- WebSocket `backup completed`

### UI details

- Count/limit.
- Status card.
- Create form.
- Lock indicator.
- Download progress delegated to platform.

### Edge cases

- Limit reached.
- Backup in progress.
- Failed backup.
- Lock flag ignored without delete permission.
- Toggle timeout leaves state unknown.
- Download URL expires.
- Storage provider redirect.

### Acceptance criteria

- List paginates.
- Create timeout refreshes before retry.
- Lock toggle refreshes after ambiguous timeout.
- Locked backup cannot be deleted without unlock.
- Delete uses strong confirmation.
- Restore absent from MVP UI.

## 11. Startup variables

### User story

As authorized user, I want to view startup configuration and edit allowed variables.

### User flow

1. Load startup config.
2. Review command and variables.
3. Open editable variable.
4. Change exact string.
5. Submit.
6. Display server-side validation or refreshed command.

### API endpoints

- `GET .../startup`
- `PUT .../startup/variable`

### UI details

- Startup command code block.
- Variable cards.
- Editable/read-only badge.
- Rules visible.
- Value treated as sensitive.

### Edge cases

- Variable read-only.
- Hidden variable not returned.
- Empty value.
- Complex Laravel rule string.
- Permission changes.
- Value may contain secret.

### Acceptance criteria

- Only returned user-viewable variables appear.
- `is_editable` enforced in UI and server remains authority.
- Exact value preserved.
- `422` field error shown inline.
- No claim that restart is always required.

## 12. Activity logs

### User story

As user, I want activity history so I can understand what changed and by whom.

### User flow

1. Load newest page with actor include.
2. Filter by event text.
3. Expand metadata.
4. Paginate.

### API endpoints

- `GET .../activity?include=actor&sort=-timestamp`

### UI details

- Human description.
- Event key fallback.
- Actor.
- API badge.
- Timestamp.
- Metadata expansion.

### Edge cases

- Actor deleted/null.
- IP hidden.
- Unknown event.
- Properties contain arrays/objects.
- Admin activity hidden by panel.
- IP filter unsupported despite old frontend type.

### Acceptance criteria

- Unknown events still render safely.
- Hidden IP remains hidden.
- Event filter only shipped after verified behavior.
- Pagination works.
- Metadata renderer cannot execute markup.

## 13. Settings

### User story

As user, I want to manage security, panel connection, console preferences, and local data.

### User flow

1. Open Settings.
2. Review panel URL.
3. Test connection, replace key, change local preferences, clear cache, logout, or wipe.

### API endpoints

- `GET /api/client` for test connection.

### UI details

- Grouped sections.
- Destructive items at bottom.
- App version and unofficial notice.
- Secure key replacement flow.

### Edge cases

- Replacement key invalid.
- Secure-store deletion fails.
- App lock unsupported.
- Cache deletion partial.
- iOS keychain persists across reinstall.

### Acceptance criteria

- Old key remains until replacement key validates, then atomic swap.
- Logout performs full cleanup order.
- Wipe does not report success if secure deletion fails.
- Preferences never contain secrets.

## 14. Multi-panel support later

### User story

As user with several panels, I want quick switching without mixing credentials or server caches.

### User flow

1. Add second panel.
2. Switch from panel picker.
3. App closes current sockets.
4. Load selected panel cache and servers.

### API endpoints

- Same endpoints, scoped by selected panel base URL/key.

### UI details

- Panel switcher in server-list header.
- Host visible under display name.
- Per-panel status.

### Edge cases

- Same hostname with different port/path.
- Same server UUID on different panels.
- One panel offline.
- Credential removed for one panel.

### Acceptance criteria

- Every cache key includes `panelId`.
- No request can use key from different panel.
- Socket closes before switch.
- Logout can target one panel or all.

## 15. Notifications later

### User story

As user, I want local alerts for important server changes without giving PteroPocket backend my key.

### User flow

To be designed after platform/background constraints research.

### API endpoints

- Resource/WebSocket/backup endpoints only while app has legitimate execution time.

### UI details

- Opt-in per server/event.
- Clear limitations.
- No promise of real-time delivery without backend.

### Edge cases

- iOS background suspension.
- Android battery optimization.
- No backend.
- Key access while locked.
- Excessive polling/rate limits.

### Acceptance criteria

- No key leaves device.
- No misleading “real-time” claim.
- Background behavior documented and tested.
- Feature omitted if reliable secure behavior is not feasible.

## 16. Widgets later

### User story

As user, I want glanceable server state on home screen.

### User flow

1. Select panel/server and widget style.
2. App writes safe cached snapshot to shared storage.
3. Widget displays status and freshness.
4. Opening widget deep-links to app.

### API endpoints

- No direct widget API call unless platform-secure background design exists.

### UI details

- Server name.
- Status.
- CPU/memory optional.
- “Updated X min ago”.
- No power buttons in first widget version.

### Edge cases

- Stale data.
- Device locked.
- Panel removed.
- Shared storage accidentally contains key.

### Acceptance criteria

- Widget shared storage contains no credentials, tokens, console, paths, or startup values.
- Staleness always visible.
- Widget action opens authenticated app.

