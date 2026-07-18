import { Router } from 'express';
import jwt from 'jsonwebtoken';

const router = Router();

router.post('/jwt', (req, res) => {
  const { email } = req.body;
  if (!email) {
    return res.status(400).send({ message: 'email is required' });
  }

  const token = jwt.sign({ email }, process.env.ACCESS_TOKEN_SECRET, {
    expiresIn: '3d',
  });

  res.send({ token });
});

export default router;
