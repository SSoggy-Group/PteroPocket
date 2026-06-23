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
}}
// TODO: Complete implementation of tests/panel-url.test.ts