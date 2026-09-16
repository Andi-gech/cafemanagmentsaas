export type EventStatus = "DRAFT" | "PUBLISHED" | "COMPLETED" | "CANCELLED";
export type RsvpStatus = "CONFIRMED" | "CHECKED_IN" | "CANCELLED";

export interface EventItem {
  id: string;
  organizationId: string;
  organizationSlug: string;
  title: string;
  titleAm?: string;
  slug: string;
  description: string;
  descriptionAm?: string;
  posterUrl: string;
  category: "LIVE_MUSIC" | "CULTURAL_NIGHT" | "TASTING_DINNER" | "COFFEE_CEREMONY" | "PARTY" | "HOLIDAY" | "OTHER";
  startDate: Date | string;
  endDate?: Date | string;
  location: string;
  capacity?: number; // 0 or undefined for unlimited
  currentRsvpCount: number;
  rsvpCutoffDate?: Date | string;
  priceETB?: number; // 0 for free
  isCoverChargePaidAtDoor?: boolean;
  dressCode?: string;
  status: EventStatus;
  organizerContact?: {
    name?: string;
    phone?: string;
    email?: string;
  };
  createdAt: Date | string;
  updatedAt: Date | string;
}

export interface EventRsvp {
  id: string;
  eventId: string;
  eventSlug: string;
  organizationId: string;
  organizationSlug: string;
  guestName: string;
  guestPhone: string;
  guestEmail?: string;
  partySize: number;
  specialNotes?: string;
  confirmationCode: string;
  status: RsvpStatus;
  checkedInAt?: Date | string;
  clientIp?: string;
  createdAt: Date | string;
  updatedAt: Date | string;
}

export interface CreateEventInput {
  organizationId: string;
  organizationSlug: string;
  title: string;
  titleAm?: string;
  description: string;
  descriptionAm?: string;
  posterUrl: string;
  category?: EventItem["category"];
  startDate: string | Date;
  endDate?: string | Date;
  location: string;
  capacity?: number;
  priceETB?: number;
  isCoverChargePaidAtDoor?: boolean;
  dressCode?: string;
  status?: EventStatus;
  organizerContact?: {
    name?: string;
    phone?: string;
    email?: string;
  };
}

export interface SubmitRsvpInput {
  eventId: string;
  eventSlug: string;
  organizationId: string;
  organizationSlug: string;
  guestName: string;
  guestPhone: string;
  guestEmail?: string;
  partySize: number;
  specialNotes?: string;
  clientIp?: string;
}

// Curated Ethiopian & Hospitality Event Poster Presets
export const EVENT_POSTER_PRESETS = [
  {
    id: "ethio-jazz",
    nameEn: "Addis Live Ethio-Jazz Night",
    nameAm: "የቀጥታ ኢትዮ-ጃዝ ምሽት",
    category: "LIVE_MUSIC" as const,
    posterUrl: "https://images.unsplash.com/photo-1511192336575-5a79af67a629?w=1200&q=80",
    suggestedDress: "Smart Casual / Evening",
    suggestedDescEn: "Immerse yourself in an enchanting evening of classic Addis Ethio-Jazz, live saxophone grooves, and artisan cocktails.",
    suggestedDescAm: "በሚያምር የቀጥታ ኢትዮ-ጃዝ ሙዚቃ፣ ሳክሶፎን እና ልዩ መጠጦች የታጀበ የማይረሳ ምሽት ያሳልፉ።",
  },
  {
    id: "coffee-ceremony",
    nameEn: "Traditional Ethiopian Coffee Ceremony",
    nameAm: "ባህላዊ የቡና ማፍላት ሥነ-ሥርዓት",
    category: "COFFEE_CEREMONY" as const,
    posterUrl: "https://images.unsplash.com/photo-1541832676-9b763b0239ab?w=1200&q=80",
    suggestedDress: "Traditional Ethiopian / Casual",
    suggestedDescEn: "Experience the timeless cultural ritual of freshly roasted Ethiopian highland coffee, burning frankincense, and traditional popcorn snack.",
    suggestedDescAm: "የተቆላ ቡና መዓዛ፣ እጣን እና ፈንድሻ በታጀበ ባህላዊ የኢትዮጵያ ቡና ሥነ-ሥርዓት ተጋብዘዋል።",
  },
  {
    id: "tasting-dinner",
    nameEn: "Chef's Table Tasting & Wine Pairing",
    nameAm: "የሼፍ ልዩ የቅምሻ ድግስ",
    category: "TASTING_DINNER" as const,
    posterUrl: "https://images.unsplash.com/photo-1544025162-d76694265947?w=1200&q=80",
    suggestedDress: "Elegant / Cocktail",
    suggestedDescEn: "A 5-course culinary exploration pairing modern Ethiopian gastronomy with curated Tej and international vintage wines.",
    suggestedDescAm: "የተመረጡ 5 ዓይነት ምግቦች ከባህላዊ ጠጅ እና ወይኖች ጋር የቀረቡበት የሼፍ ልዩ ድግስ።",
  },
  {
    id: "cultural-night",
    nameEn: "Cultural Folklore & Dance Showcase",
    nameAm: "የባህል ውዝዋዜ እና የሙዚቃ ድግስ",
    category: "CULTURAL_NIGHT" as const,
    posterUrl: "https://images.unsplash.com/photo-1514432324607-a09d9b4aefdd?w=1200&q=80",
    suggestedDress: "Traditional Habesha Attire",
    suggestedDescEn: "Celebration of rich Ethiopian heritage with live Kirar, Masinqo, and folkloric dance performances spanning diverse regions.",
    suggestedDescAm: "የክራር፣ ማሲንቆ እና የብሔረሰቦች ባህላዊ ውዝዋዜ የቀረበበት ደማቅ የቅርስ ምሽት።",
  },
  {
    id: "weekend-bbq",
    nameEn: "Weekend Sizzling Tibs & BBQ Festival",
    nameAm: "የሳምንቱ መጨረሻ የጥብስ ፌስቲቫል",
    category: "PARTY" as const,
    posterUrl: "https://images.unsplash.com/photo-1555939594-58d7cb561ad1?w=1200&q=80",
    suggestedDress: "Casual",
    suggestedDescEn: "Outdoor garden grill festival featuring clay-pot Tibs, charcoal-grilled cuts, draft beers, and energetic DJ sets.",
    suggestedDescAm: "በሸክላ ጥብስ፣ በከሰል የተጠበሱ ስጋዎች፣ የቀዘቀዘ ቢራ እና ደማቅ ሙዚቃ የታጀበ የውጪ ግቢ ድግስ።",
  },
  {
    id: "holiday-feast",
    nameEn: "Holiday Feast & Celebration Gala",
    nameAm: "የበዓል ድግስ እና የደስታ ምሽት",
    category: "HOLIDAY" as const,
    posterUrl: "https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?w=1200&q=80",
    suggestedDress: "Festive Attire",
    suggestedDescEn: "Celebrate the festive season with a grand buffet banquet, live acoustic music, and memorable family moments.",
    suggestedDescAm: "በዓሉን በታላቅ የቡፌ ድግስ፣ በአኮስቲክ ሙዚቃ እና ከቤተሰብ ጋር በማይረሳ ደስታ ያሳልፉ።",
  },
];

/**
 * Creates a clean URL-friendly slug from title
 */
export function slugifyTitle(title: string): string {
  return title
    .toLowerCase()
    .trim()
    .replace(/[^\w\s-]/g, "")
    .replace(/[\s_-]+/g, "-")
    .replace(/^-+|-+$/g, "");
}
