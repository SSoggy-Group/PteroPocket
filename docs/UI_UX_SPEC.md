# PteroPocket UI/UX Specification

## Experience principles

1. **Operational clarity first.** Status, limits, pending actions, and errors must be obvious.
2. **Safe by default.** Destructive controls stay separated, labeled, and confirmed.
3. **Dense, not cramped.** Developer-tool information density with mobile-sized touch targets.
4. **Permission-aware.** Hide irrelevant navigation or show read-only state with explanation.
5. **Network-honest.** Distinguish cached, loading, reconnecting, offline, permission denied, and panel/node failure.
6. **Calm motion.** Animation communicates state change; no playful bounce or excessive glow.
7. **Accessible status.** Color plus icon plus text. Never color alone.

## Overall visual style

Clean modern server dashboard:

- Dark-first.
- Rounded cards.
- Thin borders and restrained shadows.
- Large resource numbers.
- Compact metadata.
- Terminal-style console.
- Monospace only where technical content benefits.
- Practical iconography.
- No fake 3D hardware, gamer neon overload, glass everywhere, or decorative charts without meaning.

Visual reference feeling: polished developer tool, modern observability app, native mobile ergonomics.

## Dark mode direction

Dark mode is default and release priority. Light mode can follow after MVP if time allows.

- Base background: near-black blue-gray, not pure black across whole app.
- Raised surfaces: subtly lighter than background.
- Console: deeper black than app surface.
- Borders: visible at low contrast.
- Text: warm-neutral white for body, muted cool gray for metadata.
- Status colors: saturated enough for recognition, softened enough for long viewing.
- OLED-black option: post-MVP.

Avoid:

- Low-contrast gray-on-gray text.
- Pure white large surfaces.
- Full-card red/green fills.
- Heavy blur reducing text clarity.

## Color system

Proposed semantic tokens:

| Token | Hex | Use |
|---|---:|---|
| `bg.canvas` | `#0B0F14` | App background |
| `bg.surface` | `#121821` | Cards, sheets |
| `bg.surfaceRaised` | `#18212C` | Inputs, selected rows |
| `bg.console` | `#070A0E` | Console |
| `border.default` | `#253140` | Card/input border |
| `border.strong` | `#35465A` | Focus, selected state |
| `text.primary` | `#F3F6FA` | Main text |
| `text.secondary` | `#A8B3C2` | Metadata |
| `text.muted` | `#718096` | Disabled/supporting text |
| `accent.primary` | `#4F8CFF` | Primary action, links |
| `accent.pressed` | `#3976E6` | Pressed state |
| `status.running` | `#35C67A` | Running |
| `status.starting` | `#F4B740` | Starting |
| `status.stopping` | `#F08A4B` | Stopping |
| `status.offline` | `#718096` | Offline |
| `status.error` | `#F15B64` | Error/danger |
| `status.info` | `#4BB4E6` | Informational |
| `chart.cpu` | `#7C8CFF` | CPU |
| `chart.memory` | `#36C5A3` | Memory |
| `chart.disk` | `#E0A84F` | Disk |
| `chart.network` | `#54A8FF` | Network |

Rules:

- Status badge includes dot/icon and label.
- Danger button uses red border/fill only inside explicit danger context.
- Disabled controls reduce contrast but remain readable.
- Validate WCAG contrast for text and controls.

## Typography

Direction:

- Platform-native sans serif for most UI.
- `Inter` optional only if visual identity needs it; avoid font dependency during fake UI phase.
- Monospace: platform mono or a bundled developer font only for console, paths, checksums, commands, environment keys.

Scale:

| Role | Size | Weight |
|---|---:|---:|
| Screen title | 28 | 700 |
| Section title | 18 | 600 |
| Resource value | 28–34 | 700 |
| Card title | 16 | 600 |
| Body | 15–16 | 400 |
| Label | 13 | 600 |
| Metadata | 12–13 | 400 |
| Console | 12–14 user-configurable | 400 |

Requirements:

- Support dynamic type without clipping critical controls.
- Use tabular numbers for resource values and timestamps where available.
- Truncate server names only after two lines.
- Paths use middle or head truncation only when full value remains available through tap/copy.

## Icon style

- One consistent outline icon family.
- Filled icons reserved for selected tab or critical state.
- 20–24 px common size.
- Icons accompany labels for uncommon actions.
- Power symbols use familiar semantics:
  - Play: start
  - Square: stop
  - Rotate: restart
  - Alert/octagon: kill
- File type icons remain simple and semantic.
- Avoid icon-only destructive actions unless row context is unmistakable and accessibility label exists.

## Spacing and cards

Base spacing unit: 4 px.

- Screen horizontal padding: 16 px.
- Section gap: 24 px.
- Card padding: 16 px.
- Row vertical padding: 12–14 px.
- Card radius: 14–16 px.
- Input radius: 12 px.
- Button minimum height: 48 px.
- Touch target: minimum 44 × 44 px, prefer 48 × 48 px.
- Card border: 1 px.
- Shadow: minimal, mostly elevation through color/border.

Cards:

- One clear purpose per card.
- Resource cards may form two-column grid on phone, four-column on tablet.
- Do not nest cards more than one level.
- Use dividers inside lists, not separate card per tiny metadata field.

## Navigation structure

### Root

If no panel:

- Welcome
- Add Panel

If connected:

- Bottom tabs:
  - Servers
  - Activity shortcut only if useful across selected server; otherwise omit from root MVP.
  - Settings

Recommended MVP bottom tabs:

1. Servers
2. Settings

### Server detail

Native stack opened from Servers:

- Overview
- Console
- Files
- Backups
- Startup
- Activity

Use horizontally scrollable segmented navigation below server header, or an overflow “Manage” sheet. Recommended:

- Top-level server header.
- Compact scrollable tab strip with text labels.
- Preserve selected tab per server during session.
- Hide tabs when required permission is absent, except Overview.

Avoid six-item bottom navigation inside server.

## Full screen list

### Onboarding and panel

- Welcome
- Add Panel
- Test Connection
- Connection Error Help

### Server

- Server List
- Server Overview
- Power Confirmation
- Console
- Files
- File Preview
- File Editor
- Upload Queue
- Backups
- Create Backup
- Startup
- Activity

### Settings and support

- Settings
- Panel Settings
- Security & App Lock
- Console Preferences
- Clear Data Confirmation
- About
- Privacy
- Diagnostics

### Post-MVP

- Panel Switcher
- Add Another Panel
- Backup Restore
- Notification Settings
- Widget Settings
- Saved Commands

## Shared server header

Shown across server screens:

- Back button.
- Server name.
- Status badge.
- One-line node/allocation metadata.
- Overflow menu for low-frequency actions.
- Reconnecting/offline banner below header when relevant.

Header remains compact. Do not repeat full overview metrics on every tab.

## Per-screen layouts

### Welcome

Layout:

- Small app mark.
- “Manage your Pterodactyl servers from your phone.”
- Three short value points.
- Primary button: Add Panel.
- Privacy note: key stays on device.
- Link: What is a Client API key?

No carousel.

### Add Panel

Fields:

- Panel name, optional; default from hostname after validation.
- Panel URL.
- Client API key, secure entry with reveal-on-hold or explicit reveal.

Supporting UI:

- URL example.
- Client key prefix hint: expected account/client key, commonly `ptlc_`; do not reject solely by prefix because forks may differ.
- HTTPS requirement.
- Inline validation before network request.
- Primary: Test & Save.
- Spinner and step label during validation.

Never paste key into logs. Clear key field after successful secure storage.

### Connection test

Progress list:

1. Validate URL.
2. Reach panel.
3. Authenticate Client API key.
4. Load first server page.

Results:

- Success: panel name/host, accessible server count from first response metadata if available.
- Failure category with actionable message.
- Never echo full key or signed URL.

### Server list

Top:

- Title “Servers”.
- Search.
- Pull-to-refresh.
- Optional filter chips: All, Running, Offline, Attention.

Server row/card:

- Name and two-line description.
- Status badge.
- Primary allocation.
- CPU and memory compact values when available.
- Tiny stale/retry label if resource request failed.
- Chevron.

Behavior:

- Paginate as user nears end.
- Do not open WebSocket per row.
- Resource previews use REST and conservative concurrency.
- Search should debounce.

### Server overview

Top card:

- Status.
- Primary address.
- Node.
- Uptime.
- Last refreshed time.

Resource grid:

- CPU percentage and limit.
- Memory used / limit.
- Disk used / limit.
- Network receive/transmit.
- Large number, small unit, thin progress bar.
- Do not use pie charts.

Power card:

- Start, Stop, Restart.
- Kill inside separate danger row or overflow.
- Disabled reason when permission/state blocks action.
- Pending action state prevents duplicate requests.

Operational state banner:

- Installing.
- Install failed.
- Reinstall failed.
- Suspended.
- Restoring backup.
- Transferring.
- Node maintenance.

Quick links:

- Console.
- Files.
- Backups.
- Activity.

### Console

Layout:

- Full-height dark terminal.
- Compact top toolbar:
  - Connection indicator
  - Pause/resume auto-scroll
  - Clear local view
  - Font size
  - Overflow: reconnect, copy visible
- Console output.
- Floating “Jump to latest” button when user scrolls up.
- Bottom command composer above keyboard.

Command composer:

- Single-line by default, expandable to three lines.
- Send button.
- Up/down history controls optional; swipe or button, not hardware-keyboard-only.
- Disable with explanation when offline or missing `control.console`.
- Keep unsent command through transient reconnect.
- Do not persist command history by default because commands may contain secrets.

Console line:

- Monospace.
- Preserve ANSI colors only after safe parser chosen; strip unsupported control sequences.
- Optional timestamp generated locally and clearly labeled as arrival time, not server timestamp.
- Long-press: Copy line.
- Selection support where platform permits.

### File browser

Top:

- Breadcrumb path with horizontal scroll.
- Search current loaded directory locally.
- Overflow: New folder, Upload, Select.

Rows:

- Icon.
- Name.
- Size for files; item type for folders.
- Modified time.
- Archive badge when recognized.
- Permission-sensitive overflow menu.

Ordering:

- Folders first.
- Then files.
- Case-insensitive name sort by default.

Selection mode:

- Checkboxes.
- Bottom action bar: Download when valid, Compress, Delete, More.
- Disable invalid mixed-selection actions with reason.

Directory swipe:

- Swipe right/back navigates parent only if gesture does not conflict with system back.
- No swipe-to-delete.

### File preview

- File name and path.
- Size and modified time.
- Read-only content viewer.
- Edit button only for editable small text file and permission.
- Download and copy.
- Binary/too-large state explains why preview unavailable.

### File editor

- Monospace text area.
- File path.
- Unsaved indicator.
- Save.
- Cancel/back interception when dirty.
- Optional find-in-file post-MVP.

Safety:

- Capture original `modified_at` from directory listing.
- Before save, re-list or otherwise compare latest metadata when practical.
- If remote file changed, block silent overwrite and offer:
  - Reload remote, losing local draft after confirmation.
  - Save anyway after explicit overwrite confirmation.
  - Copy local draft to clipboard/share sheet.
- Warn every save that file content will be overwritten. After user demonstrates intent, normal save confirmation can be reduced to dirty-state confirmation; first save remains explicit.

Editor limit:

- Respect panel response errors and configured max edit size.
- App-side default soft limit: 1 MiB for comfortable mobile editing.
- Hard attempt ceiling must not exceed panel-supported limit; v1.13.0 default panel max is 4 MiB but installation may differ.

### Upload queue

- Files with name, size, progress, state.
- Cancel active upload.
- Retry failed upload by requesting fresh signed URL.
- Never persist signed URL.
- Warn before overwriting known same-name file.
- If upload API semantics overwrite without prompt, app performs directory check first.

### Backups

Header:

- Backup count / feature limit.
- Create button if permission and capacity.

Backup row/card:

- Name.
- Status: creating, completed, failed.
- Size.
- Created and completed time.
- Lock indicator.
- Checksum in details.
- Actions: Download, Lock/Unlock, Delete.

Creating backup:

- Form sheet.
- Optional name.
- Ignored paths multiline.
- Lock toggle only when user also has delete permission; explain if panel ignores lock otherwise.
- Submit once.

Delete:

- Strong confirmation.
- Locked backup must be unlocked first.

### Startup

Top:

- Rendered startup command in scrollable code block.
- Raw command only if useful and returned; no assumption it is safe to edit.

Variable card:

- Display name.
- Environment key in monospace.
- Description.
- Current value.
- Default value.
- Rules.
- Editable/read-only badge.

Edit flow:

- Inline or bottom sheet.
- Preserve exact string.
- Server-side validation error shown under field.
- Confirm before save because restart may be required; phrase “Change takes effect according to server configuration” rather than claiming automatic restart requirement.

Potential secret values:

- API does not mark variables as secret. Treat values as sensitive in logs/diagnostics.

### Activity

Top:

- Event filter.
- Sort newest first.
- Refresh.

Row:

- Event icon.
- Human description.
- Actor name/avatar initials when included.
- Timestamp.
- “API” badge if `is_api`.
- Expandable metadata.

Privacy:

- Show IP only when API returns it.
- Do not infer or reconstruct hidden IP.

### Settings

Sections:

1. Panel
   - Display name
   - URL
   - Replace API key
   - Test connection
   - Logout
2. Security
   - App lock / biometric gate
   - Lock timeout
   - Clear clipboard reminder
3. Console
   - Font size
   - Local line limit: 500 / 1,000 / 2,000
   - ANSI colors toggle
4. Data
   - Clear cached server data
   - Wipe all local data
5. About
   - Version
   - Privacy
   - Licenses
   - Unofficial client notice

Destructive settings remain at bottom.

## Empty states

Every empty state has:

- Simple icon.
- Direct title.
- One sentence.
- Action only if user can resolve state.

Examples:

- No servers: “No accessible servers. Check API key account or panel permissions.”
- Empty folder: “This folder is empty.” Actions: Upload, New folder when permitted.
- No backups: “No backups yet.” Create action when permitted.
- No activity: “No activity matches this filter.”
- Console offline: “Server is offline. Live output starts when server runs.”
- No permission: “Your account cannot view backups on this server.”

## Loading states

- Initial screen: skeleton matching final layout.
- Pull-to-refresh: native refresh indicator.
- Button mutation: spinner inside button, label changes to verb in progress.
- Pagination: compact footer spinner.
- Console: connection status, not full-screen spinner after existing lines load.
- File content: skeleton lines.
- Never clear useful stale data solely because refresh started.
- Show stale badge if data remains from previous fetch.

## Error states

Categories:

- Invalid URL.
- TLS/certificate failure.
- DNS/unreachable.
- Timeout.
- Authentication failed (`401`).
- Client key rejected as Application key (`403` detail).
- Permission denied (`403`).
- Resource missing (`404`).
- Server state conflict (`409` or equivalent).
- Validation (`422`).
- Rate limited (`429`).
- Panel reached but Wings/node unavailable (`502`/`504`).
- Malformed or unsupported response.
- WebSocket Origin/auth/reconnect failure.

Pattern:

- Human title.
- Exact safe detail when useful.
- Retry.
- Secondary diagnostic info: panel host, endpoint label, status code, request ID if returned.
- No secrets or full signed URLs.

## Confirmation dialogs

### Standard confirmation

Use for:

- Stop.
- Restart.
- Startup variable change.
- Save edited file.
- Unlock backup.

Content:

- Action.
- Server/file/backup name.
- Consequence.
- Clear cancel and action labels.

### Strong confirmation

Use for:

- Kill.
- Delete file/folder.
- Multi-file delete.
- Delete backup.
- Overwrite conflicting file.
- Restore backup with truncation.
- Reinstall.
- Wipe app data.

Requirements:

- Danger icon.
- Explicit consequence.
- Destructive button visually distinct.
- Typed server name or item name for highest-impact actions.
- No default focus on destructive button.
- Haptic warning only if enabled and restrained.

## Toast messages

Toasts confirm completed low-risk actions:

- “Start signal sent.”
- “Server stopped.”
- “Folder created.”
- “File saved.”
- “Upload complete.”
- “Backup creation started.”
- “Backup locked.”
- “Variable updated.”
- “Copied.”

Rules:

- Do not use toast as only error surface for important failure.
- Mutation success toast lasts 2–4 seconds.
- Include Undo only when real undo exists.
- Avoid “Success!” without object/action.

## Mobile gestures

- Pull to refresh lists.
- Long-press console line to copy.
- Long-press file row enters selection.
- Swipe down to dismiss non-destructive sheets.
- System back works consistently.
- Dirty editor intercepts back.
- No swipe-to-delete.
- No hidden gesture as only access path.
- Haptics:
  - Light on selection.
  - Medium on confirmed power action.
  - Warning on dangerous confirmation.
  - Respect reduced motion/haptic settings.

## Animation

- 150–250 ms transitions.
- Resource number interpolation only when it improves continuity.
- Status badge crossfade.
- Card press scale maximum ~0.98.
- Console lines appear without entrance animation.
- Respect reduced-motion preference.
- No looping decorative animation.

## Accessibility

- Status labels announced with state text.
- Buttons include server/item context in accessibility label.
- Console controls reachable without relying on text selection.
- Dynamic type supported.
- Screen reader focus moves to error summary after failed submit.
- Charts have textual values.
- Color contrast tested.
- Reduced motion honored.
- Kill/delete confirmations use plain language.

## Responsive layouts

Phone portrait is primary.

- Phone landscape: console and editor gain space; keep command input visible.
- Tablet: server list/detail split view post-MVP or late polish.
- Resource cards expand from 2 to 4 columns.
- Maximum content width prevents stretched cards.

