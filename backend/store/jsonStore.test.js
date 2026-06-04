import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import fs from 'fs';
import path from 'path';
import { readJSON, writeJSON, appendToChatHistory } from './jsonStore.js';

const TEST_DIR = path.join(process.cwd(), 'data', '__test__');

beforeEach(() => {
  fs.mkdirSync(TEST_DIR, { recursive: true });
});

afterEach(() => {
  fs.rmSync(TEST_DIR, { recursive: true, force: true });
});

describe('readJSON', () => {
  it('returns [] when file does not exist', () => {
    const result = readJSON('__test__/nonexistent.json');
    expect(result).toEqual([]);
  });

  it('reads and parses existing JSON file', () => {
    const filePath = path.join(TEST_DIR, 'test.json');
    fs.writeFileSync(filePath, JSON.stringify([{ id: '1' }]));
    const result = readJSON('__test__/test.json');
    expect(result).toEqual([{ id: '1' }]);
  });

  it('falls back to .bak when JSON is corrupted', () => {
    const filePath = path.join(TEST_DIR, 'corrupt.json');
    fs.writeFileSync(filePath, 'not valid json {{{');
    fs.writeFileSync(filePath + '.bak', JSON.stringify([{ id: 'backup' }]));
    const result = readJSON('__test__/corrupt.json');
    expect(result).toEqual([{ id: 'backup' }]);
  });

  it('returns [] when both main and .bak are corrupted', () => {
    const filePath = path.join(TEST_DIR, 'both-corrupt.json');
    fs.writeFileSync(filePath, 'garbage');
    fs.writeFileSync(filePath + '.bak', 'also garbage');
    const result = readJSON('__test__/both-corrupt.json');
    expect(result).toEqual([]);
  });
});

describe('writeJSON', () => {
  it('writes data and creates .bak', () => {
    const data = [{ id: 'a' }, { id: 'b' }];
    writeJSON('__test__/write-test.json', data);
    // Need small delay for async queue
    const filePath = path.join(process.cwd(), 'data', '__test__', 'write-test.json');
    // Queue is sync for simplicity - read immediately
    const written = JSON.parse(fs.readFileSync(filePath, 'utf-8'));
    const backup = JSON.parse(fs.readFileSync(filePath + '.bak', 'utf-8'));
    expect(written).toEqual(data);
    expect(backup).toEqual(data);
  });
});

describe('appendToChatHistory', () => {
  it('appends messages and caps at 200 newest', () => {
    const messages = Array.from({ length: 205 }, (_, i) => ({
      id: String(i),
      speaker: 'host',
      displayText: `Message ${i}`,
      language: 'vi',
      timestamp: new Date().toISOString(),
    }));
    appendToChatHistory('__test__/chat.json', messages);
    const result = readJSON('__test__/chat.json');
    expect(result.length).toBeLessThanOrEqual(200);
    // Should keep newest 200 (dropped first 5, keep indices 5-204)
    expect(result[0].id).toBe('5');
    expect(result[199].id).toBe('204');
  });
});
