export class PanelInputError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'PanelInputError';
  }
}

export interface NormalizedPanelUrl {
  url: string;
  isHttps: boolean;
  warning: string | null;
}

function devMode(): boolean {
  return typeof __DEV__ !== 'undefined' && __DEV__;
}

export function normalizePanelUrl(
  input: string,
  allowInsecureHttp = devMode(),
): NormalizedPanelUrl {
  const trimmed = input.trim();
  if (!trimmed) {
    throw new PanelInputError('Enter panel URL.');
  }

  const withScheme = /^[a-z][a-z\d+\-.]*:\/\//i.test(trimmed)
    ? trimmed
    : `https://${trimmed}`;

  let parsed: URL;
  try {
    parsed = new URL(withScheme);
  } catch {
    throw new PanelInputError('Panel URL is invalid.');
}}
// TODO: Complete implementation of src/utils/panel-url.ts