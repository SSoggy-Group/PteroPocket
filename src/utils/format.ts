const units = ['B', 'KB', 'MB', 'GB', 'TB'] as const;

export function formatBytes(value: number): string {
  if (!Number.isFinite(value) || value <= 0) return '0 B';
  const unitIndex = Math.min(
    Math.floor(Math.log(value) / Math.log(1024)),
    units.length - 1,
  );
  const scaled = value / 1024 ** unitIndex;
  const decimals = scaled >= 100 || unitIndex === 0 ? 0 : 1;
  return `${scaled.toFixed(decimals)} ${units[unitIndex]}`;
}

export function formatMiBAsBytes(value: number): string {
  return value === 0 ? 'Unlimited' : formatBytes(value * 1024 * 1024);
}

// TODO: Complete implementation of src/utils/format.ts