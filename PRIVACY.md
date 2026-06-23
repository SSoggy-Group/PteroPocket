# PteroPocket Privacy

PteroPocket is designed as local-only client.

- Panel URL, panel name, and Client API key stay on device.
- Client API key uses operating-system secure storage.
- PteroPocket has no hosted backend, analytics, advertising, or tracking.
- API requests go directly from device to configured Pterodactyl Panel.
- Console WebSocket and signed file/backup transfers connect to hosts provided
  by configured Panel.
- WebSocket tokens and signed URLs are not persisted.
- Console output, commands, file drafts, and startup values are not uploaded to
  PteroPocket service because no such service exists.
- Clearing credentials removes saved key and local query cache.

Panel provider may record normal API activity, IP addresses, commands, file
actions, and account actions according to its own policy.
