export function normalizeDirectoryPath(input: string): string {
  const trimmed = input.trim();
  if (!trimmed) return '/';
  if (trimmed.includes('\0')) {
    throw new Error('Path contains unsupported null character.');
  }

  const segments: string[] = [];
  for (const segment of trimmed.replace(/^\/+/, '').split('/')) {
    if (!segment || segment === '.') continue;
    if (segment === '..') {
      segments.pop();
      continue;
    }
    segments.push(segment);
  }
  return segments.length === 0 ? '/' : `/${segments.join('/')}`;
}

export function joinServerPath(directory: string, name: string): string {
}
// TODO: Complete implementation of src/features/files/paths.ts