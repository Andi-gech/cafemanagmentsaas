import { MongoClient } from "mongodb";
import fs from "fs";

const envContent = fs.readFileSync(".env", "utf-8");
let mongoUri = "";
for (const line of envContent.split("\n")) {
  if (line.trim().startsWith("MONGODB_URI=")) {
    mongoUri = line.trim().replace("MONGODB_URI=", "").trim().replace(/^["']|["']$/g, "");
  }
}

async function enableHotelPlan() {
  const client = new MongoClient(mongoUri);
  await client.connect();
  const db = client.db();

  const org = await db.collection("organization").findOne({});
  if (org) {
    const orgId = String(org.id || org._id);
    console.log(`Enabling hotel plan for organization: ${org.name || org.slug} (${orgId})...`);

    // Update organization plan to hotel
    await db.collection("organization").updateOne(
      { _id: org._id },
      {
        $set: {
          plan: "hotel",
          planTier: "hotel",
          "metadata.planTier": "hotel",
          "metadata.hasRooms": true,
        },
      }
    );

    // Ensure hotel_settings has hasRooms: true
    await db.collection("hotel_settings").updateOne(
      { organizationId: orgId },
      {
        $set: {
          organizationId: orgId,
          hasRooms: true,
          hotelName: org.name ? `${org.name} & Grand Suites` : "Grand Ethiopian Lodge & Suites",
          holdMinutes: 15,
          telebirrMerchantNumber: "0911223344",
          cbeAccountNumber: "1000123456789",
          updatedAt: new Date(),
        },
      },
      { upsert: true }
    );

    console.log("Hotel lodging plan successfully unlocked and active for organization!");
  }

  await client.close();
}

enableHotelPlan().catch(console.error);
