# PteroPocket Project Instructions

## Product boundary

- Build mobile client for Pterodactyl Panel Client API under `/api/client`.
- Never call Application API in v1.
- Never create direct Wings credentials or call private Wings REST endpoints.
- Panel-issued WebSocket tokens and signed file/backup transfer URLs are allowed. Obtain them only through Client API.
- No PteroPocket backend. Credentials and user data stay on device.

## Stack

- Use TypeScript.
- Use Expo and React Native.
- Use pnpm.
- Prefer Expo-supported packages.
- Keep app runnable in development build and production build. Do not assume Expo Go supports every security or networking feature.

## Code quality

- Keep code readable and explicit.
- Prefer small, focused components.
- Prefer simple state management.
- Keep remote server state separate from local UI state.
- Keep API logic, response normalization, and permission checks separate from UI.
- Avoid unnecessary abstractions and dependencies.
- Do not add dependencies without clear product value.
- Avoid `any`; validate untrusted API and WebSocket data at boundaries.
- Use full Pterodactyl server UUID for API calls after server discovery.

## Security

- Never hardcode API keys.
- Never log API keys, bearer headers, WebSocket JWTs, signed URLs, file contents, commands, or startup secrets.
- Store Client API keys only in secure device storage.
- Store non-secret preferences separately from credentials.
- Redact secrets from errors, diagnostics, analytics, screenshots, and clipboard previews.
- Do not add an app-operated proxy or backend.
- Do not bypass TLS validation.
- Require explicit confirmation for destructive actions.
- Treat `kill`, file overwrite, file delete, backup delete, backup restore with truncation, and reinstall as dangerous.

## API work

- Use Bearer authentication with Client API keys.
- Send `Accept: application/json`.
- Normalize Pterodactyl Fractal responses before UI use.
- Handle `401`, `403`, `404`, `409`, `422`, `429`, `502`, `504`, offline, timeout, and malformed-response cases.
- Respect `meta.pagination`.
- Respect `meta.user_permissions` and `meta.is_server_owner`.
- Never show enabled controls for missing permissions.
- WebSocket message shape is `{ event, args }`; parse defensively.
- Refresh WebSocket JWTs through `GET /api/client/servers/{server}/websocket`.
- Keep console and stats buffers bounded.
- Always update `docs/API_MAP.md` when API behavior, payloads, permissions, or WebSocket handling changes.

## UX

- Always add loading, empty, offline, permission-denied, retry, and destructive-confirmation states.
- Always think about one-handed mobile use, safe-area insets, keyboard behavior, large text, screen readers, and poor networks.
- Keep primary actions reachable. Keep destructive actions separated and clearly labeled.
- Do not rely on color alone for status.
- Preserve unsaved file edits across transient navigation or connection errors, but never write them without user action.
- Disable or explain unavailable actions based on server state and permissions.

## Testing

- Add unit tests for normalizers, permission helpers, URL validation, redaction, and WebSocket reducers.
- Add integration tests around API error mapping and dangerous-action confirmation.
- Test WebSocket Origin behavior on real iOS and Android devices before console work is considered complete.
- Test against owner and subuser accounts with restricted permissions.
- Never run dangerous tests against production servers.

## Documentation

- Keep planning docs current as decisions change.
- Mark uncertain behavior `verify in docs` or `verify on target panel`.
- Do not claim undocumented features.
- Record Pterodactyl version used for API verification.

