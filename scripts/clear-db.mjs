import { MongoClient } from "mongodb";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const envPath = path.resolve(__dirname, "../.env");

// 1. Read .env file to extract MONGODB_URI
let mongoUri = process.env.MONGODB_URI;

if (!mongoUri && fs.existsSync(envPath)) {
  const envContent = fs.readFileSync(envPath, "utf-8");
  for (const line of envContent.split("\n")) {
    const trimmed = line.trim();
    if (trimmed.startsWith("MONGODB_URI=")) {
      mongoUri = trimmed.replace("MONGODB_URI=", "").trim().replace(/^["']|["']$/g, "");
      break;
    }
  }
}

if (!mongoUri) {
  console.error("❌ Error: MONGODB_URI not found in environment or .env file.");
  process.exit(1);
}

async function clearDatabase() {
  console.log("⏳ Connecting to MongoDB...");
  const client = new MongoClient(mongoUri);

  try {
    await client.connect();
    const db = client.db();
    console.log(` Connected to database: "${db.databaseName}"`);

    const collections = await db.listCollections().toArray();

    if (collections.length === 0) {
      console.log("ℹ️ Database is already empty (no collections found).");
      return;
    }

    console.log(`\n🧹 Found ${collections.length} collection(s) to clear:`);
    for (const col of collections) {
      const collectionName = col.name;
      // Skip system collections if any
      if (collectionName.startsWith("system.")) continue;

      const count = await db.collection(collectionName).countDocuments();
      await db.collection(collectionName).deleteMany({});
      console.log(`   Deleted ${count} document(s) from collection "${collectionName}"`);
    }

    console.log("\n All database collections have been successfully emptied!");
  } catch (error) {
    console.error("❌ Error clearing database:", error);
    process.exit(1);
  } finally {
    await client.close();
    console.log("🔌 Database connection closed.");
  }
}

clearDatabase();
