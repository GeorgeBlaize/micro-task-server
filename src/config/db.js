import { MongoClient, ServerApiVersion } from 'mongodb';

const client = new MongoClient(process.env.MONGODB_URI, {
  serverApi: {
    version: ServerApiVersion.v1,
    strict: true,
    deprecationErrors: true,
  },
});

let db;

export async function connectDB() {
  await client.connect();
  db = client.db('microTaskDB');
  await db.command({ ping: 1 });
  console.log('Connected to MongoDB');
  return db;
}

export function getCollections() {
  return {
    users: db.collection('users'),
    tasks: db.collection('tasks'),
    submissions: db.collection('submissions'),
    payments: db.collection('payments'),
    withdrawals: db.collection('withdrawals'),
    notifications: db.collection('notifications'),
  };
}

export function getClient() {
  return client;
}
