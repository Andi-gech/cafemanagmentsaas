import { getDb } from "@/lib/mongodb";
import { ObjectId } from "mongodb";
import { randomUUID } from "crypto";
import { HotelRoom, RoomType } from "./rooms";

export interface SampleRoomDefinition {
  roomNumber: string;
  floor: number;
  type: RoomType;
  pricePerNightETB: number;
  capacity: number;
  amenities: string[];
  images: string[];
  descriptionEn: string;
  descriptionAm: string;
  featured: boolean;
}

export const SAMPLE_HOTEL_ROOMS: SampleRoomDefinition[] = [
  // 1. VIP-101 (EXECUTIVE - Fl 5, 8,500 ETB, 4 Guests)
  {
    roomNumber: "VIP-101",
    floor: 5,
    type: "EXECUTIVE",
    pricePerNightETB: 8500,
    capacity: 4,
    amenities: [
      "King Master Bed",
      "Panoramic Skyline Terrace",
      "Private Jacuzzi Tub",
      "Dedicated 24/7 Butler",
      "Executive Boardroom Desk",
      "Ultra-Fast WiFi (100Mbps)",
      "Complimentary Ethiopian Coffee Ceremony",
      "Luxury Bathrobes & Slippers",
    ],
    images: [
      "https://images.unsplash.com/photo-1582719478250-c89cae4dc85b?w=1000&q=80",
      "https://images.unsplash.com/photo-1618773928121-c32242e63f39?w=1000&q=80",
    ],
    descriptionEn: "The pinnacle of Addis luxury. Expansive presidential suite offering panoramic mountain and skyline views, marble ensuite jacuzzi, private dining salon, bespoke Ethiopian coffee ceremony, and round-the-clock butler service.",
    descriptionAm: "የላቀ የቅንጦት ፕሬዝዳንሻል ስዊት። የአዲስ አበባን የሰማይ ጠርዝ እና የተራራ እይታ፣ እብነ-በረድ ጃኩዚ፣ የተለየ ሳሎን፣ ባህላዊ የቡና ማፍያ ስነ-ስርዓት እና የ24 ሰዓት የግል አስተናጋጅ አገልግሎት የያዘ።",
    featured: true,
  },

  // 2. VIP-102 (EXECUTIVE - Fl 5, 7,200 ETB, 3 Guests)
  {
    roomNumber: "VIP-102",
    floor: 5,
    type: "EXECUTIVE",
    pricePerNightETB: 7200,
    capacity: 3,
    amenities: [
      "King Canopy Bed",
      "Private Sunset Balcony",
      "Marble Ensuite Soaking Tub",
      "Complimentary High-Speed WiFi",
      "Espresso & Jebena Bar",
      "Smart 4K TV & Soundbar",
      "Personal Safe",
    ],
    images: [
      "https://images.unsplash.com/photo-1590490360182-c33d57733427?w=1000&q=80",
      "https://images.unsplash.com/photo-1631049307264-da0ec9d70304?w=1000&q=80",
    ],
    descriptionEn: "Refined diplomatic suite tailored for high-profile travelers and discerning couples. Includes a private sunset balcony, deep soaking marble tub, and bespoke Jebena coffee service.",
    descriptionAm: "ለዲፕሎማቶችና ለክቡራን እንግዶች የተዘጋጀ ልዩ ስዊት። ምቹ የፀሐይ መጥለቂያ ሰገነት፣ ጥልቅ የድንጋይ መታጠቢያ፣ ፈጣን ዋይፋይ እና የጀበና ቡና ማስተናገጃ ያለው።",
    featured: true,
  },

  // 3. Room 401 (SUITE - Fl 4, 5,600 ETB, 3 Guests)
  {
    roomNumber: "401",
    floor: 4,
    type: "SUITE",
    pricePerNightETB: 5600,
    capacity: 3,
    amenities: [
      "King Bed",
      "Private Living Salon",
      "Highland Panoramic View",
      "Smart TV 55\"",
      "Rain Shower",
      "Workstation & Fiber WiFi",
      "Mini Bar",
    ],
    images: [
      "https://images.unsplash.com/photo-1578683010236-d716f9a3f461?w=1000&q=80",
      "https://images.unsplash.com/photo-1591088398332-8a7791972843?w=1000&q=80",
    ],
    descriptionEn: "Fourth-floor corner suite with breathtaking panoramic highland horizons, separate relaxing lounge with plush sofas, rain shower, and ergonomic work hub.",
    descriptionAm: "በ4ኛ ፎቅ ላይ የሚገኝ፣ የተፈጥሮ ተራራዎች ውብ እይታ ያለው ሰፊ ስዊት። የተለየ የሳሎን መቀመጫ፣ ምቹ የስራ ጠረጴዛ እና ትኩስ የዝናብ ሻወር የተሟላለት።",
    featured: true,
  },

  // 4. Room 405 (SUITE - Fl 4, 4,800 ETB, 2 Guests)
  {
    roomNumber: "405",
    floor: 4,
    type: "SUITE",
    pricePerNightETB: 4800,
    capacity: 2,
    amenities: [
      "King Bed",
      "Dedicated Work Office Desk",
      "Ultra-Fast Fiber Internet",
      "Nespresso & Traditional Tea Bar",
      "Smart 4K TV",
      "Acoustic Isolation",
    ],
    images: [
      "https://images.unsplash.com/photo-1611892440504-42a792e24d32?w=1000&q=80",
      "https://images.unsplash.com/photo-1595576508898-0ad5c879a061?w=1000&q=80",
    ],
    descriptionEn: "Designed for business executives and international consultants. Features acoustic sound-dampening windows, ergonomic Herman Miller-style desk, fiber connectivity, and premium refreshments.",
    descriptionAm: "ለነጋዴዎችና ለአለም አቀፍ ተጓዦች ተስማሚ የሆነ ጸጥታ የሰፈነበት ኤክስኪዩቲቭ ስዊት። ergonomic የስራ ወንበር፣ አስተማማኝ ፋይበር ኢንተርኔት እና ፕሪሚየም ሻይና ቡና።",
    featured: true,
  },

  // 5. Room 108 (SUITE - Fl 1, 4,500 ETB, 4 Guests)
  {
    roomNumber: "108",
    floor: 1,
    type: "SUITE",
    pricePerNightETB: 4500,
    capacity: 4,
    amenities: [
      "1 King Bed + 2 Twin Beds",
      "Connecting Family Living Area",
      "Two Full Ensuite Bathrooms",
      "Smart TV with Kids Channels",
      "Mini Fridge & Microwave",
      "Safe Box",
    ],
    images: [
      "https://images.unsplash.com/photo-1595526114035-0d45ed16cfbf?w=1000&q=80",
      "https://images.unsplash.com/photo-1505693416388-ac5ce068fe85?w=1000&q=80",
    ],
    descriptionEn: "Generously proportioned family suite featuring interconnected sleeping zones, two full bathrooms, mini-kitchenette, and direct garden access for children and families.",
    descriptionAm: "ለቤተሰብ የሚሆን ሰፊና ምቹ ስዊት፤ አንድ ኪንግ እና ሁለት ነጠላ አልጋዎች፣ ሁለት ሙሉ መታጠቢያ ቤቶች፣ ማይክሮዌቭ እና ወደ አትክልት ስፍራ መውጫ ያለው።",
    featured: false,
  },

  // 6. Room 110 (SUITE - Fl 1, 4,200 ETB, 2 Guests)
  {
    roomNumber: "110",
    floor: 1,
    type: "SUITE",
    pricePerNightETB: 4200,
    capacity: 2,
    amenities: [
      "King Bed",
      "Open Plan Studio Lounge",
      "Private Garden Patio",
      "High-Speed WiFi",
      "Tea & Herbal Infusion Set",
      "Smart TV",
    ],
    images: [
      "https://images.unsplash.com/photo-1590490359683-658d3d23f972?w=1000&q=80",
      "https://images.unsplash.com/photo-1566665797739-1674de7a421a?w=1000&q=80",
    ],
    descriptionEn: "Ground floor garden studio suite with step-out private patio surrounded by indigenous Ethiopian flora, open-concept living area, and serene quietude.",
    descriptionAm: "በመሬት ወለል ላይ የሚገኝ፣ ወደ ውብ አረንጓዴ አትክልት ስፍራ መውጫ በረንዳ ያለው፣ ጸጥታ የሰፈነበት ዘመናዊ ስቱዲዮ ስዊት።",
    featured: false,
  },

  // 7. Room 302 (SUITE - Fl 3, 3,800 ETB, 3 Guests)
  {
    roomNumber: "302",
    floor: 3,
    type: "SUITE",
    pricePerNightETB: 3800,
    capacity: 3,
    amenities: [
      "King Bed",
      "Private Lounge",
      "High-Speed WiFi",
      "Mini Bar",
      "Rain Shower",
      "Work Desk",
      "Smart TV",
    ],
    images: [
      "https://images.unsplash.com/photo-1631049307264-da0ec9d70304?w=1000&q=80",
      "https://images.unsplash.com/photo-1590490360182-c33d57733427?w=1000&q=80",
    ],
    descriptionEn: "Spacious executive suite with plush king-sized bed, dedicated workspace, artisanal coffee station, and soothing rain shower.",
    descriptionAm: "ሰፊ የስራ ጠረጴዛ፣ የቡና ማፍያ፣ ለስላሳ ኪንግ አልጋ እና ውብ የሳሎን መቀመጫ ያለው ኤግዚክዩቲቭ ስዊት።",
    featured: true,
  },

  // 8. Room 301 (DELUXE - Fl 3, 3,400 ETB, 2 Guests)
  {
    roomNumber: "301",
    floor: 3,
    type: "DELUXE",
    pricePerNightETB: 3400,
    capacity: 2,
    amenities: [
      "King Pillowtop Bed",
      "Furnished Sunset Terrace",
      "Rain Shower",
      "High-Speed WiFi",
      "Smart TV 50\"",
      "Espresso Machine",
      "Bathrobes",
    ],
    images: [
      "https://images.unsplash.com/photo-1566665797739-1674de7a421a?w=1000&q=80",
      "https://images.unsplash.com/photo-1618773928121-c32242e63f39?w=1000&q=80",
    ],
    descriptionEn: "Premium deluxe terrace room on the 3rd floor offering unobstructed sunset panoramas, plush pillow-top king mattress, and upscale rain shower ensuite.",
    descriptionAm: "በ3ኛ ፎቅ ላይ የሚገኝ ውብ የፀሐይ መጥለቂያ በረንዳ ያለው ዴሉክስ ኪንግ ክፍል፤ እጅግ ምቹ አልጋ እና ዘመናዊ የዝናብ ሻወር የያዘ።",
    featured: false,
  },

  // 9. Room 305 (DELUXE - Fl 3, 3,100 ETB, 2 Guests)
  {
    roomNumber: "305",
    floor: 3,
    type: "DELUXE",
    pricePerNightETB: 3100,
    capacity: 2,
    amenities: [
      "King Bed",
      "Highland Mountain View",
      "High-Speed WiFi",
      "Smart TV",
      "Hot Rain Shower",
      "Climate Control AC",
    ],
    images: [
      "https://images.unsplash.com/photo-1595576508898-0ad5c879a061?w=1000&q=80",
      "https://images.unsplash.com/photo-1591088398332-8a7791972843?w=1000&q=80",
    ],
    descriptionEn: "Quiet highland view sanctuary overlooking morning mist hills. Equipped with climate-controlled AC, smart streaming entertainment, and deep sleep acoustic insulation.",
    descriptionAm: "የተራራ እይታና ንጹህ አየር ያለው፣ በኤሲ የታገዘ፣ ጸጥታ የሰፈነበት እና ለመኝታ እጅግ ምቹ የሆነ ዴሉክስ ክፍልዎ።",
    featured: false,
  },

  // 10. Room 310 (DELUXE - Fl 3, 2,900 ETB, 2 Guests)
  {
    roomNumber: "310",
    floor: 3,
    type: "DELUXE",
    pricePerNightETB: 2900,
    capacity: 2,
    amenities: [
      "Queen Bed",
      "Corner Double Windows",
      "Natural Sunlit Lounge",
      "High-Speed WiFi",
      "Work Table",
      "Tea/Coffee Kettle",
    ],
    images: [
      "https://images.unsplash.com/photo-1611892440504-42a792e24d32?w=1000&q=80",
      "https://images.unsplash.com/photo-1566665797739-1674de7a421a?w=1000&q=80",
    ],
    descriptionEn: "Sunny corner deluxe room featuring dual-aspect windows, natural timber finishes, dedicated laptop desk, and freshly roasted Ethiopian coffee supplies.",
    descriptionAm: "ሁለት መስኮቶች ያሉት ብርሃን አዘል የኮርነር ዴሉክስ ክፍል፤ ለስራ ምቹ ጠረጴዛና ትኩስ የሀገር ውስጥ ቡና ማፍያ የያዘ።",
    featured: false,
  },

  // 11. Room 205 (DELUXE - Fl 2, 2,600 ETB, 2 Guests)
  {
    roomNumber: "205",
    floor: 2,
    type: "DELUXE",
    pricePerNightETB: 2600,
    capacity: 2,
    amenities: [
      "Queen Bed",
      "Highland Mountain View",
      "High-Speed WiFi",
      "Smart TV",
      "Hot Shower",
      "Air Conditioning",
    ],
    images: [
      "https://images.unsplash.com/photo-1566665797739-1674de7a421a?w=1000&q=80",
      "https://images.unsplash.com/photo-1595576508898-0ad5c879a061?w=1000&q=80",
    ],
    descriptionEn: "Deluxe double room designed for comfort and tranquility with highland landscape views, premium bedding, and ambient acoustic isolation.",
    descriptionAm: "የተፈጥሮ ተራራ እይታ ያለው፣ ጸጥታ የሰፈነበት፣ ምቹ የንግስት አልጋ እና የተሟላ መታጠቢያ የያዘ ዴሉክስ ክፍልዎ።",
    featured: false,
  },

  // 12. Room 104 (TWIN - Fl 1, 2,450 ETB, 2 Guests)
  {
    roomNumber: "104",
    floor: 1,
    type: "TWIN",
    pricePerNightETB: 2450,
    capacity: 2,
    amenities: [
      "2 Single Orthopedic Beds",
      "Garden View",
      "Fiber WiFi",
      "Smart TV 43\"",
      "Hot Rain Shower",
      "Luggage Storage Rack",
    ],
    images: [
      "https://images.unsplash.com/photo-1595526114035-0d45ed16cfbf?w=1000&q=80",
      "https://images.unsplash.com/photo-1505693416388-ac5ce068fe85?w=1000&q=80",
    ],
    descriptionEn: "Comfortable twin room overlooking lush garden greenery. Features twin orthopedic mattresses, ample suitcase storage, and sparkling clean ensuite shower.",
    descriptionAm: "ወደ አትክልት ስፍራ የሚመለከቱ ሁለት ነጠላ ኦርቶፔዲክ አልጋዎች፣ የሻንጣ ማስቀመጫ እና ንጹህ የሻወር መታጠቢያ ያለው መንትያ ክፍልዎ።",
    featured: false,
  },

  // 13. Room 101 (TWIN - Fl 1, 2,300 ETB, 2 Guests)
  {
    roomNumber: "101",
    floor: 1,
    type: "TWIN",
    pricePerNightETB: 2300,
    capacity: 2,
    amenities: [
      "2 Twin Beds",
      "High-Speed WiFi",
      "Smart TV",
      "Ensuite Hot Shower",
      "Work Desk",
      "Daily Housekeeping",
    ],
    images: [
      "https://images.unsplash.com/photo-1505693416388-ac5ce068fe85?w=1000&q=80",
      "https://images.unsplash.com/photo-1595526114035-0d45ed16cfbf?w=1000&q=80",
    ],
    descriptionEn: "Classic twin guest room ideal for traveling colleagues or friends. Includes dual beds, strong high-speed internet for remote work, and daily turndown service.",
    descriptionAm: "ለስራ ባልደረቦች ወይም ለጉዞ ጓደኛሞች ተስማሚ የሆኑ ሁለት ነጠላ አልጋዎች፣ ፈጣን ኢንተርኔት እና የእለት ተእለት የጽዳት አገልግሎት።",
    featured: false,
  },

  // 14. Room 201 (STANDARD - Fl 2, 2,200 ETB, 2 Guests)
  {
    roomNumber: "201",
    floor: 2,
    type: "STANDARD",
    pricePerNightETB: 2200,
    capacity: 2,
    amenities: [
      "King Bed",
      "City Street View",
      "High-Speed WiFi",
      "Smart TV 40\"",
      "Hot Shower",
      "Wardrobe & Safe",
    ],
    images: [
      "https://images.unsplash.com/photo-1590490359683-658d3d23f972?w=1000&q=80",
      "https://images.unsplash.com/photo-1578683010236-d716f9a3f461?w=1000&q=80",
    ],
    descriptionEn: "Upgraded standard king room offering a comfortable king mattress, smart flat-screen TV, continuous hot water shower, and reliable fiber WiFi.",
    descriptionAm: "ምቹ ኪንግ አልጋ፣ ዘመናዊ ስማርት ቲቪ፣ አስተማማኝ ትኩስ ውሀ ሻወር እና ፈጣን ኢንተርኔት ያለው መደበኛ ክፍልዎ።",
    featured: false,
  },

  // 15. Room 208 (STANDARD - Fl 2, 1,850 ETB, 2 Guests)
  {
    roomNumber: "208",
    floor: 2,
    type: "STANDARD",
    pricePerNightETB: 1850,
    capacity: 2,
    amenities: [
      "Queen Bed",
      "High-Speed WiFi",
      "Smart TV",
      "Hot Rain Shower",
      "Daily Housekeeping",
      "Complimentary Bottled Water",
    ],
    images: [
      "https://images.unsplash.com/photo-1578683010236-d716f9a3f461?w=1000&q=80",
      "https://images.unsplash.com/photo-1590490359683-658d3d23f972?w=1000&q=80",
    ],
    descriptionEn: "Crisp and cozy standard room designed for restful overnight lodging in Ethiopia. Features queen bed, hot shower, complimentary mineral water, and room service access.",
    descriptionAm: "ንጹህና ጸጥ ያለ መደበኛ የንግስት ክፍል፤ ትኩስ ገላ መታጠቢያ፣ የታሸገ ውሃ እና የክፍል ምግብ አገልግሎት ማዘዣ የተመቻቸለት።",
    featured: false,
  },
];

/**
 * Seed sample hotel rooms for an organization
 */
export async function seedSampleHotelRooms(
  organizationId: string,
  options?: { clearExisting?: boolean }
): Promise<HotelRoom[]> {
  const db = await getDb();
  const orgQuery = {
    $or: [
      { organizationId },
      ...(ObjectId.isValid(organizationId) ? [{ organizationId: new ObjectId(organizationId) }] : []),
    ],
  };

  if (options?.clearExisting) {
    await db.collection("hotel_rooms").deleteMany(orgQuery);
  }

  const now = new Date();
  const docs: any[] = SAMPLE_HOTEL_ROOMS.map((r, index) => {
    const id = `rm_${randomUUID()}`;
    return {
      _id: id,
      id,
      organizationId,
      roomNumber: r.roomNumber,
      floor: r.floor,
      type: r.type,
      pricePerNightETB: r.pricePerNightETB,
      capacity: r.capacity,
      status: "AVAILABLE",
      currentStay: null,
      amenities: r.amenities,
      images: r.images,
      descriptionEn: r.descriptionEn,
      descriptionAm: r.descriptionAm,
      featured: r.featured,
      createdAt: new Date(now.getTime() + index * 1000),
      updatedAt: new Date(now.getTime() + index * 1000),
    };
  });

  await db.collection("hotel_rooms").insertMany(docs);

  // Also ensure hotel_settings has hasRooms: true
  await db.collection("hotel_settings").updateOne(
    { organizationId },
    {
      $set: {
        organizationId,
        hasRooms: true,
        holdMinutes: 15,
        updatedAt: now,
      },
    },
    { upsert: true }
  );

  return docs.map((doc) => ({
    id: doc.id,
    organizationId: doc.organizationId,
    roomNumber: doc.roomNumber,
    floor: doc.floor,
    type: doc.type,
    pricePerNightETB: doc.pricePerNightETB,
    capacity: doc.capacity,
    status: doc.status,
    currentStay: null,
    amenities: doc.amenities,
    images: doc.images,
    descriptionEn: doc.descriptionEn,
    descriptionAm: doc.descriptionAm,
    featured: doc.featured,
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
  }));
}
