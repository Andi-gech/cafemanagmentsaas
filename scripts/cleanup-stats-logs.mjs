import { MongoClient } from "mongodb";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const envPath = path.resolve(__dirname, "../.env");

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

async function cleanLogs() {
  const client = new MongoClient(mongoUri);
  await client.connect();
  const db = client.db();
  const col = db.collection("system_activity_logs");

  // Delete all GET_ADMIN_SYSTEM-LOGS_STATS and self-referential log viewing entries
  const res = await col.deleteMany({
    $or: [
      { action: "GET_ADMIN_SYSTEM-LOGS_STATS" },
      { path: "/api/admin/system-logs/stats" },
      { action: "GET_ADMIN_SYSTEM-LOGS", method: "GET" }
    ]
  });

  console.log(`Deleted ${res.deletedCount} self-referencing system log entries.`);

  const remaining = await col.countDocuments();
  console.log(`Remaining logs in system_activity_logs: ${remaining}`);

  await client.close();
}

cleanLogs().catch(console.error);
