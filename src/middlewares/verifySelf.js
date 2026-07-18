// Ensures a user can only request data tied to their own email (admins bypass this check).
export default function verifySelf(paramName = 'email') {
  return async (req, res, next) => {
    const requestedEmail = req.params[paramName];
    if (req.decoded?.email !== requestedEmail) {
      return res.status(403).send({ message: 'forbidden access' });
    }
    next();
  };
}
