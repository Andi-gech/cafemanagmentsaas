import { MongoClient } from "mongodb";

const uri = process.env.MONGODB_URI;
if (!uri) {
  console.error("MONGODB_URI not found in environment.");
  process.exit(1);
}

const client = new MongoClient(uri);

async function main() {
  await client.connect();
  const db = client.db();

  console.log("Checking all users in database for email verification status...");

  // Reset/ensure every user who is not explicitly true has emailVerified: false
  const result = await db.collection("user").updateMany(
    { emailVerified: { $ne: true } },
    { $set: { emailVerified: false } }
  );

  console.log(`Updated ${result.matchedCount} users to enforce emailVerified: false.`);

  const users = await db.collection("user").find({}, { projection: { email: 1, emailVerified: 1 } }).toArray();
  for (const u of users) {
    console.log(`User: ${u.email} -> emailVerified: ${u.emailVerified}`);
  }

  await client.close();
  console.log("Database update completed successfully.");
}

main().catch((err) => {
  console.error("Error updating users:", err);
  process.exit(1);
});
