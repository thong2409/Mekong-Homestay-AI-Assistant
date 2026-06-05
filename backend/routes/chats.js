import { Router } from 'express';
import { v4 as uuidv4 } from 'uuid';
import fs from 'fs';
import path from 'path';
import { readJSON, writeJSON } from '../store/jsonStore.js';

const router = Router();

// GET /api/chats — list all chats (metadata only), optional ?type= filter
router.get('/', (req, res) => {
  let chats = readJSON('chats/index.json');

  // Filter by type if query param provided; fallback 'translation' for legacy data
  if (req.query.type) {
    chats = chats.filter((c) => (c.type || 'translation') === req.query.type);
  }

  // Sort by lastMessageAt descending (newest first)
  const sorted = [...chats].sort((a, b) => new Date(b.lastMessageAt).getTime() - new Date(a.lastMessageAt).getTime());
  res.json(sorted);
});

// POST /api/chats — create new empty chat, optional type in body
router.post('/', (req, res) => {
  const id = uuidv4();
  const now = new Date().toISOString();

  const chat = {
    id,
    name: 'New Chat',
    createdAt: now,
    lastMessageAt: now,
    type: req.body?.type || 'translation',
  };

  // Add to index
  const chats = readJSON('chats/index.json');
  chats.push(chat);
  writeJSON('chats/index.json', chats);

  // Create empty messages file
  writeJSON(`chats/chat-${id}.json`, []);

  res.status(201).json(chat);
});

// GET /api/chats/:id — get messages for a specific chat
router.get('/:id', (req, res) => {
  const { id } = req.params;

  // Verify chat exists in index
  const chats = readJSON('chats/index.json');
  const chat = chats.find((c) => c.id === id);
  if (!chat) {
    return res.status(404).json({ error: 'Chat not found' });
  }

  // Verify messages file exists on disk
  const messagesPath = `chats/chat-${id}.json`;
  const fullPath = path.join(process.cwd(), 'data', messagesPath);
  if (!fs.existsSync(fullPath)) {
    return res.status(404).json({ error: 'Chat messages not found' });
  }

  // Read messages file
  const messages = readJSON(messagesPath);
  res.json(messages);
});

// DELETE /api/chats/:id — delete a chat and its messages
router.delete('/:id', (req, res) => {
  const { id } = req.params;

  // Remove from index
  const chats = readJSON('chats/index.json');
  const filtered = chats.filter((c) => c.id !== id);

  if (filtered.length === chats.length) {
    // Chat not in index — idempotent success
    return res.status(204).end();
  }

  // Delete messages file and its .bak before updating index — if deletion fails,
  // the index is left intact so no orphaned entries (I1).
  const messagesPath = `chats/chat-${id}.json`;
  const fullPath = path.join(process.cwd(), 'data', messagesPath);
  try { fs.unlinkSync(fullPath); } catch (err) { if (err.code !== 'ENOENT') console.warn('Failed to delete chat file:', err.message); }
  try { fs.unlinkSync(fullPath + '.bak'); } catch (err) { if (err.code !== 'ENOENT') console.warn('Failed to delete chat file:', err.message); }

  writeJSON('chats/index.json', filtered);

  res.status(204).end();
});

// PUT /api/chats/:id — update chat metadata (name, guest)
router.put('/:id', (req, res) => {
  const { id } = req.params;
  const chats = readJSON('chats/index.json');
  const idx = chats.findIndex((c) => c.id === id);

  if (idx === -1) {
    return res.status(404).json({ error: 'Chat not found' });
  }

  const chat = chats[idx];
  const { name, guest } = req.body || {};

  // Merge only provided fields
  if (name !== undefined) {
    chat.name = name;
  }
  if (guest !== undefined) {
    chat.guest = {
      name: guest.name ?? chat.guest?.name ?? '',
      from: guest.from ?? chat.guest?.from ?? '',
      trait: guest.trait ?? chat.guest?.trait ?? '',
    };
    // Remove empty guest if all fields blank
    if (!chat.guest.name && !chat.guest.from && !chat.guest.trait) {
      delete chat.guest;
    }
  }

  // Update lastModifiedAt (preserve lastMessageAt for message-only tracking)
  chat.lastModifiedAt = new Date().toISOString();

  chats[idx] = chat;
  writeJSON('chats/index.json', chats);

  res.json(chat);
});

export { router as chatsRouter };
