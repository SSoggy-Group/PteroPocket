# PteroPocket Release Plan

## Release positioning

PteroPocket is an independent, unofficial mobile client for Pterodactyl Panel. Release messaging should emphasize:

- Mobile server operations.
- Client API only.
- Credentials stay on device.
- No PteroPocket backend.
- Practical scope and known compatibility limits.

Do not imply official endorsement.

## GitHub README plan

README sections:

1. Product hero
   - App name.
   - One-sentence value.
   - iOS/Android status badges only when real.
   - Main screenshot.
2. What it does
   - Servers, stats, power, console, files, backups, startup, activity.
3. Security model
   - Client keys only.
   - Secure device storage.
   - No own backend.
4. Requirements
   - Supported Panel/Wings versions.
   - HTTPS.
   - Client API key.
   - WebSocket reachability.
5. Screenshots
6. Development
   - pnpm.
   - Expo development build.
   - Commands.
7. Architecture
   - API/UI separation.
   - Local-only credential model.
8. Testing
   - Test panel warning.
9. Known limitations
10. Roadmap
11. Contributing
12. License
13. Trademark/unofficial notice

README must not contain:

- Real panel host.
- Real key.
- Real server UUID.
- Player/user data.
- Unverified compatibility claims.

## Screenshots needed

Store/README set:

1. Server list
   - Mixed running/offline states.
   - Redacted/example host data.
2. Server overview
   - Big resource stats.
   - Status and power actions.
3. Live console
   - Safe synthetic logs.
   - Command composer.
4. File manager
   - Breadcrumbs and file actions.
5. Backups
   - Completed/in-progress/locked states.
6. Startup variables
   - Non-secret sample values.
7. Activity
   - Synthetic actor/event data.
8. Security/setup
   - Add Panel and “key stays on device”.

Capture:

- Current required iPhone sizes.
- Current required Android phone size.
- Optional tablet after layout quality supports it.
- Dark mode.
- No debug banners, fake loading, real IPs, tokens, filenames, emails, or server addresses.

Screenshot copy:

- “See every server at a glance”
- “Live stats and safe power controls”
- “Console access built for touch”
- “Manage files without desktop”
- “Create and protect backups”
- “Your API key stays on your device”

## Demo video idea

Length: 45–60 seconds.

Flow:

1. Open app to server list.
2. Tap running server.
3. Show CPU/memory update.
4. Open console; synthetic command/output.
5. Open small config file; edit one harmless value.
6. Create named backup.
7. Show activity entry.
8. End on security line and logo.

Rules:

- Use dedicated demo panel.
- Blur/redact host/address even if disposable.
- No API key entry on screen recording.
- Avoid showing kill/delete.
- Use captions; video works muted.
- Keep transitions direct, no cinematic over-editing.

## App icon direction

Concept:

- Compact pterodactyl wing/talon or egg/nest shape.
- Pocket/container silhouette.
- Dark navy base.
- Blue accent.
- Simple geometry readable at small size.

Avoid:

- Reusing official Pterodactyl logo.
- Detailed dinosaur illustration.
- Terminal prompt text.
- Tiny server-rack lines.
- Gradients with low small-size contrast.

Deliverables:

- Master vector.
- iOS 1024×1024.
- Android adaptive foreground/background.
- Monochrome Android variant if supported.
- Favicon/social mark.
- Light/dark marketing variants.

Trademark and visual similarity review required.

## Version naming

Use semantic versioning:

- `0.1.0` internal foundation.
- `0.2.0` connected server list.
- `0.3.0` overview/power.
- `0.4.0` console.
- `0.5.0` files.
- `0.6.0` backups/startup/activity.
- `0.9.0` public beta.
- `1.0.0` first stable store release.

Build numbers:

- iOS increment every upload.
- Android `versionCode` increment every upload.
- Keep app version and Git tag aligned.

Pre-release:

- `1.0.0-beta.1` for GitHub/TestFlight notes if tooling supports.

## First release checklist

### Product

- [ ] MVP scope complete.
- [ ] Backup restore/reinstall absent.
- [ ] Empty/loading/error states complete.
- [ ] Onboarding explains Client key.
- [ ] Unofficial-client notice visible.

### API/compatibility

- [ ] API map re-verified against release baseline.
- [ ] Supported Panel/Wings versions published.
- [ ] WebSocket Origin works on real iOS/Android.
- [ ] Different panel/Wings hosts tested.
- [ ] Rate limit behavior tested.
- [ ] Permission matrix tested.

### Security/privacy

- [ ] Client key secure storage.
- [ ] No own backend.
- [ ] No secret logs.
- [ ] HTTPS enforced.
- [ ] Redirect policy tested.
- [ ] Logout/wipe tested.
- [ ] Privacy policy matches actual behavior.
- [ ] Export compliance answer reviewed for SecureStore.
- [ ] Dependency/security audit.

### Quality

- [ ] Typecheck.
- [ ] Lint.
- [ ] Unit/component tests.
- [ ] Full manual test plan.
- [ ] Console stress.
- [ ] File/backup tests.
- [ ] Accessibility review.
- [ ] Low/mid-range device performance.
- [ ] Offline/background tests.
- [ ] No blocker crashes during beta window.

### Store

- [ ] App name/trademark review.
- [ ] Icon.
- [ ] Screenshots.
- [ ] Description.
- [ ] Keywords/category.
- [ ] Support URL.
- [ ] Privacy URL.
- [ ] Age rating/content answers.
- [ ] Data safety/privacy nutrition labels.
- [ ] Review notes include test account/panel only if safely required.
- [ ] Test credentials revoked after review if shared.

### Repository

- [ ] README.
- [ ] LICENSE.
- [ ] CONTRIBUTING.
- [ ] SECURITY reporting policy.
- [ ] CHANGELOG.
- [ ] Tagged release.
- [ ] Reproducible setup commands.
- [ ] No `.env`, keys, signed URLs, screenshots with secrets.

## Known limitations section

Draft:

> PteroPocket 1.0 focuses on day-to-day server operations. It does not manage Pterodactyl nodes, users, eggs, schedules, databases, allocations, subusers, or billing. Backup restore and server reinstall are intentionally excluded from first release.
>
> Live console requires device to reach Wings WebSocket URL returned by panel. Some hosting providers or reverse-proxy setups may block this even when normal Panel API works.
>
> File editor is intended for small text files, not large files or full development workflows. Panel-specific size limits still apply.
>
> PteroPocket supports Client API keys only. Application API keys are not accepted.
>
> Self-signed or invalid TLS certificates are not bypassed.
>
> Compatibility is tested against published versions listed in README. Custom forks/themes may behave differently.

## Privacy disclosure plan

Plain-language points:

- User supplies panel URL and Client API key.
- Key stored in platform secure storage.
- Key sent only to configured panel.
- WebSocket/signed transfers may connect to node/storage host returned by panel.
- No PteroPocket account/backend.
- No sale of data.
- No analytics in v1 unless implementation changes.
- Temporary downloads may exist in app cache until cleanup/export.
- User can logout/wipe.

Store privacy answers must be based on final binary and dependencies, not this plan.

## Beta plan

### Internal alpha

- Developer-owned test panel.
- 5–10 devices.
- Focus: crashes, secure storage, WebSocket, destructive safety.

### Closed beta

- 20–50 technically experienced testers.
- Mix self-hosters and provider-hosted panels.
- Collect:
  - Panel/Wings versions.
  - Reverse proxy/provider.
  - iOS/Android device.
  - Feature failure category.
- Never request API key, signed URL, console, or file content.

### Beta exit

- No critical secret leak.
- No data-loss bug from file/backups.
- Console works across supported matrix.
- Crash-free threshold chosen from actual instrumentation, if privacy-safe instrumentation exists.
- Known limitations documented.

## Support plan

Issue template asks:

- App version.
- OS/device.
- Panel/Wings version.
- Provider/self-hosted.
- Feature.
- Safe error code/status.
- Whether panel and Wings use different hosts.
- Redacted reproduction steps.

Template warns:

- Never paste Client API key.
- Never paste WebSocket/signed URL.
- Never paste private console/file content.
- Redact host/IP if desired.

Security reports go through private channel documented in `SECURITY.md`, not public issue.

## Portfolio write-up plan

Structure:

1. Problem
   - Desktop-oriented server operations on phone.
2. Constraints
   - Client API only.
   - No backend.
   - Permission model.
   - Mobile network lifecycle.
3. Research
   - Current Pterodactyl routes and WebSocket protocol.
4. Product decisions
   - Focused MVP.
   - Excluded restore/reinstall.
5. UX
   - Status hierarchy, terminal, file safety, confirmations.
6. Architecture
   - API normalizers, query cache, connection service, bounded console.
7. Security
   - Secure storage, redirects, redaction, local-only plan.
8. Hard technical problem
   - WebSocket Origin and token refresh on native devices.
9. Testing
   - Disposable panel, permission matrix, console stress.
10. Results
   - Measured setup time, responsiveness, beta findings.
11. Lessons
   - What changed after real-world panel/provider testing.

Include:

- Redacted architecture diagram.
- Before/after task flows.
- Screenshots with synthetic data.
- Performance numbers only when measured.
- No fabricated user counts, crash rates, or compatibility claims.

## Release notes draft

### PteroPocket 1.0

First stable release:

- Connect one Pterodactyl panel with Client API key.
- View accessible servers and resource usage.
- Start, stop, restart, and force-kill with safety confirmations.
- Follow live console and send commands.
- Browse, upload, download, compress, extract, and edit small files.
- Create, download, lock, unlock, and delete backups.
- View and edit startup variables.
- Review server activity.
- Secure local credential storage with no PteroPocket backend.

See Known Limitations before installing.

