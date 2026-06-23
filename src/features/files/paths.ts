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
  validateFileName(name);
  const normalized = normalizeDirectoryPath(directory);
  return normalized === '/' ? `/${name}` : `${normalized}/${name}`;
}

export function parentDirectory(directory: string): string {
  const normalized = normalizeDirectoryPath(directory);
  if (normalized === '/') return '/';
  const segments = normalized.slice(1).split('/');
  segments.pop();
  return segments.length === 0 ? '/' : `/${segments.join('/')}`;
}

export function splitServerPath(path: string): {
  directory: string;
  name: string;
} {
  const normalized = normalizeDirectoryPath(path);
  if (normalized === '/') return { directory: '/', name: '' };
  const segments = normalized.slice(1).split('/');
  const name = segments.pop() ?? '';
  return {
    directory: segments.length ? `/${segments.join('/')}` : '/',
    name,
  };
}

export function validateFileName(name: string): void {
  if (
    !name ||
    name === '.' ||
    name === '..' ||
    name.includes('/') ||
    name.includes('\\') ||
    name.includes('\0')
  ) {
    throw new Error('Name must be one path segment.');
  }
}
