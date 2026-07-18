import { Router } from 'express';
import { getCollections } from '../config/db.js';
import verifyToken from '../middlewares/verifyToken.js';
import verifySelf from '../middlewares/verifySelf.js';

const router = Router();

router.get('/notifications/:email', verifyToken, verifySelf('email'), async (req, res) => {
  const { notifications } = getCollections();
  const myNotifications = await notifications
    .find({ toEmail: req.params.email })
    .sort({ time: -1 })
    .toArray();
  res.send(myNotifications);
});

export default router;
