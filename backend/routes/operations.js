import { Router } from 'express';
import { v4 as uuidv4 } from 'uuid';
import { readJSON, writeJSON } from '../store/jsonStore.js';

const router = Router();

// --- Rooms ---

router.get('/rooms', (_req, res) => {
  res.json(readJSON('rooms.json'));
});

router.post('/rooms', (req, res) => {
  const { guest_name, room_type, check_in, check_out } = req.body;
  if (!guest_name || !room_type) {
    return res.status(400).json({ error: 'guest_name and room_type are required' });
  }
  const data = readJSON('rooms.json');
  const item = {
    id: uuidv4(),
    guest_name,
    room_type,
    check_in: check_in || '',
    check_out: check_out || '',
    status: 'confirmed',
    createdAt: new Date().toISOString(),
  };
  data.push(item);
  writeJSON('rooms.json', data);
  res.status(201).json(item);
});

router.put('/rooms/:id', (req, res) => {
  const data = readJSON('rooms.json');
  const idx = data.findIndex((item) => item.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: 'Room not found' });
  data[idx] = { ...data[idx], ...req.body, id: data[idx].id };
  writeJSON('rooms.json', data);
  res.json(data[idx]);
});

router.delete('/rooms/:id', (req, res) => {
  const data = readJSON('rooms.json');
  const idx = data.findIndex((item) => item.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: 'Room not found' });
  data.splice(idx, 1);
  writeJSON('rooms.json', data);
  res.status(204).send();
});

// --- Market Tours ---

router.get('/market_tours', (_req, res) => {
  res.json(readJSON('market_tours.json'));
});

router.post('/market_tours', (req, res) => {
  const { market_name, date, time, num_guests } = req.body;
  if (!market_name) {
    return res.status(400).json({ error: 'market_name is required' });
  }
  const data = readJSON('market_tours.json');
  const item = {
    id: uuidv4(),
    market_name,
    date: date || '',
    time: time || '',
    num_guests: num_guests ?? undefined,
    status: 'confirmed',
    createdAt: new Date().toISOString(),
  };
  data.push(item);
  writeJSON('market_tours.json', data);
  res.status(201).json(item);
});

router.put('/market_tours/:id', (req, res) => {
  const data = readJSON('market_tours.json');
  const idx = data.findIndex((item) => item.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: 'Market tour not found' });
  data[idx] = { ...data[idx], ...req.body, id: data[idx].id };
  writeJSON('market_tours.json', data);
  res.json(data[idx]);
});

router.delete('/market_tours/:id', (req, res) => {
  const data = readJSON('market_tours.json');
  const idx = data.findIndex((item) => item.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: 'Market tour not found' });
  data.splice(idx, 1);
  writeJSON('market_tours.json', data);
  res.status(204).send();
});

// --- Lunch Orders ---

router.get('/lunch_orders', (_req, res) => {
  res.json(readJSON('lunch_orders.json'));
});

router.post('/lunch_orders', (req, res) => {
  const { guest_name, date, dish, num_people } = req.body;
  if (!guest_name || !dish) {
    return res.status(400).json({ error: 'guest_name and dish are required' });
  }
  const data = readJSON('lunch_orders.json');
  const item = {
    id: uuidv4(),
    guest_name,
    date: date || '',
    dish,
    num_people: num_people ?? undefined,
    status: 'confirmed',
    createdAt: new Date().toISOString(),
  };
  data.push(item);
  writeJSON('lunch_orders.json', data);
  res.status(201).json(item);
});

router.put('/lunch_orders/:id', (req, res) => {
  const data = readJSON('lunch_orders.json');
  const idx = data.findIndex((item) => item.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: 'Lunch order not found' });
  data[idx] = { ...data[idx], ...req.body, id: data[idx].id };
  writeJSON('lunch_orders.json', data);
  res.json(data[idx]);
});

router.delete('/lunch_orders/:id', (req, res) => {
  const data = readJSON('lunch_orders.json');
  const idx = data.findIndex((item) => item.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: 'Lunch order not found' });
  data.splice(idx, 1);
  writeJSON('lunch_orders.json', data);
  res.status(204).send();
});

export { router as operationsRouter };
