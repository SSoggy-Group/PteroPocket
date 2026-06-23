# PteroPocket Product Plan

## What the app is

PteroPocket is an unofficial React Native / Expo mobile client for managing game servers exposed through Pterodactyl Panel Client API. User connects existing panel with panel base URL and personal Client API key. App provides fast operational access without reproducing full desktop panel.

PteroPocket talks to `/api/client` with Bearer authentication. It does not use Application API keys, create daemon credentials, or call private Wings REST APIs. Live console connects only through panel-issued WebSocket URL and short-lived token. File and backup downloads/uploads use panel-issued signed URLs where required.

## Target user

Primary:

- Self-hosters running one or more game servers.
- Small community administrators who need quick phone access.
- Server owners who restart servers, inspect load, run commands, edit small config files, and manage backups away from desktop.
- Pterodactyl subusers with partial permissions.

Secondary:

- Hosting customers whose provider exposes standard Pterodactyl Client API.
- Developers maintaining bot or application workloads inside Pterodactyl.

Not target:

- Pterodactyl panel administrators managing nodes, users, eggs, locations, allocations across whole installation, or billing.
- Users needing full SFTP replacement or large-file IDE.

## Main problem it solves

Pterodactyl web panel works on mobile but common operational tasks remain slower than native mobile flow. Users need quick answers and safe actions:

- Is server online?
- Is CPU or memory near limit?
- What caused recent failure?
- Can server restart now?
- Can user inspect console and send one command?
- Can user fix small config file?
- Is recent backup complete?

PteroPocket compresses these tasks into readable, touch-first screens with secure local credentials and permission-aware controls.

## What makes it useful

- Fast server status across all accessible servers.
- Large, readable resource metrics.
- Safe power controls with strong confirmation around `kill`.
- Live terminal-style console with bounded memory use.
- Small-file workflow without pretending to be full editor.
- Backup visibility and management.
- Startup variable editing with server-side validation.
- Activity trail useful for troubleshooting and accountability.
- Owner and subuser permission support.
- No PteroPocket cloud account or credential relay.

## Full MVP scope

MVP should include complete read/control loop, not every Pterodactyl feature.

### Connection

- Add one panel.
- Validate and normalize HTTPS panel URL.
- Accept Client API key.
- Test connection with `GET /api/client`.
- Store key in secure device storage only after successful validation.
- Logout removes credential, cached panel data, console buffers, file drafts, signed URLs, and query cache.

### Servers

- Paginated server list with search.
- Server name, description, node, status, primary allocation, and compact resource preview.
- Server details and permissions.
- Clear unsupported-state banners: suspended, installing, install failed, restoring backup, transferring, node maintenance.

### Overview and control

- Current state.
- CPU, memory, disk, network, uptime, configured limits.
- Pull-to-refresh.
- Start, stop, restart, kill.
- Confirmation before stop/restart when disruption matters; stronger confirmation before kill.
- Permission-aware actions.

### Console

- Panel-issued WebSocket token flow.
- Console output, status events, and stats events.
- Initial log request.
- Command input over WebSocket.
- Reconnect and token refresh.
- Bounded history and bounded line size.
- Copy line, pause auto-scroll, jump to bottom, clear local view.

### Files

- Directory browsing.
- Read small text files.
- Edit and save small text files.
- Create folder.
- Rename.
- Delete.
- Upload.
- Download.
- Compress selected entries.
- Decompress archive.
- Strong overwrite and delete warnings.
- No background sync or conflict merge in v1.

### Backups

- Paginated list.
- Create backup with optional name, ignored paths, and lock.
- Download completed backup.
- Lock/unlock.
- Delete.
- Show in-progress, successful, failed, size, checksum, created/completed timestamps.
- Backup restore excluded from recommended MVP despite API support; destructive scope deserves separate post-MVP validation.

### Startup

- View startup command and user-viewable variables.
- Edit only variables marked editable.
- Show variable rules and server-side validation errors.

### Activity

- Paginated server activity list.
- Event, actor when included, timestamp, description, API indicator, visible IP, and metadata.
- Event filter and newest-first sort.

### Settings

- Panel display name and normalized URL.
- Credential replacement.
- Lock app on launch toggle if supported.
- Console history setting within safe bounds.
- Clear cached data.
- Logout and wipe.
- About, privacy, open-source licenses, unofficial-client notice.

## Full post-MVP scope

Priority 1:

- Multiple panels.
- Backup restore, including explicit truncate/non-truncate choices.
- Server rename and description editing.
- Better file operations: copy, chmod, remote pull.
- File search within current directory.
- Syntax highlighting for common small config formats.
- Saved command snippets stored locally.
- Read-only offline cache with freshness labels.

Priority 2:

- Local notifications for server state changes and backup completion, if achievable without sending credentials to own backend.
- Opt-in background refresh within iOS/Android limits.
- Home-screen widgets with safe cached status only.
- Tablet layouts.
- Accessibility audit and localization.
- Deep links into server overview.

Priority 3:

- Schedules, databases, allocations, and subusers.
- Server reinstall after strong safety design.
- Docker image selection.
- Biometric gate per panel or per dangerous action.
- Shareable redacted diagnostics package.

## What not to build in v1

- Application API support.
- Direct node/Wings credentials.
- PteroPocket account, backend, proxy, telemetry pipeline, or credential sync.
- Node, egg, location, user, or global admin management.
- Billing or hosting-provider storefront features.
- Full SFTP client.
- Large-file editor, hex editor, multi-file IDE, Git client, or conflict merge.
- Backup restore.
- Reinstall.
- Database password management.
- Schedules.
- Subuser administration.
- Push notifications requiring API keys on third-party infrastructure.
- Background console connection.
- Arbitrary certificate bypass.

## Product risks

### Panel compatibility

Pterodactyl installations vary by version, reverse proxy, theme, custom fork, node configuration, and provider policy. Mitigation:

- Define supported baseline: Pterodactyl Panel/Wings v1.13.0 at planning time.
- Use capability and permission checks.
- Keep error messages specific.
- Maintain compatibility test matrix.
- Mark fork behavior unsupported until tested.

### WebSocket Origin compatibility

Wings validates WebSocket `Origin` against panel URL or configured `allowed_origins`. React Native iOS/Android header behavior must be tested on pinned Expo/React Native version. This is release-blocking for console.

Mitigation:

- Run Phase 0 real-device spike.
- Prefer native transport capable of sending `Origin` equal to panel base URL if standard WebSocket cannot.
- Never recommend `allowed_origins: ["*"]` as default fix.
- Keep console feature behind compatibility check until proven.

### Provider restrictions

Provider may disable permissions, rate-limit aggressively, block API keys by IP, or prevent node URL reachability from internet.

Mitigation:

- Explain missing permissions.
- Show panel and node host separately in diagnostics without secrets.
- Respect `429` and retry headers.
- Detect panel reachable / WebSocket unreachable split.

### Destructive actions on small screens

Mis-taps can stop servers or destroy data.

Mitigation:

- Separate destructive actions.
- Require confirmations.
- Require typed server name for kill, backup restore with truncation, reinstall, and multi-file delete when risk is high.
- Never place kill beside start.
- Keep undo language honest; most operations have no undo.

### Scope growth

Pterodactyl exposes many features. Copying full panel would delay useful release.

Mitigation:

- Hold v1 to server operations.
- Keep admin features out.
- Require product reason and testing plan before each new API group.

### App-store positioning

Name and screenshots could imply official Pterodactyl affiliation.

Mitigation:

- Use “Unofficial client for Pterodactyl Panel” in subtitle and description.
- Do not reuse official logo without permission.
- Review trademark and store metadata before submission.

## Security risks

Detailed controls live in [SECURITY_PLAN.md](./SECURITY_PLAN.md).

Top risks:

- Client API key theft from insecure storage, logs, screenshots, clipboard, crash reports, or backups.
- API key sent to attacker-controlled URL after malformed panel input or redirect.
- Cleartext HTTP exposing bearer token.
- Signed WebSocket/file URLs leaked through logging.
- Destructive action triggered by mis-tap or stale UI state.
- Malicious or compromised panel returning hostile filenames, giant console lines, malformed JSON, unsafe URLs, or misleading TLS setup.
- Lost unlocked phone granting panel access.
- Cached file content or console output exposing secrets.

Core response:

- Secure device storage for key.
- HTTPS-only production behavior.
- Redirect restrictions for authenticated requests.
- No own backend.
- Aggressive redaction.
- Local cache minimization.
- Permission-aware UI.
- Bounded buffers.
- Confirmations.
- Full wipe path.

## App name ideas

Recommended:

1. PteroPocket
2. PocketPanel for Pterodactyl
3. Talon Console
4. Nest Console
5. Pocket Wings
6. Server Nest
7. Hatch Console
8. Roost Mobile

Recommendation: keep **PteroPocket**. Memorable, describes mobile purpose, matches project. Pair with “Unofficial Pterodactyl Client” to avoid affiliation confusion.

## App tagline ideas

- Your Pterodactyl servers, in your pocket.
- Server control without desktop.
- Check. Control. Keep servers running.
- Mobile console for Pterodactyl.
- Fast server ops from anywhere.
- Pterodactyl control, built for touch.
- Console, files, backups—pocket-sized.

Recommended tagline: **Your Pterodactyl servers, in your pocket.**

## App store description draft

### Short description

Unofficial mobile client for managing Pterodactyl servers securely from your phone.

### Full description

PteroPocket gives server owners and subusers a clean mobile dashboard for Pterodactyl Panel.

Connect your existing panel with its HTTPS URL and your personal Client API key. View server status and resource usage, control power state, follow live console output, send commands, browse and edit small files, manage backups, update startup variables, and review activity logs.

Highlights:

- Fast server list and status overview
- Live CPU, memory, disk, network, and uptime data
- Start, stop, restart, and protected kill action
- Live terminal-style console and command input
- Mobile file browser with small-file editing
- Backup creation, download, lock, unlock, and delete
- Startup variable editing with permission checks
- Server activity history
- Dark, practical interface built for one-handed use

Your Client API key stays on your device in secure storage. PteroPocket does not send credentials through a PteroPocket server.

PteroPocket is an independent, unofficial client and is not affiliated with or endorsed by Pterodactyl Software.

### Store keywords

Pterodactyl, game server, server manager, console, hosting, Minecraft server, self-hosting, developer tools

## Success measures

MVP success is qualitative first:

- New user connects compatible panel in under two minutes.
- User can identify server state within five seconds.
- Power action gives clear pending/result state.
- Console reconnects after brief network loss without duplicated listeners.
- Restricted subuser never sees unusable controls as enabled.
- File edit cannot silently overwrite changed remote content.
- Key never appears in logs or diagnostics.
- App remains responsive during console spam.

Later metrics must be local or privacy-preserving unless user explicitly opts in. No analytics dependency required for v1.
