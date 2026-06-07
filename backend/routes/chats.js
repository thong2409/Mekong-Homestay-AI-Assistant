import { Router } from 'express';
import { listConversations, getConversation, createConversation, deleteConversation, updateConversation, listMessages, upsertGuest } from '../store/dbStore.js';

const router = Router();

// GET /api/chats — list all chats (metadata only), optional ?type= filter
router.get('/', async (req, res) => {
  try {
    const chats = await listConversations(req.query.type || null, {
      hasMessages: req.query.has_messages === 'true',
    });
    res.json(chats);
  } catch (err) {
    console.error('Error listing chats:', err);
    res.status(500).json({ error: 'Không thể đọc danh sách chat.' });
  }
});

// POST /api/chats — create new empty chat
router.post('/', async (req, res) => {
  try {
    const chat = await createConversation({
      type: req.body?.type || 'translation',
    });
    res.status(201).json(chat);
  } catch (err) {
    console.error('Error creating chat:', err);
    res.status(500).json({ error: 'Không thể tạo chat mới.' });
  }
});

// GET /api/chats/:id — get messages for a specific chat
router.get('/:id', async (req, res) => {
  try {
    const chat = await getConversation(req.params.id);
    if (!chat) {
      return res.status(404).json({ error: 'Chat not found' });
    }
    const msgs = await listMessages(req.params.id);
    res.json(msgs);
  } catch (err) {
    console.error('Error reading chat:', err);
    res.status(500).json({ error: 'Không thể đọc chat.' });
  }
});

// DELETE /api/chats/:id — delete a chat and its messages (cascade)
router.delete('/:id', async (req, res) => {
  try {
    const chat = await getConversation(req.params.id);
    if (!chat) {
      return res.status(204).end();
    }
    await deleteConversation(req.params.id);
    res.status(204).end();
  } catch (err) {
    console.error('Error deleting chat:', err);
    res.status(500).json({ error: 'Không thể xóa chat.' });
  }
});

// PUT /api/chats/:id — update chat metadata
router.put('/:id', async (req, res) => {
  try {
    const chat = await getConversation(req.params.id);
    if (!chat) {
      return res.status(404).json({ error: 'Chat not found' });
    }

    const { name, guest, language, status, checkin_date, checkout_date, customer_id } = req.body || {};
    const updateData = {};

    if (name !== undefined) updateData.name = name;
    if (language !== undefined) updateData.language = language;
    if (status !== undefined) updateData.status = status;
    if (customer_id !== undefined) updateData.customerId = customer_id;

    // Handle guest info
    if (guest !== undefined) {
      const gName = guest.name || chat.guestName || '';
      const gFrom = guest.from || '';
      const gTrait = guest.trait || '';
      const checkin = checkin_date || chat.checkinDate || null;
      const checkout = checkout_date || chat.checkoutDate || null;

      if (gName) {
        updateData.guestName = gName;
        updateData.checkinDate = checkin;
        updateData.checkoutDate = checkout;
      }
      if (gName && checkin && checkout) {
        await upsertGuest(gName, checkin, checkout, { from: gFrom, trait: gTrait });
      }
    }

    if (checkin_date !== undefined) updateData.checkinDate = checkin_date;
    if (checkout_date !== undefined) updateData.checkoutDate = checkout_date;

    const updated = await updateConversation(req.params.id, updateData);
    res.json(updated);
  } catch (err) {
    console.error('Error updating chat:', err);
    res.status(500).json({ error: 'Không thể cập nhật chat.' });
  }
});

export { router as chatsRouter };
