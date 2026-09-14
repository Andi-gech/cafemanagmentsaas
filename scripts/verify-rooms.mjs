import { MongoClient } from "mongodb";
import fs from "fs";

const envContent = fs.readFileSync(".env", "utf-8");
let mongoUri = "";
for (const line of envContent.split("\n")) {
  if (line.trim().startsWith("MONGODB_URI=")) {
    mongoUri = line.trim().replace("MONGODB_URI=", "").trim().replace(/^["']|["']$/g, "");
  }
}

async function verify() {
  const client = new MongoClient(mongoUri);
  try {
    await client.connect();
    const db = client.db();
    const rooms = await db.collection("hotel_rooms").find({}).sort({ floor: 1, roomNumber: 1 }).toArray();
    console.log(`\n================ ROOM VERIFICATION ================`);
    console.log(`Total Rooms Seeded: ${rooms.length}`);
    console.log(`====================================================\n`);
    console.table(
      rooms.map((r) => ({
        Room: r.roomNumber,
        Floor: r.floor,
        Type: r.type,
        PriceETB: `${r.pricePerNightETB.toLocaleString()} ETB`,
        Cap: `${r.capacity} guests`,
        Status: r.status,
        Featured: r.featured ? "Yes" : "No",
        Photos: (r.images || []).length,
        AmenitiesCount: (r.amenities || []).length,
      }))
    );
  } finally {
    await client.close();
  }
}

verify().catch(console.error);
