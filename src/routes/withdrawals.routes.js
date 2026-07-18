import { Router } from 'express';
import { ObjectId } from 'mongodb';
import { getCollections, getClient } from '../config/db.js';
import verifyToken from '../middlewares/verifyToken.js';
import { verifyWorker, verifyAdmin } from '../middlewares/verifyRole.js';
import verifySelf from '../middlewares/verifySelf.js';
import { sendNotification } from '../utils/notify.js';

const MIN_WITHDRAWAL_COINS = 200;
const COINS_PER_DOLLAR = 20;

const router = Router();

router.post('/withdrawals', verifyToken, verifyWorker, async (req, res) => {
  const { withdrawal_coin, payment_system, account_number } = req.body;
  const coinToWithdraw = Number(withdrawal_coin);

  if (req.dbUser.coins < MIN_WITHDRAWAL_COINS) {
    return res.status(400).send({ message: 'minimum 200 coins required to withdraw' });
  }
  if (!coinToWithdraw || coinToWithdraw > req.dbUser.coins) {
    return res.status(400).send({ message: 'invalid withdrawal amount' });
  }

  const { withdrawals } = getCollections();
  const withdrawal = {
    worker_email: req.decoded.email,
    worker_name: req.dbUser.name,
    withdrawal_coin: coinToWithdraw,
    withdrawal_amount: coinToWithdraw / COINS_PER_DOLLAR,
    payment_system,
    account_number,
    withdraw_date: new Date(),
    status: 'pending',
  };

  const result = await withdrawals.insertOne(withdrawal);
  res.status(201).send({ message: 'withdrawal requested', insertedId: result.insertedId });
});

router.get('/withdrawals/worker/:email', verifyToken, verifyWorker, verifySelf('email'), async (req, res) => {
  const { withdrawals } = getCollections();
  const myWithdrawals = await withdrawals
    .find({ worker_email: req.params.email })
    .sort({ withdraw_date: -1 })
    .toArray();
  res.send(myWithdrawals);
});

router.get('/withdrawals/pending', verifyToken, verifyAdmin, async (req, res) => {
  const { withdrawals } = getCollections();
  const pending = await withdrawals.find({ status: 'pending' }).sort({ withdraw_date: -1 }).toArray();
  res.send(pending);
});

router.patch('/withdrawals/approve/:id', verifyToken, verifyAdmin, async (req, res) => {
  const { withdrawals, users, notifications } = getCollections();
  const client = getClient();
  const session = client.startSession();

  try {
    let withdrawal;
    await session.withTransaction(async () => {
      withdrawal = await withdrawals.findOne({ _id: new ObjectId(req.params.id) }, { session });

      if (!withdrawal) {
        throw new Error('WITHDRAWAL_NOT_FOUND');
      }
      if (withdrawal.status !== 'pending') {
        throw new Error('ALREADY_HANDLED');
      }

      await withdrawals.updateOne(
        { _id: withdrawal._id },
        { $set: { status: 'approved' } },
        { session }
      );

      await users.updateOne(
        { email: withdrawal.worker_email },
        { $inc: { coins: -withdrawal.withdrawal_coin } },
        { session }
      );
    });

    await sendNotification(notifications, {
      message: `Your withdrawal of $${withdrawal.withdrawal_amount} has been approved`,
      toEmail: withdrawal.worker_email,
      actionRoute: '/dashboard/withdrawals',
    });

    res.send({ message: 'withdrawal approved' });
  } catch (err) {
    if (err.message === 'WITHDRAWAL_NOT_FOUND') return res.status(404).send({ message: 'withdrawal not found' });
    if (err.message === 'ALREADY_HANDLED') return res.status(400).send({ message: 'withdrawal already handled' });
    res.status(500).send({ message: 'failed to approve withdrawal' });
  } finally {
    await session.endSession();
  }
});

export default router;
