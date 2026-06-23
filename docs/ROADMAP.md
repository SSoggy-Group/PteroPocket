# PteroPocket Build Roadmap

## Current implementation status

As of 2026-06-22:

- Phase 0 technical spikes: complete.
- Phase 1 navigation/UI shell: complete for MVP routes; later feature screens remain intentional placeholders.
- Phase 2 secure panel login: complete for one panel.
- Phase 3 server list/detail: core complete with server-side name search and pagination.
- Phase 4 overview/stats: core complete with foreground REST polling every 20 seconds.
- Phase 5 power actions: core complete with permission/state checks, duplicate prevention, confirmations, and typed kill confirmation.
- Real-panel verification still required on disposable servers before power controls are considered release-tested.
- Phase 6 WebSocket console: core complete with bounded output, token refresh,
  reconnect, foreground lifecycle, status/stats bridge, and command input.
- Real-device 30-minute, network-switch, Origin, and console-spam tests remain
  before Phase 6 is release-tested.
- Phase 7 files: core complete with listing, search, navigation, small text
  editing, conflict preflight, upload/download, rename, folder creation,
  compression, decompression, and typed deletion confirmation.
- Real-device large transfer, overwrite, redirect, expiry, cancellation, and
  panel-specific permission tests remain before Phase 7 is release-tested.
- Phase 8 backups: core complete with pagination, create form, conservative
  refresh, signed download/export, lock toggle, limits, and typed deletion.
- Restore remains intentionally excluded from v1.
- Real-device tests across Wings-local and S3 backup drivers remain.
- Phase 9 startup/activity: core complete with hidden-by-default variable
  values, validated edits, event filtering, pagination, actors, and redacted
  expandable metadata.
- Real-panel restricted-subuser and unknown-event tests remain.
- Phase 10 polish/release remains.

Phase 10 progress:

- README, privacy document, changelog, versioning, secret scan, lint, typecheck,
  tests, Expo Doctor, and platform export checks complete.
- Remaining release work: app icon, store screenshots/video, accessibility
  device audit, compatibility matrix, TestFlight/internal Android beta, and
  destructive-action testing on disposable infrastructure.

## Roadmap principles

- Build vertical slices.
- Keep fake data until screen behavior is stable.
- Prove risky integrations early.
- Owner and restricted-subuser testing begins with first real endpoint.
- Every phase leaves app shippable to internal testers.
- API changes update `docs/API_MAP.md`.
- Security decisions update `docs/SECURITY_PLAN.md`.

## Proposed project structure

Names may change during setup; boundaries should remain.

```text
app/
  _layout.tsx
  index.tsx
  add-panel.tsx
  settings.tsx
  servers/
    index.tsx
    [serverUuid]/
      _layout.tsx
      index.tsx
      console.tsx
      files/
      backups.tsx
      startup.tsx
      activity.tsx
src/
  api/
    client.ts
    endpoints/
    normalizers/
  auth/
  components/
  features/
    panels/
    servers/
    console/
    files/
    backups/
    startup/
    activity/
    settings/
  security/
  storage/
  theme/
  types/
  utils/
tests/
docs/
```

## Phase 0: Repo setup

### Goal

Create minimal Expo TypeScript foundation and prove release-blocking technical assumptions before broad UI work.

### Tasks

- Initialize Expo app with TypeScript and pnpm.
- Choose pinned Expo/React Native versions.
- Add formatting, linting, typecheck, tests.
- Configure path aliases.
- Add theme tokens.
- Add environment split for dev/test/release.
- Define API client interface without real credential persistence.
- Add secret-redaction utility and tests.
- Add URL normalization/validation utility and tests.
- Spike real-device WebSocket against Pterodactyl v1.13.0:
  - Request token manually or through temporary local test.
  - Confirm `Origin` behavior on iOS and Android.
  - Confirm custom header capability.
  - Confirm `auth success`, logs, stats.
- Spike signed upload/download using development screen or isolated test harness.
- Decide whether Expo Go is insufficient and standardize development builds.
- Record supported Panel/Wings baseline.

### Files likely to change

- `package.json`
- `pnpm-lock.yaml`
- `app.json` or `app.config.ts`
- `tsconfig.json`
- `eslint.config.*`
- `app/_layout.tsx`
- `src/theme/*`
- `src/security/redact.ts`
- `src/utils/panelUrl.ts`
- `src/api/types.ts`
- `tests/security/*`
- `tests/utils/*`
- `docs/API_MAP.md`
- `docs/SECURITY_PLAN.md`

### Done criteria

- App launches on iOS and Android development builds.
- Typecheck, lint, unit test commands pass.
- No secrets in sample config.
- WebSocket Origin result documented with chosen transport.
- Signed transfer feasibility documented.
- Release build refuses HTTP panel URL.
- No full feature UI implemented.

### Testing checklist

- Fresh install on iOS simulator and Android emulator.
- Real iPhone/iPad and Android phone WebSocket spike.
- Valid and invalid HTTPS URL tests.
- Cross-origin redirect test.
- Redaction test with Client key, Bearer header, JWT query.
- Background/foreground socket behavior observation.

## Phase 1: Fake UI

### Goal

Build complete navigation and major screens with typed fixtures before connecting credentials.

### Tasks

- Welcome and Add Panel forms.
- Server list.
- Server detail navigation.
- Overview cards.
- Console shell.
- File browser/editor shell.
- Backup list/create shell.
- Startup list.
- Activity list.
- Settings.
- Shared loading, empty, error, toast, dialog components.
- Accessibility labels and dynamic type pass.
- Fixture models match `DATA_MODEL.md`.
- Add screenshot test states if tooling remains lightweight.

### Files likely to change

- `app/**/*`
- `src/components/**/*`
- `src/features/**/*`
- `src/theme/**/*`
- `src/types/**/*`
- `src/fixtures/**/*`
- `tests/components/**/*`

### Done criteria

- Every MVP screen reachable with fake data.
- All requested empty/loading/error states demonstrated.
- Dangerous confirmations exist.
- Dark theme matches UI spec.
- No real API key input is persisted.
- Navigation works with keyboard, safe areas, and back gestures.

### Testing checklist

- Small and large phone sizes.
- Dynamic type.
- Screen reader labels.
- Dark contrast.
- Long server/file names.
- Empty lists.
- Offline/error fixture.
- Owner and restricted-permission fixtures.
- Dirty editor back behavior.

## Phase 2: Secure panel login

### Goal

Connect one panel safely and persist Client key only in secure storage.

### Tasks

- Implement panel URL normalization.
- Build Client API HTTP client.
- Add Bearer header only for intended panel origin.
- Implement safe redirects/timeouts/error mapping.
- Add `GET /api/client` connection test.
- Add secure credential repository.
- Add non-secret panel metadata repository.
- Implement session restore.
- Implement key replacement.
- Implement logout and wipe.
- Prevent secrets in logs/devtools.

### Files likely to change

- `src/api/client.ts`
- `src/api/errors.ts`
- `src/auth/*`
- `src/storage/credentials.ts`
- `src/storage/panels.ts`
- `src/security/*`
- `src/features/panels/*`
- `app/add-panel.tsx`
- `app/_layout.tsx`
- `app/settings.tsx`
- `tests/api/*`
- `tests/security/*`

### Done criteria

- Valid Client key connects.
- Application key receives specific error.
- Failed validation stores nothing.
- Relaunch restores panel session.
- Logout deletes key/cache.
- Wipe clears all local data.
- HTTP and invalid TLS fail closed in release build.

### Testing checklist

- Valid/invalid/revoked key.
- `ptla_` Application key.
- IP-restricted key.
- Panel with zero servers.
- Same-origin and cross-origin redirects.
- TLS failure.
- Timeout/HTML proxy error.
- iOS reinstall behavior.
- Android backup restore behavior.
- Secure-store failure simulation.

## Phase 3: Real server list

### Goal

Replace fixtures with paginated server data and normalized permissions.

### Tasks

- Implement server DTOs/normalizers.
- Implement server list pagination/search.
- Implement server detail endpoint.
- Normalize owner wildcard and subuser permissions.
- Add limited-concurrency resource previews.
- Add query caching and refresh.
- Add stale data labels.
- Remove list fixtures from production path.

### Files likely to change

- `src/api/endpoints/servers.ts`
- `src/api/normalizers/server.ts`
- `src/features/servers/*`
- `src/types/server.ts`
- `app/servers/index.tsx`
- `app/servers/[serverUuid]/_layout.tsx`
- `tests/api/serverNormalizer.test.ts`
- `tests/features/serverList.test.tsx`

### Done criteria

- Server list loads first and later pages.
- Search uses `filter[*]`.
- Detail uses full UUID.
- Missing permissions hide relevant tabs/actions.
- Partial resource failure does not fail list.
- `429` handled without request storm.

### Testing checklist

- Owner.
- Subuser.
- 0, 1, 50, 100+ servers.
- Duplicate names.
- Suspended/installing/maintenance states.
- Missing description.
- Legacy/new identifier modes.
- Slow panel and rate limit.

## Phase 4: Server overview and stats

### Goal

Deliver useful operational dashboard with REST stats and prepared live-state bridge.

### Tasks

- Implement resources endpoint.
- Normalize stats.
- Build resource display helpers.
- Add foreground polling.
- Stop polling in background.
- Add status/operational banners.
- Add live stats interface so WebSocket phase can replace REST source later.
- Add freshness timestamp.

### Files likely to change

- `src/api/endpoints/resources.ts`
- `src/api/normalizers/resources.ts`
- `src/features/servers/overview/*`
- `src/features/servers/hooks/*`
- `src/types/resources.ts`
- `app/servers/[serverUuid]/index.tsx`
- `tests/api/resourcesNormalizer.test.ts`

### Done criteria

- CPU, memory, disk, network, uptime render accurately.
- Unlimited/missing limits display correctly.
- Poll cadence remains under rate budget.
- Background pauses network.
- Node failure distinct from panel failure.

### Testing checklist

- Running/offline/starting/stopping.
- Suspended.
- CPU above 100%.
- Unlimited limits.
- Large byte values.
- Node timeout.
- Rapid app foreground/background.

## Phase 5: Power actions

### Goal

Add safe REST power control.

### Tasks

- Implement `POST /power`.
- Build action availability helper.
- Add standard and strong confirmations.
- Add pending state and duplicate prevention.
- Refresh stats after accepted signal.
- Integrate later with live status updates.
- Add analytics-free local activity feedback only.

### Files likely to change

- `src/api/endpoints/power.ts`
- `src/features/servers/power/*`
- `src/security/dangerousActions.ts`
- `app/servers/[serverUuid]/index.tsx`
- `tests/features/powerActions.test.tsx`

### Done criteria

- All four signals correct.
- Permissions respected.
- Kill typed confirmation.
- Timeout treated as unknown.
- No automatic mutation retry.
- Final state refreshes.

### Testing checklist

- Start offline server.
- Stop running server.
- Restart running/offline behavior.
- Kill stopping server.
- Missing each permission.
- Node unavailable.
- Request timeout after delivery.
- Double tap.

## Phase 6: WebSocket console

### Goal

Ship stable, memory-bounded live console and command input.

### Tasks

- Implement WebSocket token endpoint.
- Implement connection service and shared subscription lifecycle.
- Set correct Origin through proven transport.
- Authenticate.
- Parse message envelope.
- Handle console/status/stats.
- Request logs/stats.
- Implement token refresh.
- Implement reconnect/backoff.
- Implement bounded console reducer.
- Implement virtualized terminal view.
- Sanitize control sequences.
- Add command input over WebSocket.
- Add pause auto-scroll/jump/copy.
- Bridge live stats into Overview.

### Files likely to change

- `src/api/endpoints/websocket.ts`
- `src/features/console/connection/*`
- `src/features/console/store/*`
- `src/features/console/components/*`
- `src/features/console/protocol.ts`
- `src/features/console/sanitize.ts`
- `src/types/websocket.ts`
- `app/servers/[serverUuid]/console.tsx`
- `tests/console/*`

### Done criteria

- Connect/auth works on real iOS and Android.
- Refresh works past 10-minute token lifetime.
- Network loss reconnects.
- Commands send once.
- Memory remains bounded during spam test.
- Leaving screen releases subscribers/socket after grace period.
- Overview can receive live stats without duplicate socket.

### Testing checklist

- 30+ minute session.
- Token expiring/expired.
- Airplane mode.
- Wi-Fi/cellular switch.
- App background/resume.
- Server restart.
- Server suspended.
- Origin rejection.
- Malformed/unknown message.
- Giant console line.
- 10,000-line burst.
- Command throttle.

## Phase 7: Files

### Goal

Deliver safe directory management and small-file editing.

### Tasks

- Implement directory list.
- Path normalization and breadcrumbs.
- Create folder, rename, delete.
- Signed upload with progress/cancel.
- Signed download/export.
- Compress/decompress.
- Read text content.
- Editor with dirty state.
- Conflict preflight using latest metadata.
- Draft preservation on error.
- File permission capability helpers.

### Files likely to change

- `src/api/endpoints/files.ts`
- `src/api/normalizers/file.ts`
- `src/features/files/**/*`
- `src/security/remotePath.ts`
- `src/storage/tempFiles.ts`
- `app/servers/[serverUuid]/files/**/*`
- `tests/files/**/*`

### Done criteria

- Full required file operation set works on test panel.
- Large files never load into JS editor.
- Upload/download stream.
- Signed URLs remain memory-only.
- Delete/overwrite/decompress confirmations exist.
- Save conflict cannot silently overwrite.
- File permission quirks documented.

### Testing checklist

- Empty/large directory.
- Spaces, Unicode, long names.
- Symlink.
- Binary/large text.
- Upload duplicate.
- Upload cancel/retry/expiry.
- Download large file.
- Rename collision.
- Delete folder tree.
- Compress disk-limit error.
- Decompress timeout/overwrite.
- Remote change during edit.

## Phase 8: Backups

### Goal

Add backup list, create, download, lock/unlock, and delete.

### Tasks

- Implement backup normalizer and pagination.
- Create form.
- Poll one in-progress backup conservatively.
- Refresh on WebSocket backup event.
- Signed download.
- Toggle lock safely.
- Delete confirmation.
- Feature-limit display.

### Files likely to change

- `src/api/endpoints/backups.ts`
- `src/api/normalizers/backup.ts`
- `src/features/backups/**/*`
- `app/servers/[serverUuid]/backups.tsx`
- `tests/backups/**/*`

### Done criteria

- Backup states correct.
- Limits shown.
- Create works with optional fields.
- Lock toggle handles ambiguous timeout.
- Download works for test backup storage drivers available.
- Restore remains absent.

### Testing checklist

- No backups.
- In-progress/success/failed.
- Limit reached.
- Create without delete permission and `is_locked`.
- Toggle timeout.
- Locked delete attempt.
- Download expired URL.
- Local Wings and S3-style driver if available.

## Phase 9: Startup variables and activity

### Goal

Complete remaining MVP read/edit and audit features.

### Tasks

- Implement startup get/update.
- Normalize variables and command metadata.
- Add inline validation.
- Keep startup values out of logs/cache persistence.
- Implement activity pagination/filter/sort.
- Include actor.
- Build safe metadata renderer.

### Files likely to change

- `src/api/endpoints/startup.ts`
- `src/api/endpoints/activity.ts`
- `src/api/normalizers/startup.ts`
- `src/api/normalizers/activity.ts`
- `src/features/startup/**/*`
- `src/features/activity/**/*`
- `app/servers/[serverUuid]/startup.tsx`
- `app/servers/[serverUuid]/activity.tsx`
- `tests/startup/**/*`
- `tests/activity/**/*`

### Done criteria

- Read-only/editable variables correct.
- Server validation displayed.
- Hidden variables never inferred.
- Activity actor/IP privacy respected.
- Unknown events/properties render safely.

### Testing checklist

- Restricted startup/activity permissions.
- Editable/read-only/empty variable.
- Rule failure.
- Secret-like value redaction.
- Null/deleted actor.
- Hidden IP.
- Unknown event.
- Pagination and filter.

## Phase 10: Polish and release

### Goal

Stabilize security, accessibility, performance, compatibility, store assets, and support docs.

### Tasks

- Full test plan.
- Performance profiling on low/mid-range devices.
- Accessibility audit.
- Copy and error-message pass.
- Network interruption pass.
- Secret logging audit.
- Dependency/license/security audit.
- App icon, screenshots, demo video.
- README and privacy policy.
- Supported-version/known-limitations docs.
- TestFlight/internal Android track.
- Crash-free beta.
- Release checklist and version tag.

### Files likely to change

- All feature files as bugs found.
- `README.md`
- `PRIVACY.md`
- `CHANGELOG.md`
- `app.config.ts`
- Store metadata/assets.
- `docs/TEST_PLAN.md`
- `docs/RELEASE_PLAN.md`
- `docs/API_MAP.md`
- `docs/SECURITY_PLAN.md`

### Done criteria

- All release-blocking tests pass.
- No known secret leak.
- WebSocket stable on supported devices/panels.
- Dangerous actions tested only on disposable servers.
- Store assets complete.
- Known limitations published.
- Privacy text matches implementation.

### Testing checklist

- Full manual matrix.
- Owner/subuser permission matrix.
- Fresh install/update/logout/wipe.
- Real-device iOS/Android.
- Poor network and background.
- Console stress.
- File/backup destructive tests on disposable server.
- App-store review build.

## Recommended first development move

Start Phase 0 with WebSocket Origin and signed-transfer spikes before polishing fake UI. Console is core product value and highest compatibility risk. One week spent proving native transport can save major redesign later.

## Rough effort shape

Not calendar commitment; depends on one developer and test infrastructure.

| Phase | Relative size |
|---|---|
| 0 | Medium, high uncertainty |
| 1 | Medium |
| 2 | Medium, security-heavy |
| 3 | Small–medium |
| 4 | Small |
| 5 | Small |
| 6 | Large, high uncertainty |
| 7 | Large |
| 8 | Medium |
| 9 | Medium |
| 10 | Large, broad verification |
