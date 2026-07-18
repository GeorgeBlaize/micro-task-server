import { Router } from 'express';
import { ObjectId } from 'mongodb';
import { getCollections, getClient } from '../config/db.js';
import verifyToken from '../middlewares/verifyToken.js';
import { verifyWorker, verifyBuyer } from '../middlewares/verifyRole.js';
import verifySelf from '../middlewares/verifySelf.js';
import { sendNotification } from '../utils/notify.js';

const router = Router();

router.post('/submissions', verifyToken, verifyWorker, async (req, res) => {
  const { task_id, submission_details } = req.body;
  const { tasks, submissions, notifications } = getCollections();

  const task = await tasks.findOne({ _id: new ObjectId(task_id) });
  if (!task) {
    return res.status(404).send({ message: 'task not found' });
  }

  const submission = {
    task_id: task._id.toString(),
    task_title: task.task_title,
    payable_amount: task.payable_amount,
    worker_email: req.decoded.email,
    worker_name: req.dbUser.name,
    buyer_email: task.buyer_email,
    buyer_name: task.buyer_name,
    submission_details,
    current_date: new Date(),
    status: 'pending',
  };

  const result = await submissions.insertOne(submission);

  await sendNotification(notifications, {
    message: `${req.dbUser.name} submitted work for your task "${task.task_title}"`,
    toEmail: task.buyer_email,
    actionRoute: '/dashboard/buyer-home',
  });

  res.status(201).send({ message: 'submission created', insertedId: result.insertedId });
});

router.get('/submissions/worker/:email', verifyToken, verifyWorker, verifySelf('email'), async (req, res) => {
  const { page = 1, limit = 10 } = req.query;
  const { submissions } = getCollections();

  const pageNum = Math.max(Number(page), 1);
  const limitNum = Math.min(Math.max(Number(limit), 1), 50);

  const query = { worker_email: req.params.email };
  const [data, count] = await Promise.all([
    submissions
      .find(query)
      .sort({ current_date: -1 })
      .skip((pageNum - 1) * limitNum)
      .limit(limitNum)
      .toArray(),
    submissions.countDocuments(query),
  ]);

  res.send({ submissions: data, count });
});

router.get(
  '/submissions/worker/approved/:email',
  verifyToken,
  verifyWorker,
  verifySelf('email'),
  async (req, res) => {
    const { submissions } = getCollections();
    const approved = await submissions
      .find({ worker_email: req.params.email, status: 'approved' })
      .sort({ current_date: -1 })
      .toArray();
    res.send(approved);
  }
);

router.get('/submissions/buyer/:email', verifyToken, verifyBuyer, verifySelf('email'), async (req, res) => {
  const { submissions } = getCollections();
  const pending = await submissions
    .find({ buyer_email: req.params.email, status: 'pending' })
    .sort({ current_date: -1 })
    .toArray();
  res.send(pending);
});

router.patch('/submissions/approve/:id', verifyToken, verifyBuyer, async (req, res) => {
  const { submissions, users, notifications } = getCollections();
  const client = getClient();
  const session = client.startSession();

  try {
    let submission;
    await session.withTransaction(async () => {
      submission = await submissions.findOne({ _id: new ObjectId(req.params.id) }, { session });

      if (!submission) {
        throw new Error('SUBMISSION_NOT_FOUND');
      }
      if (submission.buyer_email !== req.decoded.email) {
        throw new Error('FORBIDDEN');
      }
      if (submission.status !== 'pending') {
        throw new Error('ALREADY_HANDLED');
      }

      await submissions.updateOne(
        { _id: submission._id },
        { $set: { status: 'approved' } },
        { session }
      );

      await users.updateOne(
        { email: submission.worker_email },
        { $inc: { coins: submission.payable_amount } },
        { session }
      );
    });

    await sendNotification(notifications, {
      message: `You have earned ${submission.payable_amount} coins from ${submission.buyer_name} for completing "${submission.task_title}"`,
      toEmail: submission.worker_email,
      actionRoute: '/dashboard/worker-home',
    });

    res.send({ message: 'submission approved' });
  } catch (err) {
    if (err.message === 'SUBMISSION_NOT_FOUND') return res.status(404).send({ message: 'submission not found' });
    if (err.message === 'FORBIDDEN') return res.status(403).send({ message: 'forbidden access' });
    if (err.message === 'ALREADY_HANDLED') return res.status(400).send({ message: 'submission already handled' });
    res.status(500).send({ message: 'failed to approve submission' });
  } finally {
    await session.endSession();
  }
});

router.patch('/submissions/reject/:id', verifyToken, verifyBuyer, async (req, res) => {
  const { submissions, tasks, notifications } = getCollections();
  const client = getClient();
  const session = client.startSession();

  try {
    let submission;
    await session.withTransaction(async () => {
      submission = await submissions.findOne({ _id: new ObjectId(req.params.id) }, { session });

      if (!submission) {
        throw new Error('SUBMISSION_NOT_FOUND');
      }
      if (submission.buyer_email !== req.decoded.email) {
        throw new Error('FORBIDDEN');
      }
      if (submission.status !== 'pending') {
        throw new Error('ALREADY_HANDLED');
      }

      await submissions.updateOne(
        { _id: submission._id },
        { $set: { status: 'rejected' } },
        { session }
      );

      await tasks.updateOne(
        { _id: new ObjectId(submission.task_id) },
        { $inc: { required_workers: 1 } },
        { session }
      );
    });

    await sendNotification(notifications, {
      message: `Your submission for "${submission.task_title}" was rejected by ${submission.buyer_name}`,
      toEmail: submission.worker_email,
      actionRoute: '/dashboard/my-submissions',
    });

    res.send({ message: 'submission rejected' });
  } catch (err) {
    if (err.message === 'SUBMISSION_NOT_FOUND') return res.status(404).send({ message: 'submission not found' });
    if (err.message === 'FORBIDDEN') return res.status(403).send({ message: 'forbidden access' });
    if (err.message === 'ALREADY_HANDLED') return res.status(400).send({ message: 'submission already handled' });
    res.status(500).send({ message: 'failed to reject submission' });
  } finally {
    await session.endSession();
  }
});

export default router;
