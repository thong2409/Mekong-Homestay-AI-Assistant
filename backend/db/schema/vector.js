import { customType } from 'drizzle-orm/pg-core';

function serializeVector(value) {
  if (value == null || typeof value === 'string') return value;
  if (!Array.isArray(value)) return value;

  const numbers = value.map((entry) => {
    const number = Number(entry);
    if (!Number.isFinite(number)) {
      throw new Error('Vector values must be finite numbers');
    }
    return number;
  });

  return `[${numbers.join(',')}]`;
}

function parseVector(value) {
  if (typeof value !== 'string') return value;

  const trimmed = value.trim();
  if (!trimmed.startsWith('[') || !trimmed.endsWith(']')) return value;
  if (trimmed === '[]') return [];

  return trimmed.slice(1, -1).split(',').map(Number);
}

export const vector = customType({
  dataType: (config) => `vector(${config?.dimensions || 384})`,
  toDriver: serializeVector,
  fromDriver: parseVector,
});
