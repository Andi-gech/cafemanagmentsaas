import { MongoClient } from 'mongodb';

async function updateExistingGoogleUsers() {
  const client = new MongoClient(process.env.MONGODB_URI);
  try {
    await client.connect();
    const db = client.db();
    const googleAccounts = await db.collection('account').find({ providerId: 'google' }).toArray();
    console.log(`Found ${googleAccounts.length} google accounts`);

    for (const acc of googleAccounts) {
      console.log('Google account userId:', acc.userId);
      const res = await db.collection('user').updateOne(
        { $or: [{ _id: acc.userId }, { id: acc.userId }] },
        { $set: { emailVerified: true } }
      );
      console.log(`Updated user ${acc.userId}: matched ${res.matchedCount}, modified ${res.modifiedCount}`);
    }

    const updatedUsers = await db.collection('user').find({ email: 'andualemgetachewg@gmail.com' }).toArray();
    console.log('User status after update:', updatedUsers.map(u => ({ email: u.email, emailVerified: u.emailVerified })));
  } finally {
    await client.close();
  }
}

updateExistingGoogleUsers();
