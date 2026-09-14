import { getDb } from "@/lib/mongodb";
import { ObjectId } from "mongodb";
import { randomUUID } from "crypto";
import { MenuCategory, KitchenStation, PricingModel, MenuItem } from "./menu";

export interface SampleMenuItemDefinition {
  nameEn: string;
  nameAm: string;
  category: MenuCategory;
  pricingModel: PricingModel;
  priceETB: number;
  unitOfMeasure: "PORTION" | "KG";
  isFasting: boolean;
  station: KitchenStation;
  descriptionEn: string;
  descriptionAm: string;
  imageUrl: string;
}

export const SAMPLE_30_MENU_ITEMS: SampleMenuItemDefinition[] = [
  // -------------------------------------------------------------
  // 1. TIBS & BUTCHERY CUTS (6 items)
  // -------------------------------------------------------------
  {
    nameEn: "Special Shekla Tibs",
    nameAm: "ልዩ የሸክላ ጥብስ",
    category: "TIBS",
    pricingModel: "BY_WEIGHT",
    priceETB: 850,
    unitOfMeasure: "KG",
    isFasting: false,
    station: "BUTCHER",
    descriptionEn: "Prime beef cubes sautéed with fresh rosemary, red onions, jalapeños, and spiced clarified butter (kibe), served sizzling in an earthen clay pot.",
    descriptionAm: "በቅቤ፣ በሮዝመሪ፣ በሽንኩርት እና በቃሪያ ተጠብሶ በጋለ የሸክላ ምጣድ የሚቀርብ ምርጥ የበሬ ጥብስ።",
    imageUrl: "https://images.unsplash.com/photo-1544025162-d76694265947?w=800&q=80",
  },
  {
    nameEn: "Crispy Derek Tibs",
    nameAm: "ደረቅ ጥብስ",
    category: "TIBS",
    pricingModel: "FIXED",
    priceETB: 680,
    unitOfMeasure: "PORTION",
    isFasting: false,
    station: "BUTCHER",
    descriptionEn: "Crisp pan-fried beef chunks seared to perfection with shallots and hot green peppers, accompanied by awaze dip and mitmita.",
    descriptionAm: "በደቃቅ የተከተፈ ሽንኩርትና ቃሪያ ተቆልቶ በደንብ የደረቀ ጥብስ ከአዋዜና ሚጥሚጣ ጋር።",
    imageUrl: "https://images.unsplash.com/photo-1555939594-58d7cb561ad1?w=800&q=80",
  },
  {
    nameEn: "Chikina Tenderloin Tibs",
    nameAm: "ጭከና ጥብስ",
    category: "TIBS",
    pricingModel: "FIXED",
    priceETB: 780,
    unitOfMeasure: "PORTION",
    isFasting: false,
    station: "BUTCHER",
    descriptionEn: "Ultra-tender beef tenderloin strips quickly seared with garlic, sweet onions, and a splash of highland wine.",
    descriptionAm: "እጅግ በጣም ለስላሳ የበሬ ጭከና በነጭ ሽንኩርትና በጣፋጭ ቅመማ ቅመሞች የተጠበሰ።",
    imageUrl: "https://images.unsplash.com/photo-1603048588665-791ca8aea617?w=800&q=80",
  },
  {
    nameEn: "Ye-Beg Tibs (Highland Lamb)",
    nameAm: "የበግ ጥብስ",
    category: "TIBS",
    pricingModel: "FIXED",
    priceETB: 720,
    unitOfMeasure: "PORTION",
    isFasting: false,
    station: "BUTCHER",
    descriptionEn: "Succulent highland lamb sautéed with fragrant rosemary, garlic, and sliced serrano peppers.",
    descriptionAm: "በሀበሻ ቅቤና በሮዝመሪ አሸት ተደርጎ የተጠበሰ ለስላሳ የበግ ስጋ።",
    imageUrl: "https://images.unsplash.com/photo-1544025162-d76694265947?w=800&q=80",
  },
  {
    nameEn: "Spiced Gored Gored",
    nameAm: "ጎረድ ጎረድ",
    category: "TIBS",
    pricingModel: "FIXED",
    priceETB: 750,
    unitOfMeasure: "PORTION",
    isFasting: false,
    station: "BUTCHER",
    descriptionEn: "Lightly seared lean beef cubes infused with spiced herbal butter (niter kibe) and fiery awaze paste.",
    descriptionAm: "ትኩስ የበሬ ስጋ በቅቤና በአዋዜ ተለውሶ በከፊል የተጠበሰ ተወዳጅ የሀበሻ ምግብ።",
    imageUrl: "https://images.unsplash.com/photo-1529692236671-f1f6cf9683ba?w=800&q=80",
  },
  {
    nameEn: "Flame-Grilled Zilzil Tibs",
    nameAm: "ዝልዝል ጥብስ",
    category: "TIBS",
    pricingModel: "BY_WEIGHT",
    priceETB: 890,
    unitOfMeasure: "KG",
    isFasting: false,
    station: "BUTCHER",
    descriptionEn: "Long tender strips of marinated ribeye beef grilled crisp over open flame with red chili and garlic.",
    descriptionAm: "ረዘም ተደርገው የተከተፉ የበሬ ስጋዎች በቅመማ ቅመም ተቀብተው በፍም ላይ የተጠበሱ።",
    imageUrl: "https://images.unsplash.com/photo-1558030006-450675393462?w=800&q=80",
  },

  // -------------------------------------------------------------
  // 2. WOT & TRADITIONAL STEWS (6 items)
  // -------------------------------------------------------------
  {
    nameEn: "Holiday Special Doro Wot",
    nameAm: "የበዓል ዶሮ ወጥ",
    category: "WOT",
    pricingModel: "FIXED",
    priceETB: 650,
    unitOfMeasure: "PORTION",
    isFasting: false,
    station: "KITCHEN",
    descriptionEn: "Slow-simmered tender chicken drumstick in rich berbere caramelized onion gravy with hard-boiled egg and spiced kibe.",
    descriptionAm: "በደማቅ በርበሬ፣ በሽንኩርት ቁሌት እና በሀበሻ ቅቤ የተዘጋጀ ምርጥ የዶሮ ወጥ ከእንቁላል ጋር።",
    imageUrl: "https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=800&q=80",
  },
  {
    nameEn: "Sega Wot (Berbere Beef Stew)",
    nameAm: "የበሬ ቀይ ወጥ",
    category: "WOT",
    pricingModel: "FIXED",
    priceETB: 480,
    unitOfMeasure: "PORTION",
    isFasting: false,
    station: "KITCHEN",
    descriptionEn: "Hearty beef chunks simmered for hours in aromatic berbere sauce, slow onions, cardamom, and garlic.",
    descriptionAm: "በጥንቃቄ በተዘጋጀ የበርበሬ ቁሌትና ቅመሞች የፈላ ጣፋጭ የበሬ ቀይ ወጥ።",
    imageUrl: "https://images.unsplash.com/photo-1585937421612-70a008356fbe?w=800&q=80",
  },
  {
    nameEn: "Bozena Shiro Meat Stew",
    nameAm: "ቦዘና ሽሮ",
    category: "WOT",
    pricingModel: "FIXED",
    priceETB: 380,
    unitOfMeasure: "PORTION",
    isFasting: false,
    station: "KITCHEN",
    descriptionEn: "Spiced ground chickpea stew loaded with minced beef and seasoned clarified herbal butter.",
    descriptionAm: "የደቀቀ የበሬ ስጋ የተጨመረበት የሚንተከተክ ጣፋጭ የሸክላ ሽሮ።",
    imageUrl: "https://images.unsplash.com/photo-1541832676-9b763b0239ab?w=800&q=80",
  },
  {
    nameEn: "Gomen Besega (Greens & Beef)",
    nameAm: "ጎመን በስጋ",
    category: "WOT",
    pricingModel: "FIXED",
    priceETB: 420,
    unitOfMeasure: "PORTION",
    isFasting: false,
    station: "KITCHEN",
    descriptionEn: "Steamed collard greens sautéed with tender cuts of beef, sweet onions, ginger, and garlic.",
    descriptionAm: "ለስላሳ የበሬ ስጋ ከሀበሻ ጎመን እና ከዝንጅብል ነጭ ሽንኩርት ጋር የተሰራ።",
    imageUrl: "https://images.unsplash.com/photo-1574484284002-952d92456975?w=800&q=80",
  },
  {
    nameEn: "Minchet Abish Stew",
    nameAm: "ምንቸት አቢሽ",
    category: "WOT",
    pricingModel: "FIXED",
    priceETB: 450,
    unitOfMeasure: "PORTION",
    isFasting: false,
    station: "KITCHEN",
    descriptionEn: "Finely minced lean beef cooked in fragrant fenugreek and berbere sauce, served with sliced boiled egg.",
    descriptionAm: "በጥሩ ሁኔታ የተፈጨ የበሬ ስጋ በአቢሽና በበርበሬ ተሰርቶ ከእንቁላል ጋር የቀረበ።",
    imageUrl: "https://images.unsplash.com/photo-1547592180-85f173990554?w=800&q=80",
  },
  {
    nameEn: "Alicha Sega Wot (Mild Beef)",
    nameAm: "የበሬ አልጫ ወጥ",
    category: "WOT",
    pricingModel: "FIXED",
    priceETB: 460,
    unitOfMeasure: "PORTION",
    isFasting: false,
    station: "KITCHEN",
    descriptionEn: "Mild turmeric and ginger-infused beef stew with slow-cooked sweet onions and highland herbs.",
    descriptionAm: "የማያቃጥል ለስላሳ የበሬ ወጥ በእርድ፣ በሽንኩርትና በዝንጅብል ጣዕም የበለጸገ።",
    imageUrl: "https://images.unsplash.com/photo-1565299585323-38d6b0865b47?w=800&q=80",
  },

  // -------------------------------------------------------------
  // 3. FASTING / YE-TSOM VEGAN MA'ED (6 items)
  // -------------------------------------------------------------
  {
    nameEn: "Claypot Shiro Tegabino",
    nameAm: "ሽሮ ተጋቢኖ",
    category: "FASTING",
    pricingModel: "FIXED",
    priceETB: 260,
    unitOfMeasure: "PORTION",
    isFasting: true,
    station: "KITCHEN",
    descriptionEn: "Bubbling earthen pot of finely ground spiced chickpeas, minced garlic, and fresh green chili peppers.",
    descriptionAm: "በሸክላ ድስት የሚንተከተክ የጾም ሽሮ በነጭ ሽንኩርትና በቃሪያ አሸት ተደርጎ የተዘጋጀ።",
    imageUrl: "https://images.unsplash.com/photo-1585937421612-70a008356fbe?w=800&q=80",
  },
  {
    nameEn: "Ye-Tsom Beyaynetu Grand Platter",
    nameAm: "የጾም በያይነቱ",
    category: "FASTING",
    pricingModel: "FIXED",
    priceETB: 340,
    unitOfMeasure: "PORTION",
    isFasting: true,
    station: "KITCHEN",
    descriptionEn: "Grand fasting sampler with Misir Wot, Kik Alicha, Gomen, Atkilt, Shiro, and beetroot salad on Teff Injera.",
    descriptionAm: "ምስር፣ ክክ፣ ጎመን፣ አትክልት፣ ሽሮ እና ቀይ ስር በሰፊው የጤፍ እንጀራ ላይ የተዋቀረ ድንቅ ማዕድ።",
    imageUrl: "https://images.unsplash.com/photo-1540420773420-3366772f4999?w=800&q=80",
  },
  {
    nameEn: "Spiced Misir Wot (Red Lentils)",
    nameAm: "የምስር ወጥ",
    category: "FASTING",
    pricingModel: "FIXED",
    priceETB: 220,
    unitOfMeasure: "PORTION",
    isFasting: true,
    station: "KITCHEN",
    descriptionEn: "Split red lentils slow-simmered in rich berbere spice blend, caramelized onions, and garlic.",
    descriptionAm: "በበርበሬ ቁሌትና በሽንኩርት የበሰለ ጣፋጭና ገንቢ ቀይ የምስር ወጥ።",
    imageUrl: "https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=800&q=80",
  },
  {
    nameEn: "Kik Alicha (Yellow Split Peas)",
    nameAm: "የክክ አልጫ",
    category: "FASTING",
    pricingModel: "FIXED",
    priceETB: 200,
    unitOfMeasure: "PORTION",
    isFasting: true,
    station: "KITCHEN",
    descriptionEn: "Yellow split peas delicately simmered with sweet turmeric, shallots, garlic, and ginger.",
    descriptionAm: "በእርድ እና በነጭ ሽንኩርት ለስልሶ የበሰለ ጣፋጭ ቢጫ የክክ አልጫ ወጥ።",
    imageUrl: "https://images.unsplash.com/photo-1512621776951-a57141f2eefd?w=800&q=80",
  },
  {
    nameEn: "Atkilt Wot (Braised Cabbage & Potato)",
    nameAm: "የአትክልት ወጥ",
    category: "FASTING",
    pricingModel: "FIXED",
    priceETB: 190,
    unitOfMeasure: "PORTION",
    isFasting: true,
    station: "KITCHEN",
    descriptionEn: "Tender braised green cabbage, carrots, and golden potatoes gently sautéed with ginger and sweet onions.",
    descriptionAm: "ጎመን፣ ካሮትና ድንች በዘይት፣ በሽንኩርትና በዝንጅብል ጣዕም ተዋህደው የበሰሉ።",
    imageUrl: "https://images.unsplash.com/photo-1498837167922-ddd27525d352?w=800&q=80",
  },
  {
    nameEn: "Fasolia & Sweet Carrots",
    nameAm: "የፋሶሊያ ወጥ",
    category: "FASTING",
    pricingModel: "FIXED",
    priceETB: 210,
    unitOfMeasure: "PORTION",
    isFasting: true,
    station: "KITCHEN",
    descriptionEn: "Fresh green string beans and sweet sliced carrots sautéed with caramelized onions and crushed garlic.",
    descriptionAm: "ትኩስ አረንጓዴ ፋሶሊያና ካሮት በሽንኩርት ተጠብሶ የተዘጋጀ ጤናማ ምግብ።",
    imageUrl: "https://images.unsplash.com/photo-1543339308-43e59d6b73a6?w=800&q=80",
  },

  // -------------------------------------------------------------
  // 4. COFFEE & ARTISAN TEA (4 items)
  // -------------------------------------------------------------
  {
    nameEn: "Traditional Jebena Buna",
    nameAm: "የጀበና ቡና",
    category: "COFFEE",
    pricingModel: "FIXED",
    priceETB: 65,
    unitOfMeasure: "PORTION",
    isFasting: true,
    station: "BAR",
    descriptionEn: "Freshly roasted Ethiopian highland Arabica coffee brewed in a traditional clay pot (Jebena), served with smoking frankincense.",
    descriptionAm: "እዚያው የተቆላና በሸክላ ጀበና የፈላ የሀበሻ ቡና ከዕጣን መዓዛ ጋር።",
    imageUrl: "https://images.unsplash.com/photo-1514432324607-a09d9b4aefdd?w=800&q=80",
  },
  {
    nameEn: "Addis Velvet Macchiato",
    nameAm: "የአዲስ ማኪያቶ",
    category: "COFFEE",
    pricingModel: "FIXED",
    priceETB: 85,
    unitOfMeasure: "PORTION",
    isFasting: false,
    station: "BAR",
    descriptionEn: "Double-shot Ethiopian espresso layered with velvety steamed milk foam and micro-crema.",
    descriptionAm: "በሀበሻ የቡና ጥበብ የተዘጋጀ ምርጥ ማኪያቶ በተጣፈጠ የወተት አረፋ ጋር።",
    imageUrl: "https://images.unsplash.com/photo-1534778101976-62847782c213?w=800&q=80",
  },
  {
    nameEn: "Special Buna with Tena'adam (Rue)",
    nameAm: "የጤና አዳም ቡና",
    category: "COFFEE",
    pricingModel: "FIXED",
    priceETB: 75,
    unitOfMeasure: "PORTION",
    isFasting: true,
    station: "BAR",
    descriptionEn: "Freshly brewed highland black coffee infused with a fragrant fresh sprig of Ethiopian rue herb (Tena'adam).",
    descriptionAm: "ትኩስ ጥቁር ቡና በጤና አዳም ቅጠል መዓዛ ተውቦ የሚቀርብ ልዩ መጠጥ።",
    imageUrl: "https://images.unsplash.com/photo-1509042239860-f550ce710b93?w=800&q=80",
  },
  {
    nameEn: "Highland Spiced Chai Tea",
    nameAm: "የቅመም ሻይ",
    category: "COFFEE",
    pricingModel: "FIXED",
    priceETB: 55,
    unitOfMeasure: "PORTION",
    isFasting: true,
    station: "BAR",
    descriptionEn: "Aromatic black tea simmered with cinnamon bark, cloves, cardamom pods, and crushed fresh ginger.",
    descriptionAm: "በቀረፋ፣ በቁንዶ በርበሬ፣ በሄልና በዝንጅብል ተፈልቶ የተዘጋጀ መዓዛው የሚስብ የቅመም ሻይ።",
    imageUrl: "https://images.unsplash.com/photo-1576092768241-dec231879fc3?w=800&q=80",
  },

  // -------------------------------------------------------------
  // 5. BEVERAGES & FRESH JUICES (5 items)
  // -------------------------------------------------------------
  {
    nameEn: "Spris Layered Tropical Juice",
    nameAm: "ስፕሪስ ጁስ",
    category: "BEVERAGE",
    pricingModel: "FIXED",
    priceETB: 180,
    unitOfMeasure: "PORTION",
    isFasting: true,
    station: "BAR",
    descriptionEn: "Triple-layered fresh juice glass featuring thick avocado, ripe mango, and sweet papaya purée with fresh lime.",
    descriptionAm: "የአቮካዶ፣ የማንጎ እና የፓፓያ ንብርብር ጁስ ከሎሚ ጠብታ ጋር።",
    imageUrl: "https://images.unsplash.com/photo-1613478223719-2ab802602423?w=800&q=80",
  },
  {
    nameEn: "Pure Hass Avocado Juice",
    nameAm: "የአቮካዶ ጁስ",
    category: "BEVERAGE",
    pricingModel: "FIXED",
    priceETB: 160,
    unitOfMeasure: "PORTION",
    isFasting: true,
    station: "BAR",
    descriptionEn: "Velvety blended fresh avocado drink drizzled with sweet Vimto syrup and served with a wedge of fresh lime.",
    descriptionAm: "በወፍራሙ የተፈጨ ለስላሳ አቮካዶ ከቪምቶና ከሎሚ ጭማቂ ጋር።",
    imageUrl: "https://images.unsplash.com/photo-1525385133512-2f3bdd039054?w=800&q=80",
  },
  {
    nameEn: "Fresh Papaya & Citrus Juice",
    nameAm: "የፓፓያ ጁስ",
    category: "BEVERAGE",
    pricingModel: "FIXED",
    priceETB: 140,
    unitOfMeasure: "PORTION",
    isFasting: true,
    station: "BAR",
    descriptionEn: "Sweet sun-ripened tropical papaya smoothly puréed with natural citrus essence.",
    descriptionAm: "የተመረጠ የሀበሻ ፓፓያ በሎሚ ተበጥብጦ የቀረበ ጣፋጭ የተፈጥሮ ጭማቂ።",
    imageUrl: "https://images.unsplash.com/photo-1553530666-ba11a7da3888?w=800&q=80",
  },
  {
    nameEn: "St. George Premium Cold Beer",
    nameAm: "ቅዱስ ጊዮርጊስ ቢራ",
    category: "BEVERAGE",
    pricingModel: "FIXED",
    priceETB: 120,
    unitOfMeasure: "PORTION",
    isFasting: true,
    station: "BAR",
    descriptionEn: "Ethiopia's historic golden lager, served chilled in a frosted glass bottle.",
    descriptionAm: "ከ1922 ጀምሮ የሚታወቅ ታዋቂና ተወዳጅ ቀዝቃዛ የጊዮርጊስ ቢራ።",
    imageUrl: "https://images.unsplash.com/photo-1608270111956-657754f24efb?w=800&q=80",
  },
  {
    nameEn: "Habesha Cold Draft Beer",
    nameAm: "ሐበሻ ቢራ",
    category: "BEVERAGE",
    pricingModel: "FIXED",
    priceETB: 130,
    unitOfMeasure: "PORTION",
    isFasting: true,
    station: "BAR",
    descriptionEn: "Rich golden malty lager brewed with pure highland spring water.",
    descriptionAm: "ልዩ ጣዕም ያለው ጥራት ያለው የሐበሻ ቢራ።",
    imageUrl: "https://images.unsplash.com/photo-1538488881522-4321453a9e9c?w=800&q=80",
  },

  // -------------------------------------------------------------
  // 6. EXTRAS & TRADITIONAL SIDES (3 items)
  // -------------------------------------------------------------
  {
    nameEn: "Fresh Pure Teff Injera (3 Rolls)",
    nameAm: "የጤፍ እንጀራ 3 ፍሬ",
    category: "EXTRAS",
    pricingModel: "FIXED",
    priceETB: 90,
    unitOfMeasure: "PORTION",
    isFasting: true,
    station: "KITCHEN",
    descriptionEn: "Three fresh rolls of authentic 100% pure fermented gluten-free Ethiopian teff flatbread.",
    descriptionAm: "ንጹህ ባለሙሉ አይን የሰርገኛ ጤፍ እንጀራ በክብ የተጠቀለለ (3 ፍሬ)።",
    imageUrl: "https://images.unsplash.com/photo-1509722747041-616f39b57569?w=800&q=80",
  },
  {
    nameEn: "Ayib (Spiced Cottage Cheese)",
    nameAm: "የሀበሻ አይብ",
    category: "EXTRAS",
    pricingModel: "FIXED",
    priceETB: 110,
    unitOfMeasure: "PORTION",
    isFasting: false,
    station: "KITCHEN",
    descriptionEn: "Fresh traditional curd cheese whipped with mild herbs, ideal for pairing with spicy wot dishes.",
    descriptionAm: "ከቅቤ የወጣ ለስላሳ አይብ በጎመንና በዶሮ ወጥ አጠገብ የሚቀርብ።",
    imageUrl: "https://images.unsplash.com/photo-1486297678162-eb2a19b0a32d?w=800&q=80",
  },
  {
    nameEn: "House Awaze & Mitmita Dips",
    nameAm: "አዋዜ እና ሚጥሚጣ",
    category: "EXTRAS",
    pricingModel: "FIXED",
    priceETB: 60,
    unitOfMeasure: "PORTION",
    isFasting: true,
    station: "KITCHEN",
    descriptionEn: "Stone-ground spicy awaze dip, fiery bird's eye mitmita powder, and pickled jalapeños.",
    descriptionAm: "በወይን ጠጅና በቅመም የተቦካ አዋዜ ከእሳት ሚጥሚጣና ከቃሪያ ጋር።",
    imageUrl: "https://images.unsplash.com/photo-1596040033229-a9821ebd058d?w=800&q=80",
  },
];

/**
 * Seed 30 authentic Ethiopian menu items for an organization.
 */
export async function seedSampleMenuItems(
  organizationId: string,
  options?: { clearExisting?: boolean }
): Promise<MenuItem[]> {
  const db = await getDb();
  const orgQuery = {
    $or: [
      { organizationId },
      ...(ObjectId.isValid(organizationId) ? [{ organizationId: new ObjectId(organizationId) }] : []),
    ],
  };

  if (options?.clearExisting) {
    await db.collection("menu_items").deleteMany(orgQuery);
  }

  const now = new Date();
  const docs: any[] = SAMPLE_30_MENU_ITEMS.map((item, index) => {
    const id = randomUUID();
    return {
      _id: id,
      id,
      organizationId,
      nameEn: item.nameEn,
      nameAm: item.nameAm,
      category: item.category,
      pricingModel: item.pricingModel,
      priceETB: item.priceETB,
      unitOfMeasure: item.unitOfMeasure,
      isFasting: item.isFasting,
      station: item.station,
      inStock: true,
      descriptionEn: item.descriptionEn,
      descriptionAm: item.descriptionAm,
      imageUrl: item.imageUrl,
      sortOrder: index,
      createdAt: new Date(now.getTime() + index * 1000),
      updatedAt: new Date(now.getTime() + index * 1000),
    };
  });

  await db.collection("menu_items").insertMany(docs);

  return docs.map((d) => ({
    id: String(d.id),
    organizationId: String(d.organizationId),
    nameEn: d.nameEn,
    nameAm: d.nameAm,
    category: d.category,
    pricingModel: d.pricingModel,
    priceETB: d.priceETB,
    unitOfMeasure: d.unitOfMeasure,
    isFasting: d.isFasting,
    station: d.station,
    inStock: d.inStock,
    descriptionEn: d.descriptionEn,
    descriptionAm: d.descriptionAm,
    imageUrl: d.imageUrl,
    sortOrder: d.sortOrder,
    createdAt: d.createdAt,
    updatedAt: d.updatedAt,
  }));
}
