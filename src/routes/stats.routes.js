import { Router } from 'express';
import { getCollections } from '../config/db.js';
import verifyToken from '../middlewares/verifyToken.js';
import { verifyWorker, verifyBuyer, verifyAdmin } from '../middlewares/verifyRole.js';
import verifySelf from '../middlewares/verifySelf.js';

const router = Router();

router.get('/stats/public', async (req, res) => {
  const { users, tasks, submissions } = getCollections();

  const [totalWorkers, totalBuyers, totalTasksPosted, completedAgg] = await Promise.all([
    users.countDocuments({ role: 'worker' }),
    users.countDocuments({ role: 'buyer' }),
    tasks.countDocuments(),
    submissions
      .aggregate([
        { $match: { status: 'approved' } },
        { $group: { _id: null, count: { $sum: 1 }, coinsPaid: { $sum: '$payable_amount' } } },
      ])
      .toArray(),
  ]);

  res.send({
    totalWorkers,
    totalBuyers,
    totalTasksPosted,
    totalTasksCompleted: completedAgg[0]?.count || 0,
    totalCoinsPaidOut: completedAgg[0]?.coinsPaid || 0,
  });
});

router.get('/stats/worker/:email', verifyToken, verifyWorker, verifySelf('email'), async (req, res) => {
  const { submissions } = getCollections();
  const email = req.params.email;

  const [totalSubmission, totalPending, earningAgg] = await Promise.all([
    submissions.countDocuments({ worker_email: email }),
    submissions.countDocuments({ worker_email: email, status: 'pending' }),
    submissions
      .aggregate([
        { $match: { worker_email: email, status: 'approved' } },
        { $group: { _id: null, total: { $sum: '$payable_amount' } } },
      ])
      .toArray(),
  ]);

  res.send({
    totalSubmission,
    totalPending,
    totalEarning: earningAgg[0]?.total || 0,
  });
});

router.get('/stats/buyer/:email', verifyToken, verifyBuyer, verifySelf('email'), async (req, res) => {
  const { tasks, submissions } = getCollections();
  const email = req.params.email;

  const [totalTaskCount, pendingAgg, paidAgg] = await Promise.all([
    tasks.countDocuments({ buyer_email: email }),
    tasks
      .aggregate([
        { $match: { buyer_email: email } },
        { $group: { _id: null, total: { $sum: '$required_workers' } } },
      ])
      .toArray(),
    submissions
      .aggregate([
        { $match: { buyer_email: email, status: 'approved' } },
        { $group: { _id: null, total: { $sum: '$payable_amount' } } },
      ])
      .toArray(),
  ]);

  res.send({
    totalTaskCount,
    pendingTask: pendingAgg[0]?.total || 0,
    totalPayment: paidAgg[0]?.total || 0,
  });
});

router.get('/stats/admin', verifyToken, verifyAdmin, async (req, res) => {
  const { users, payments } = getCollections();

  const [totalWorker, totalBuyer, coinAgg, paymentAgg] = await Promise.all([
    users.countDocuments({ role: 'worker' }),
    users.countDocuments({ role: 'buyer' }),
    users.aggregate([{ $group: { _id: null, total: { $sum: '$coins' } } }]).toArray(),
    payments.aggregate([{ $group: { _id: null, total: { $sum: '$amount' } } }]).toArray(),
  ]);

  res.send({
    totalWorker,
    totalBuyer,
    totalCoin: coinAgg[0]?.total || 0,
    totalPayments: paymentAgg[0]?.total || 0,
  });
});

export default router;
