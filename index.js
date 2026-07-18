import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import morgan from 'morgan';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';

import validateEnv from './src/config/validateEnv.js';
import { connectDB, getClient } from './src/config/db.js';
import authRoutes from './src/routes/auth.routes.js';
import usersRoutes from './src/routes/users.routes.js';
import tasksRoutes from './src/routes/tasks.routes.js';
import submissionsRoutes from './src/routes/submissions.routes.js';
import paymentsRoutes from './src/routes/payments.routes.js';
import withdrawalsRoutes from './src/routes/withdrawals.routes.js';
import notificationsRoutes from './src/routes/notifications.routes.js';
import statsRoutes from './src/routes/stats.routes.js';

validateEnv();

const app = express();
const port = process.env.PORT || 5000;

app.use(helmet());
app.use(cors({ origin: process.env.CLIENT_URL, credentials: true }));
app.use(express.json());
app.use(morgan(process.env.NODE_ENV === 'production' ? 'combined' : 'dev'));

app.use(
  rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 300,
    standardHeaders: true,
    legacyHeaders: false,
  })
);

app.get('/', (req, res) => {
  res.send('Micro-Task and Earning Platform server is running');
});

app.get('/health', (req, res) => {
  res.send({ status: 'ok', uptime: process.uptime() });
});

app.use(authRoutes);
app.use(usersRoutes);
app.use(tasksRoutes);
app.use(submissionsRoutes);
app.use(paymentsRoutes);
app.use(withdrawalsRoutes);
app.use(notificationsRoutes);
app.use(statsRoutes);

app.use((req, res) => {
  res.status(404).send({ message: 'route not found' });
});

// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).send({ message: 'internal server error' });
});

connectDB()
  .then(() => {
    const server = app.listen(port, () => {
      console.log(`Server running on port ${port}`);
    });

    const shutdown = async () => {
      console.log('Shutting down gracefully...');
      server.close(async () => {
        await getClient().close();
        process.exit(0);
      });
    };

    process.on('SIGINT', shutdown);
    process.on('SIGTERM', shutdown);
  })
  .catch((err) => {
    console.error('Failed to connect to MongoDB', err);
    process.exit(1);
  });
