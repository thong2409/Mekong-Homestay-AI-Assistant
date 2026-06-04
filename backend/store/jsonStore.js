import fs from 'fs';
import path from 'path';

const DATA_DIR = path.join(process.cwd(), 'data');

function resolvePath(relativePath) {
  return path.join(DATA_DIR, relativePath);
}

// Simple sequential write — sync for simplicity since writes are infrequent
// Note: All callers store arrays (tours, notes, reminders, chat-history),
// so returning [] for missing/corrupt files is the correct default.
export function readJSON(relativePath) {
  const filePath = resolvePath(relativePath);

  try {
    if (!fs.existsSync(filePath)) {
      return [];
    }
    const raw = fs.readFileSync(filePath, 'utf-8');
    if (!raw.trim()) {
      return [];
    }
    return JSON.parse(raw);
  } catch (err) {
    console.warn(`Error reading ${filePath}: ${err.message}`);
    // Try .bak fallback
    const bakPath = filePath + '.bak';
    try {
      if (fs.existsSync(bakPath)) {
        return JSON.parse(fs.readFileSync(bakPath, 'utf-8'));
      }
    } catch (bakErr) {
      console.warn(`Backup also corrupted for ${filePath}`);
    }
    return [];
  }
}

export function writeJSON(relativePath, data) {
  const filePath = resolvePath(relativePath);

  try {
    fs.mkdirSync(path.dirname(filePath), { recursive: true });

    const bakPath = filePath + '.bak';
    const json = JSON.stringify(data, null, 2);
    // Write .bak first, then main file (bak is written fully before main overwrites)
    fs.writeFileSync(bakPath, json, 'utf-8');
    fs.writeFileSync(filePath, json, 'utf-8');
  } catch (err) {
    console.error(`Failed to write ${filePath}: ${err.message}`);
    throw new Error(`JSON write failed for ${relativePath}: ${err.message}`);
  }
}

export function appendToChatHistory(relativePath, newMessages) {
  if (!Array.isArray(newMessages)) {
    throw new Error('appendToChatHistory: newMessages must be an array');
  }
  if (newMessages.length === 0) return;

  const existing = readJSON(relativePath);
  const combined = [...existing, ...newMessages];
  // FIFO cap at 200 — keep newest
  const capped = combined.length > 200 ? combined.slice(combined.length - 200) : combined;
  writeJSON(relativePath, capped);
}
