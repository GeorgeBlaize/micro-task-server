import { Router } from 'express';
import { ObjectId } from 'mongodb';
import { getCollections } from '../config/db.js';
import verifyToken from '../middlewares/verifyToken.js';
import { verifyAdmin } from '../middlewares/verifyRole.js';
import verifySelf from '../middlewares/verifySelf.js';

const router = Router();

const DEFAULT_COINS = { worker: 10, buyer: 50 };

// Register / upsert on login (email-password or Google). Coins are only ever granted here, on first insert.
router.post('/users', async (req, res) => {
  const { name, email, photoURL, role } = req.body;
  const { users } = getCollections();

  const existing = await users.findOne({ email });
  if (existing) {
    return res.send({ message: 'user already exists', inserted: false });
  }

  const newUser = {
    name,
    email,
    photoURL: photoURL || '',
    role: role === 'buyer' ? 'buyer' : 'worker',
    coins: DEFAULT_COINS[role === 'buyer' ? 'buyer' : 'worker'],
    created_at: new Date(),
  };

  const result = await users.insertOne(newUser);
  res.status(201).send({ message: 'user created', inserted: true, insertedId: result.insertedId });
});

router.get('/users/top-workers', async (req, res) => {
  const { users } = getCollections();
  const topWorkers = await users
    .find({ role: 'worker' })
    .project({ name: 1, photoURL: 1, coins: 1 })
    .sort({ coins: -1 })
    .limit(6)
    .toArray();
  res.send(topWorkers);
});

router.get('/users/role/:email', verifyToken, verifySelf('email'), async (req, res) => {
  const { users } = getCollections();
  const user = await users.findOne({ email: req.params.email });
  if (!user) {
    return res.status(404).send({ message: 'user not found' });
  }
  res.send({ role: user.role, coins: user.coins, name: user.name, photoURL: user.photoURL });
});

router.get('/users', verifyToken, verifyAdmin, async (req, res) => {
  const { users } = getCollections();
  const allUsers = await users.find().sort({ created_at: -1 }).toArray();
  res.send(allUsers);
});

router.patch('/users/role/:id', verifyToken, verifyAdmin, async (req, res) => {
  const { role } = req.body;
  if (!['admin', 'buyer', 'worker'].includes(role)) {
    return res.status(400).send({ message: 'invalid role' });
  }
  const { users } = getCollections();
  const result = await users.updateOne({ _id: new ObjectId(req.params.id) }, { $set: { role } });
  res.send(result);
});

router.delete('/users/:id', verifyToken, verifyAdmin, async (req, res) => {
  const { users } = getCollections();
  const result = await users.deleteOne({ _id: new ObjectId(req.params.id) });
  res.send(result);
});

export default router;
