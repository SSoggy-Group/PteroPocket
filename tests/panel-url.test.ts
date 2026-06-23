import { describe, expect, it } from 'vitest';

import {
  normalizePanelUrl,
  PanelInputError,
  validateClientApiKey,
} from '../src/utils/panel-url';

describe('normalizePanelUrl', () => {
  it('adds HTTPS and strips Client API suffix', () => {
    expect(normalizePanelUrl('panel.example.com/api/client', false)).toEqual({
      url: 'https://panel.example.com',
      isHttps: true,
      warning: null,
    });
  });

  it('preserves panel subpath and port', () => {
    expect(
      normalizePanelUrl('https://panel.example.com:8443/ptero/', false).url,
    ).toBe('https://panel.example.com:8443/ptero');
  });

  it('rejects HTTP in production mode', () => {
    expect(() =>
      normalizePanelUrl('http://panel.example.com', false),
    ).toThrow(PanelInputError);
  });

  it('rejects embedded credentials', () => {
    expect(() =>
      normalizePanelUrl('https://user:pass@panel.example.com', false),
    ).toThrow('cannot contain username or password');
  });
});

describe('validateClientApiKey', () => {
  it('accepts a standard Client API key', () => {
    expect(
      validateClientApiKey('ptlc_abcdefghijklmnopqrstuvwxyz123456'),
    ).toEqual({ warning: null });
  });

  it('rejects an Application API key', () => {
    expect(() =>
      validateClientApiKey('ptla_abcdefghijklmnopqrstuvwxyz123456'),
    ).toThrow('Application API key');
  });

  it('warns for a nonstandard compatible prefix', () => {
    expect(validateClientApiKey('custom_abcdefghijklmnopqrstuvwxyz').warning).toBe(
      'Key does not use standard ptlc_ prefix. Continue only for compatible panel fork.',
    );
  });
});
