import { Router } from 'express';
import { ObjectId } from 'mongodb';
import { getCollections, getClient } from '../config/db.js';
import verifyToken from '../middlewares/verifyToken.js';
import { verifyBuyer, verifyAdmin } from '../middlewares/verifyRole.js';

const router = Router();

router.post('/tasks', verifyToken, verifyBuyer, async (req, res) => {
  const {
    task_title,
    task_detail,
    required_workers,
    payable_amount,
    completion_date,
    submission_info,
    task_image_url,
  } = req.body;

  const requiredWorkers = Number(required_workers);
  const payableAmount = Number(payable_amount);
  const totalPayable = requiredWorkers * payableAmount;

  const { users, tasks } = getCollections();
  const client = getClient();
  const session = client.startSession();

  try {
    let insertedId;
    await session.withTransaction(async () => {
      const buyer = await users.findOne({ email: req.decoded.email }, { session });

      if (!buyer || buyer.coins < totalPayable) {
        throw new Error('INSUFFICIENT_COIN');
      }

      const result = await users.updateOne(
        { email: req.decoded.email },
        { $inc: { coins: -totalPayable } },
        { session }
      );

      if (result.modifiedCount !== 1) {
        throw new Error('COIN_UPDATE_FAILED');
      }

      const insertResult = await tasks.insertOne(
        {
          task_title,
          task_detail,
          required_workers: requiredWorkers,
          payable_amount: payableAmount,
          completion_date,
          submission_info,
          task_image_url: task_image_url || '',
          buyer_email: req.decoded.email,
          buyer_name: buyer.name,
          created_at: new Date(),
        },
        { session }
      );
      insertedId = insertResult.insertedId;
    });

    res.status(201).send({ message: 'task created', insertedId });
  } catch (err) {
    if (err.message === 'INSUFFICIENT_COIN') {
      return res.status(400).send({ message: 'insufficient coin' });
    }
    res.status(500).send({ message: 'failed to create task' });
  } finally {
    await session.endSession();
  }
});

router.get('/tasks', async (req, res) => {
  const { search = '', sort = 'desc', page = 1, limit = 9 } = req.query;
  const { tasks } = getCollections();

  const query = { required_workers: { $gt: 0 } };
  if (search) {
    query.task_title = { $regex: search, $options: 'i' };
  }

  const pageNum = Math.max(Number(page), 1);
  const limitNum = Math.min(Math.max(Number(limit), 1), 50);

  const cursor = tasks
    .find(query)
    .sort({ completion_date: sort === 'asc' ? 1 : -1 })
    .skip((pageNum - 1) * limitNum)
    .limit(limitNum);

  const [data, count] = await Promise.all([cursor.toArray(), tasks.countDocuments(query)]);
  res.send({ tasks: data, count });
});

router.get('/tasks/admin', verifyToken, verifyAdmin, async (req, res) => {
  const { tasks } = getCollections();
  const allTasks = await tasks.find().sort({ created_at: -1 }).toArray();
  res.send(allTasks);
});

router.get('/tasks/buyer/:email', verifyToken, verifyBuyer, async (req, res) => {
  if (req.decoded.email !== req.params.email) {
    return res.status(403).send({ message: 'forbidden access' });
  }
  const { tasks } = getCollections();
  const myTasks = await tasks
    .find({ buyer_email: req.params.email })
    .sort({ completion_date: -1 })
    .toArray();
  res.send(myTasks);
});

router.get('/tasks/:id', async (req, res) => {
  const { tasks } = getCollections();
  const task = await tasks.findOne({ _id: new ObjectId(req.params.id) });
  if (!task) {
    return res.status(404).send({ message: 'task not found' });
  }
  res.send(task);
});

router.patch('/tasks/:id', verifyToken, verifyBuyer, async (req, res) => {
  const { tasks } = getCollections();
  const task = await tasks.findOne({ _id: new ObjectId(req.params.id) });

  if (!task) {
    return res.status(404).send({ message: 'task not found' });
  }
  if (task.buyer_email !== req.decoded.email) {
    return res.status(403).send({ message: 'forbidden access' });
  }

  const { task_title, task_detail, submission_info } = req.body;
  const result = await tasks.updateOne(
    { _id: new ObjectId(req.params.id) },
    { $set: { task_title, task_detail, submission_info } }
  );
  res.send(result);
});

async function deleteTaskWithRefund(taskId, res) {
  const { tasks, users } = getCollections();
  const client = getClient();
  const session = client.startSession();

  try {
    let refund = 0;
    await session.withTransaction(async () => {
      const task = await tasks.findOne({ _id: new ObjectId(taskId) }, { session });
      if (!task) {
        throw new Error('TASK_NOT_FOUND');
      }
      refund = task.required_workers * task.payable_amount;

      await tasks.deleteOne({ _id: new ObjectId(taskId) }, { session });
      await users.updateOne({ email: task.buyer_email }, { $inc: { coins: refund } }, { session });
    });

    res.send({ message: 'task deleted', refunded: refund });
  } catch (err) {
    if (err.message === 'TASK_NOT_FOUND') {
      return res.status(404).send({ message: 'task not found' });
    }
    res.status(500).send({ message: 'failed to delete task' });
  } finally {
    await session.endSession();
  }
}

router.delete('/tasks/:id', verifyToken, verifyBuyer, async (req, res) => {
  const { tasks } = getCollections();
  const task = await tasks.findOne({ _id: new ObjectId(req.params.id) });
  if (!task) {
    return res.status(404).send({ message: 'task not found' });
  }
  if (task.buyer_email !== req.decoded.email) {
    return res.status(403).send({ message: 'forbidden access' });
  }
  await deleteTaskWithRefund(req.params.id, res);
});

router.delete('/tasks/admin/:id', verifyToken, verifyAdmin, async (req, res) => {
  await deleteTaskWithRefund(req.params.id, res);
});

export default router;
