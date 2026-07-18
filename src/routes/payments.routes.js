import { Router } from 'express';
import Stripe from 'stripe';
import { getCollections } from '../config/db.js';
import verifyToken from '../middlewares/verifyToken.js';
import { verifyBuyer } from '../middlewares/verifyRole.js';
import verifySelf from '../middlewares/verifySelf.js';

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);
const router = Router();

router.post('/create-payment-intent', verifyToken, verifyBuyer, async (req, res) => {
  const { amount } = req.body;
  const amountInCents = Math.round(Number(amount) * 100);

  if (!amountInCents || amountInCents < 50) {
    return res.status(400).send({ message: 'invalid amount' });
  }

  const paymentIntent = await stripe.paymentIntents.create({
    amount: amountInCents,
    currency: 'usd',
    payment_method_types: ['card'],
  });

  res.send({ clientSecret: paymentIntent.client_secret });
});

router.post('/payments', verifyToken, verifyBuyer, async (req, res) => {
  const { amount, coins, transactionId } = req.body;
  const { payments, users } = getCollections();

  const payment = {
    buyer_email: req.decoded.email,
    amount: Number(amount),
    coins: Number(coins),
    transactionId,
    date: new Date(),
  };

  const result = await payments.insertOne(payment);
  await users.updateOne({ email: req.decoded.email }, { $inc: { coins: Number(coins) } });

  res.status(201).send({ message: 'payment recorded', insertedId: result.insertedId });
});

router.get('/payments/:email', verifyToken, verifyBuyer, verifySelf('email'), async (req, res) => {
  const { payments } = getCollections();
  const history = await payments.find({ buyer_email: req.params.email }).sort({ date: -1 }).toArray();
  res.send(history);
});

export default router;
