import dns from 'node:dns';
import { MongoClient, ServerApiVersion } from 'mongodb';

// Some Windows/corporate networks point Node's resolver at a DNS server that
// can't answer SRV/TXT queries (needed for mongodb+srv:// URIs), even though
// the OS resolver works fine for normal lookups. Falling back to public
// resolvers here avoids ECONNREFUSED on those machines without affecting
// environments where the default resolver already works.
dns.setServers([...dns.getServers(), '8.8.8.8', '1.1.1.1']);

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
  await ensureIndexes();
  return db;
}

async function ensureIndexes() {
  await Promise.all([
    db.collection('users').createIndex({ email: 1 }, { unique: true }),
    db.collection('tasks').createIndex({ buyer_email: 1 }),
    db.collection('tasks').createIndex({ required_workers: 1 }),
    db.collection('submissions').createIndex({ worker_email: 1 }),
    db.collection('submissions').createIndex({ buyer_email: 1, status: 1 }),
    db.collection('withdrawals').createIndex({ worker_email: 1 }),
    db.collection('withdrawals').createIndex({ status: 1 }),
    db.collection('notifications').createIndex({ toEmail: 1, time: -1 }),
  ]);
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
