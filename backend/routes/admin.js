import { Router } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { seedAll, countMessagesWithoutEmbedding } from '../store/dbStore.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.join(__dirname, '..', 'data');
const CHECKPOINT_DIR = path.join(DATA_DIR, 'sample_checkpoint');

const router = Router();

// POST /api/admin/reset-sample-data
router.post('/reset-sample-data', async (_req, res) => {
  try {
    if (!fs.existsSync(CHECKPOINT_DIR)) {
      return res.status(400).json({ error: 'Sample checkpoint not found. Run generate_sample_data.cjs first.' });
    }

    const readCheckpoint = (filename) => {
      const filePath = path.join(CHECKPOINT_DIR, filename);
      if (fs.existsSync(filePath)) {
        return JSON.parse(fs.readFileSync(filePath, 'utf-8'));
      }
      return [];
    };

    const tours = readCheckpoint('tours.json');
    const notes = readCheckpoint('notes.json');
    const reminders = readCheckpoint('reminders.json');
    const rooms = readCheckpoint('rooms.json');
    const marketTours = readCheckpoint('market_tours.json');
    const lunchOrders = readCheckpoint('lunch_orders.json');
    const customers = readCheckpoint('customers.json');

    const result = await seedAll({ tours, notes, reminders, rooms, marketTours, lunchOrders, customers });

    const totalRecords = Object.values(result).reduce((a, b) => a + b, 0);

    res.json({
      success: true,
      message: `Đã khôi phục dữ liệu mẫu thành công! (${totalRecords} bản ghi)`,
      results: Object.entries(result).map(([key, entries]) => ({ file: `${key}.json`, entries })),
    });
  } catch (err) {
    console.error('Reset sample data error:', err);
    res.status(500).json({ error: `Lỗi khôi phục dữ liệu: ${err.message}` });
  }
});

// POST /api/admin/embed
router.post('/embed', async (_req, res) => {
  try {
    const count = await countMessagesWithoutEmbedding();
    res.json({
      embedded: 0,
      total: count,
      message: 'Embedding model chưa được cấu hình. Dummy data.',
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

export { router as adminRouter };
