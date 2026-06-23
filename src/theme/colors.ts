export const colors = {
  canvas: '#0B0F19', // Deeper, slightly warmer dark blue
  surface: 'rgba(20, 27, 45, 0.6)', 
  surfaceRaised: 'rgba(30, 41, 65, 0.7)',
  console: '#05070D',
  border: 'rgba(255, 255, 255, 0.08)',
  borderStrong: 'rgba(255, 255, 255, 0.15)',
  text: '#F8FAFC',
  textSecondary: '#94A3B8',
  textMuted: '#64748B',
  primary: '#38BDF8', // Sky 400
  primaryPressed: '#0284C7',
  success: '#34D399', // Emerald 400
  warning: '#FBBF24', // Amber 400
  danger: '#F87171', // Red 400
  info: '#60A5FA', // Blue 400
  offline: '#475569',
  purple: '#A78BFA', // Violet 400
} as const;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
} as const;

export const radii = {
  sm: 10,
  md: 14,
  lg: 18,
  pill: 999,
} as const;
