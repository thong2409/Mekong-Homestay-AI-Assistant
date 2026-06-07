import { Router } from 'express';
import {
  listRooms, createRoom, updateRoom, deleteRoom,
  listMarketTours, createMarketTour, updateMarketTour, deleteMarketTour,
  listLunchOrders, createLunchOrder, updateLunchOrder, deleteLunchOrder,
  listCustomers, createCustomer, updateCustomer, deleteCustomer,
} from '../store/dbStore.js';
import { fromApiPayload, toApiPayload } from '../apiContract.js';

const router = Router();

// --- Rooms ---

router.get('/rooms', async (_req, res) => {
  res.json(toApiPayload(await listRooms()));
});

router.post('/rooms', async (req, res) => {
  const data = fromApiPayload(req.body);
  const { guestName, roomType } = data;
  if (!guestName || !roomType) {
    return res.status(400).json({ error: 'guest_name and room_type are required' });
  }
  const item = await createRoom(data);
  res.status(201).json(toApiPayload(item));
});

router.put('/rooms/:id', async (req, res) => {
  const updated = await updateRoom(req.params.id, fromApiPayload(req.body));
  if (!updated) return res.status(404).json({ error: 'Room not found' });
  res.json(toApiPayload(updated));
});

router.delete('/rooms/:id', async (req, res) => {
  try {
    await deleteRoom(req.params.id);
    res.status(204).send();
  } catch {
    res.status(404).json({ error: 'Room not found' });
  }
});

// --- Market Tours ---

router.get('/market_tours', async (_req, res) => {
  res.json(toApiPayload(await listMarketTours()));
});

router.post('/market_tours', async (req, res) => {
  const data = fromApiPayload(req.body);
  const { marketName } = data;
  if (!marketName) {
    return res.status(400).json({ error: 'market_name is required' });
  }
  const item = await createMarketTour(data);
  res.status(201).json(toApiPayload(item));
});

router.put('/market_tours/:id', async (req, res) => {
  const updated = await updateMarketTour(req.params.id, fromApiPayload(req.body));
  if (!updated) return res.status(404).json({ error: 'Market tour not found' });
  res.json(toApiPayload(updated));
});

router.delete('/market_tours/:id', async (req, res) => {
  try {
    await deleteMarketTour(req.params.id);
    res.status(204).send();
  } catch {
    res.status(404).json({ error: 'Market tour not found' });
  }
});

// --- Lunch Orders ---

router.get('/lunch_orders', async (_req, res) => {
  res.json(toApiPayload(await listLunchOrders()));
});

router.post('/lunch_orders', async (req, res) => {
  const data = fromApiPayload(req.body);
  const { guestName, dish } = data;
  if (!guestName || !dish) {
    return res.status(400).json({ error: 'guest_name and dish are required' });
  }
  const item = await createLunchOrder(data);
  res.status(201).json(toApiPayload(item));
});

router.put('/lunch_orders/:id', async (req, res) => {
  const updated = await updateLunchOrder(req.params.id, fromApiPayload(req.body));
  if (!updated) return res.status(404).json({ error: 'Lunch order not found' });
  res.json(toApiPayload(updated));
});

router.delete('/lunch_orders/:id', async (req, res) => {
  try {
    await deleteLunchOrder(req.params.id);
    res.status(204).send();
  } catch {
    res.status(404).json({ error: 'Lunch order not found' });
  }
});

// --- Customers ---

router.get('/customers', async (_req, res) => {
  res.json(toApiPayload(await listCustomers()));
});

router.post('/customers', async (req, res) => {
  const data = fromApiPayload(req.body);
  const { name } = data;
  if (!name) {
    return res.status(400).json({ error: 'name is required' });
  }
  const item = await createCustomer(data);
  res.status(201).json(toApiPayload(item));
});

router.put('/customers/:id', async (req, res) => {
  const updated = await updateCustomer(req.params.id, fromApiPayload(req.body));
  if (!updated) return res.status(404).json({ error: 'Customer not found' });
  res.json(toApiPayload(updated));
});

router.delete('/customers/:id', async (req, res) => {
  try {
    await deleteCustomer(req.params.id);
    res.status(204).send();
  } catch {
    res.status(404).json({ error: 'Customer not found' });
  }
});

export { router as operationsRouter };
