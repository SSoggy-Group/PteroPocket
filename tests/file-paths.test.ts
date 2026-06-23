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
}}
// TODO: Complete implementation of tests/file-paths.test.ts