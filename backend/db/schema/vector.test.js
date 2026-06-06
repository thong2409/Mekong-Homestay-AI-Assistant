import { describe, expect, it } from 'vitest';
import { memoryRecords } from './memory_records.js';

describe('pgvector schema type', () => {
  it('serializes number arrays to pgvector literals', () => {
    expect(memoryRecords.embedding.mapToDriverValue([0.1, -2, 3.5])).toBe('[0.1,-2,3.5]');
  });

  it('parses pgvector literals back to number arrays', () => {
    expect(memoryRecords.embedding.mapFromDriverValue('[0.1,-2,3.5]')).toEqual([0.1, -2, 3.5]);
  });

  it('rejects non-finite vector values before they reach postgres', () => {
    expect(() => memoryRecords.embedding.mapToDriverValue([0, Number.NaN])).toThrow('Vector values must be finite numbers');
  });
});
