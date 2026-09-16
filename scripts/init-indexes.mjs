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

async function initIndexes() {
  console.log("⏳ Connecting to MongoDB Atlas...");
  const client = new MongoClient(mongoUri);

  try {
    await client.connect();
    const db = client.db();
    console.log(`✅ Connected to database: "${db.databaseName}"\n`);

    // Helper to safely apply index
    async function applyIndex(colName, spec, options = {}) {
      try {
        const col = db.collection(colName);
        const name = await col.createIndex(spec, options);
        console.log(`  ✓ [${colName}] Index created: ${name}`);
      } catch (err) {
        if (err.code === 85 || err.codeName === "IndexOptionsConflict") {
          console.log(`  ℹ️ [${colName}] Index already exists with equivalent options.`);
        } else if (err.code === 11000) {
          console.warn(`  ⚠️ [${colName}] Duplicate key error on ${JSON.stringify(spec)}: ${err.message}`);
        } else {
          console.error(`  ❌ [${colName}] Failed to create index on ${JSON.stringify(spec)}:`, err.message);
        }
      }
    }

    console.log("1️⃣ Applying Tenant & Organization Indexes...");
    await applyIndex("organization", { slug: 1 }, { unique: true, sparse: true, name: "unique_org_slug" });
    await applyIndex("organization", { id: 1 }, { unique: true, sparse: true, name: "unique_org_id" });

    console.log("\n2️⃣ Applying Membership & Seat Allocation Indexes...");
    await applyIndex("member", { userId: 1, organizationId: 1 }, { unique: true, name: "unique_user_org_member" });
    await applyIndex("member", { organizationId: 1, role: 1 }, { name: "idx_member_org_role" });

    console.log("\n3️⃣ Applying Invitation & Auto-Purge TTL Indexes...");
    await applyIndex("invitation", { expiresAt: 1 }, { expireAfterSeconds: 0, name: "ttl_invitation_expiry" });
    await applyIndex("invitation", { organizationId: 1, status: 1 }, { name: "idx_invitation_org_status" });
    await applyIndex("invitation", { email: 1, status: 1 }, { name: "idx_invitation_email_status" });

    console.log("\n4️⃣ Applying Subscription Integrity Indexes...");
    await applyIndex("subscriptions", { organizationId: 1 }, { unique: true, name: "unique_org_subscription" });
    await applyIndex("subscriptions", { userId: 1 }, { name: "idx_subscription_user" });

    console.log("\n5️⃣ Applying Core Auth Indexes...");
    await applyIndex("user", { email: 1 }, { unique: true, name: "unique_user_email" });
    await applyIndex("session", { token: 1 }, { unique: true, name: "unique_session_token" });
    await applyIndex("session", { expiresAt: 1 }, { expireAfterSeconds: 0, name: "ttl_session_expiry" });

    console.log("\n6️⃣ Applying Menu Items Indexes...");
    await applyIndex("menu_items", { organizationId: 1, inStock: 1, category: 1 }, { name: "idx_menu_org_stock_cat" });
    await applyIndex("menu_items", { organizationId: 1, sortOrder: 1 }, { name: "idx_menu_org_sort" });
    await applyIndex("menu_items", { organizationId: 1, id: 1 }, { name: "idx_menu_org_id" });

    console.log("\n7️⃣ Applying Orders & KDS Indexes...");
    await applyIndex("orders", { organizationId: 1, status: 1, createdAt: -1 }, { name: "idx_orders_org_status_date" });
    await applyIndex("orders", { organizationId: 1, tableId: 1, status: 1 }, { name: "idx_orders_org_table_status" });
    await applyIndex("orders", { organizationId: 1, orderNumber: 1 }, { name: "idx_orders_org_number" });
    await applyIndex("orders", { organizationId: 1, id: 1 }, { name: "idx_orders_org_id" });

    console.log("\n8️⃣ Applying Hotel Rooms & Settings Indexes...");
    await applyIndex("hotel_rooms", { organizationId: 1, status: 1 }, { name: "idx_rooms_org_status" });
    await applyIndex("hotel_rooms", { organizationId: 1, roomNumber: 1 }, { name: "idx_rooms_org_number" });
    await applyIndex("hotel_rooms", { organizationId: 1, id: 1 }, { name: "idx_rooms_org_id" });
    await applyIndex("hotel_settings", { organizationId: 1 }, { unique: true, name: "unique_hotel_settings_org" });

    console.log("\n9️⃣ Applying Room Holds & Bookings Indexes...");
    await applyIndex("room_holds", { expiresAt: 1 }, { expireAfterSeconds: 0, name: "ttl_room_hold_expiry" });
    await applyIndex("room_holds", { roomId: 1, expiresAt: 1 }, { name: "idx_room_holds_room_expiry" });
    await applyIndex("room_holds", { organizationId: 1, holdToken: 1 }, { name: "idx_room_holds_token" });
    await applyIndex("room_bookings", { organizationId: 1, status: 1, checkIn: 1 }, { name: "idx_bookings_org_status_dates" });
    await applyIndex("room_bookings", { roomId: 1, status: 1, checkIn: 1, checkOut: 1 }, { name: "idx_bookings_room_status_dates" });
    await applyIndex("room_bookings", { organizationId: 1, id: 1 }, { name: "idx_bookings_org_id" });

    console.log("\n🔟 Applying Tables & Service Calls Indexes...");
    await applyIndex("tables", { organizationId: 1, tableNumber: 1 }, { name: "idx_tables_org_number" });
    await applyIndex("tables", { organizationId: 1, id: 1 }, { name: "idx_tables_org_id" });
    await applyIndex("service_calls", { organizationId: 1, status: 1, createdAt: -1 }, { name: "idx_service_org_status_date" });

    console.log("\n1️⃣1️⃣ Applying Inventory Indexes...");
    await applyIndex("inventory_items", { organizationId: 1, category: 1, name: 1 }, { name: "idx_inventory_org_cat_name" });
    await applyIndex("inventory_items", { organizationId: 1, id: 1 }, { name: "idx_inventory_org_id" });
    await applyIndex("inventory_damages", { organizationId: 1, date: -1 }, { name: "idx_damages_org_date" });
    await applyIndex("inventory_closings", { organizationId: 1, date: -1 }, { name: "idx_closings_org_date" });

    console.log("\n1️⃣2️⃣ Applying Chapa Payment Gateway Indexes...");
    await applyIndex("chapa_transactions", { txRef: 1 }, { unique: true, name: "unique_chapa_tx_ref" });
    await applyIndex("chapa_transactions", { organizationId: 1, createdAt: -1 }, { name: "idx_chapa_org_date" });

    console.log("\n1️⃣3️⃣ Applying System & User Activity Logs Indexes...");
    await applyIndex("system_activity_logs", { timestamp: -1 }, { name: "idx_syslog_timestamp" });
    await applyIndex("system_activity_logs", { userId: 1, timestamp: -1 }, { name: "idx_syslog_user_time" });
    await applyIndex("system_activity_logs", { organizationId: 1, timestamp: -1 }, { name: "idx_syslog_org_time" });
    await applyIndex("system_activity_logs", { module: 1, timestamp: -1 }, { name: "idx_syslog_module_time" });
    await applyIndex("system_activity_logs", { status: 1, timestamp: -1 }, { name: "idx_syslog_status_time" });
    await applyIndex("system_activity_logs", { action: 1 }, { name: "idx_syslog_action" });

    console.log("\n1️⃣4️⃣ Applying Events & RSVP Indexes...");
    await applyIndex("events", { organizationId: 1, startDate: 1 }, { name: "idx_events_org_date" });
    await applyIndex("events", { slug: 1 }, { unique: true, sparse: true, name: "unique_event_slug" });
    await applyIndex("event_rsvps", { eventId: 1, createdAt: -1 }, { name: "idx_rsvps_event_created" });
    await applyIndex("event_rsvps", { confirmationCode: 1 }, { unique: true, sparse: true, name: "unique_rsvp_confirmation" });

    console.log("\n1️⃣5️⃣ Applying Lucky Spin & Gamification Indexes...");
    await applyIndex("lucky_spin_codes", { organizationId: 1, createdAt: -1 }, { name: "idx_spin_codes_org_date" });
    await applyIndex("lucky_spin_codes", { code: 1 }, { unique: true, sparse: true, name: "unique_spin_code" });
    await applyIndex("lucky_spin_claims", { organizationId: 1, createdAt: -1 }, { name: "idx_spin_claims_org_date" });
    await applyIndex("lucky_spin_claims", { claimCode: 1 }, { unique: true, sparse: true, name: "unique_spin_claim_code" });

    console.log("\n✨ Database indexing completed successfully! All critical paths are now indexed.");
  } catch (err) {
    console.error("Fatal error creating indexes:", err);
    process.exit(1);
  } finally {
    await client.close();
  }
}

initIndexes().catch(console.error);
