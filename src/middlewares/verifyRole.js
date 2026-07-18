import { getCollections } from '../config/db.js';

function verifyRole(role) {
  return async (req, res, next) => {
    const email = req.decoded?.email;
    const { users } = getCollections();
    const user = await users.findOne({ email });

    if (!user || user.role !== role) {
      return res.status(403).send({ message: 'forbidden access' });
    }

    req.dbUser = user;
    next();
  };
}

export const verifyWorker = verifyRole('worker');
export const verifyBuyer = verifyRole('buyer');
export const verifyAdmin = verifyRole('admin');
