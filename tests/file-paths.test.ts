import { describe, expect, it } from 'vitest';

import {
  joinServerPath,
  normalizeDirectoryPath,
  parentDirectory,
  splitServerPath,
} from '@/features/files/paths';

describe('server file paths', () => {
  it('normalizes traversal without escaping root', () => {
    expect(normalizeDirectoryPath('/plugins/../config')).toBe('/config');
    expect(normalizeDirectoryPath('../../')).toBe('/');
  });

  it('joins only single safe path segments', () => {
    expect(joinServerPath('/plugins', 'example.jar')).toBe(
      '/plugins/example.jar',
    );
    expect(() => joinServerPath('/', '../secret')).toThrow();
    expect(() => joinServerPath('/', 'nested/file')).toThrow();
  });

  it('splits and resolves parents', () => {
    expect(parentDirectory('/plugins/config')).toBe('/plugins');
    expect(splitServerPath('/plugins/config.yml')).toEqual({
      directory: '/plugins',
      name: 'config.yml',
    });
  });
});
