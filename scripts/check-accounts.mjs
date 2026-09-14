import { MongoClient } from 'mongodb';

async function check() {
  const c = new MongoClient(process.env.MONGODB_URI);
  await c.connect();
  const accs = await c.db().collection('account').find({}).toArray();
  console.log('Accounts:', accs.map(a => ({
    id: a.id || a._id,
    userId: a.userId,
    providerId: a.providerId,
    accountId: a.accountId,
  })));
  await c.close();
}
check();
