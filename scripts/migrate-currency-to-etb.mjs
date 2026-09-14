/**
 * Migration: Update all subscriptions and invoices from USD to ETB
 * Run with: node scripts/migrate-currency-to-etb.mjs
 */
import { MongoClient } from "mongodb";
import { readFileSync } from "fs";
import { fileURLToPath } from "url";
import path from "path";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// Manually load .env
function loadEnv(filePath) {
  try {
    const content = readFileSync(filePath, "utf-8");
    for (const line of content.split("\n")) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith("#")) continue;
      const idx = trimmed.indexOf("=");
      if (idx < 0) continue;
      const key = trimmed.slice(0, idx).trim();
      const val = trimmed.slice(idx + 1).trim().replace(/^["']|["']$/g, "");
      if (!process.env[key]) process.env[key] = val;
    }
  } catch {}
}
loadEnv(path.join(__dirname, "../.env"));
loadEnv(path.join(__dirname, "../.env.local"));

const MONGO_URI = process.env.MONGODB_URI;
if (!MONGO_URI) {
  console.error("MONGODB_URI not set in .env");
  process.exit(1);
}

async function migrate() {
  const client = new MongoClient(MONGO_URI);
  await client.connect();
  
  const dbName = new URL(MONGO_URI.replace("mongodb+srv://", "https://")).pathname.slice(1).split("?")[0];
  const db = client.db(dbName || "cafeapp1");

  console.log("Connected to MongoDB database:", db.databaseName);

  // 1. Fix subscriptions collection
  const subResult = await db.collection("subscriptions").updateMany(
    { $or: [{ currency: "USD" }, { currency: "$" }, { currency: { $exists: false } }] },
    { $set: { currency: "ETB", updatedAt: new Date() } }
  );
  console.log("Subscriptions: updated", subResult.modifiedCount, "documents");

  // 2. Fix invoices collection  
  const invResult = await db.collection("invoices").updateMany(
    { $or: [{ currency: "USD" }, { currency: "$" }, { currency: { $exists: false } }] },
    { $set: { currency: "ETB", updatedAt: new Date() } }
  );
  console.log("Invoices: updated", invResult.modifiedCount, "documents");

  // 3. Fix chapa_transactions collection
  const txResult = await db.collection("chapa_transactions").updateMany(
    { $or: [{ currency: "USD" }, { currency: "$" }, { currency: { $exists: false } }] },
    { $set: { currency: "ETB", updatedAt: new Date() } }
  );
  console.log("Chapa Transactions: updated", txResult.modifiedCount, "documents");

  // 4. Fix pending_signups collection
  const psResult = await db.collection("pending_signups").updateMany(
    { $or: [{ currency: "USD" }, { currency: "$" }, { currency: { $exists: false } }] },
    { $set: { currency: "ETB" } }
  );
  console.log("Pending Signups: updated", psResult.modifiedCount, "documents");

  // 5. Fix organization metadata
  const orgResult = await db.collection("organization").updateMany(
    { "metadata.currency": { $in: ["USD", "$"] } },
    { $set: { "metadata.currency": "ETB", "metadata.currencySymbol": "ETB " } }
  );
  console.log("Organizations: updated", orgResult.modifiedCount, "documents");

  // 6. Show current subscriptions
  const subs = await db.collection("subscriptions").find({}, { projection: { plan: 1, currency: 1, _id: 0 } }).toArray();
  console.log("\nCurrent subscriptions after migration:");
  subs.forEach(s => console.log("  plan=" + s.plan + " | currency=" + s.currency));

  await client.close();
  console.log("\nMigration complete! All currencies set to ETB.");
}

migrate().catch(err => {
  console.error("Migration failed:", err);
  process.exit(1);
});
