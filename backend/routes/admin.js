import { Router } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.join(__dirname, '..', 'data');
const CHECKPOINT_DIR = path.join(DATA_DIR, 'sample_checkpoint');

const DATA_FILES = [
  'rooms.json',
  'tours.json',
  'market_tours.json',
  'lunch_orders.json',
  'notes.json',
  'reminders.json',
];

const router = Router();

// POST /api/admin/reset-sample-data
router.post('/reset-sample-data', (_req, res) => {
  try {
    if (!fs.existsSync(CHECKPOINT_DIR)) {
      return res.status(400).json({ error: 'Sample checkpoint not found. Run generate_sample_data.cjs first.' });
    }

    const results = [];

    // Restore data files
    for (const file of DATA_FILES) {
      const src = path.join(CHECKPOINT_DIR, file);
      const dest = path.join(DATA_DIR, file);

      if (fs.existsSync(src)) {
        // Write with .bak backup (matching jsonStore.js pattern)
        const content = fs.readFileSync(src, 'utf-8');
        const bakDest = dest + '.bak';
        fs.writeFileSync(bakDest, content, 'utf-8');
        fs.writeFileSync(dest, content, 'utf-8');
        const data = JSON.parse(content);
        results.push({ file, entries: Array.isArray(data) ? data.length : 0 });
      } else {
        results.push({ file, error: 'checkpoint file not found' });
      }
    }

    // Restore chats
    const checkpointChatsDir = path.join(CHECKPOINT_DIR, 'chats');
    const chatsDir = path.join(DATA_DIR, 'chats');
    let chatCount = 0;

    if (fs.existsSync(checkpointChatsDir)) {
      // Clear existing chats
      if (fs.existsSync(chatsDir)) {
        const existing = fs.readdirSync(chatsDir);
        for (const f of existing) {
          if (f.endsWith('.json') || f.endsWith('.json.bak')) {
            fs.unlinkSync(path.join(chatsDir, f));
          }
        }
      } else {
        fs.mkdirSync(chatsDir, { recursive: true });
      }

      // Copy checkpoint chats
      const chatFiles = fs.readdirSync(checkpointChatsDir).filter(f => f.endsWith('.json'));
      for (const file of chatFiles) {
        fs.copyFileSync(
          path.join(checkpointChatsDir, file),
          path.join(chatsDir, file),
        );
      }
      chatCount = chatFiles.length;
      results.push({ file: 'chats/', entries: chatCount });
    }

    const totalRecords = results.reduce((s, r) => s + (r.entries || 0), 0);

    res.json({
      success: true,
      message: `Đã khôi phục dữ liệu mẫu thành công! (${totalRecords - chatCount} bản ghi + ${chatCount} hội thoại)`,
      results,
    });
  } catch (err) {
    console.error('Reset sample data error:', err);
    res.status(500).json({ error: `Lỗi khôi phục dữ liệu: ${err.message}` });
  }
});

export { router as adminRouter };
