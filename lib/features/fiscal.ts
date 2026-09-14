import { getDb } from "@/lib/mongodb";
import { ObjectId } from "mongodb";
import { randomUUID, createHash } from "crypto";
import { toEthiopianTime } from "@/lib/time";

export type FiscalMode = "HARDWARE_FISCAL_PRINTER" | "VIRTUAL_MOR_RECEIPT" | "TRAINING_NON_FISCAL";
export type FiscalPrinterProtocol = "DAISY" | "DATECS" | "INCOTEX" | "TREMOL" | "ESC_POS" | "WEB_RECEIPT";

export interface FiscalSettings {
  organizationId: string;
  tinNumber: string; // Exactly 10 digits
  vatNumber: string;
  isVatRegistered: boolean;
  mrc: string; // Machine Registration Code (e.g. ETB01234567 or FRC-458921)
  terminalId: string;
  deviceSerial: string;
  mode: FiscalMode;
  printerProtocol: FiscalPrinterProtocol;
  baudRate: number;
  taxOffice: string;
  businessLegalName: string;
  tradeName: string;
  businessAddress: string;
  createdAt?: Date;
  updatedAt?: Date;
}

export interface FiscalReceiptItem {
  nameEn: string;
  nameAm?: string;
  quantity: number;
  priceETB: number;
  totalETB: number;
  taxCategory: "A" | "B"; // 'A' = 15% VAT, 'B' = 0% Exempt
}

export interface FiscalReceipt {
  id: string;
  organizationId: string;
  orderId: string;
  orderNumber: number;
  fsNumber: number;
  fsNumberFormatted: string; // e.g. "FS-000142"
  mrc: string;
  tin: string;
  vatNumber: string;
  date: Date;
  ethiopianDateStr: string;
  timeStr: string;
  cashierName: string;
  tableName: string;
  orderType: string;
  items: FiscalReceiptItem[];
  subtotalETB: number;
  taxableAmountA_ETB: number;
  vatAmountA_ETB: number;
  exemptAmountB_ETB: number;
  serviceChargeETB: number;
  tipAmountETB: number;
  totalETB: number;
  paymentMethod: string;
  cashTenderedETB?: number;
  changeETB?: number;
  fiscalSignature: string;
  qrPayload: string;
  mode: FiscalMode;
  isFiscal: boolean;
  createdAt: Date;
}

export interface FiscalCounters {
  organizationId: string;
  lastFsNumber: number;
  lastZNumber: number;
  grandTotalETB: number;
  updatedAt: Date;
}

export interface FiscalZReportSummary {
  zNumber: number;
  zNumberFormatted: string;
  mrc: string;
  tin: string;
  vatNumber: string;
  dateStr: string;
  fsStart: number;
  fsEnd: number;
  receiptCount: number;
  dailyTaxableBaseA_ETB: number;
  dailyVatAmountA_ETB: number;
  dailyExemptAmountB_ETB: number;
  dailyGrossSalesETB: number;
  fiscalGrandTotalETB: number;
  fiscalSignature: string;
  generatedAt: Date;
}

/**
 * Get organization fiscal and revenue office settings
 */
export async function getFiscalSettings(organizationId: string): Promise<FiscalSettings> {
  const db = await getDb();
  const orgFilter = {
    $or: [
      { organizationId },
      ...(ObjectId.isValid(organizationId) ? [{ organizationId: new ObjectId(organizationId) }] : []),
    ],
  };

  const doc = await db.collection("fiscal_settings").findOne(orgFilter);
  if (doc) {
    return {
      organizationId: String(doc.organizationId),
      tinNumber: doc.tinNumber || "",
      vatNumber: doc.vatNumber || "",
      isVatRegistered: doc.isVatRegistered !== false,
      mrc: doc.mrc || "",
      terminalId: doc.terminalId || "TERM-01",
      deviceSerial: doc.deviceSerial || "",
      mode: doc.mode || "VIRTUAL_MOR_RECEIPT",
      printerProtocol: doc.printerProtocol || "WEB_RECEIPT",
      baudRate: Number(doc.baudRate) || 9600,
      taxOffice: doc.taxOffice || "Addis Ababa City Revenue Branch",
      businessLegalName: doc.businessLegalName || "",
      tradeName: doc.tradeName || "",
      businessAddress: doc.businessAddress || "Addis Ababa, Ethiopia",
      createdAt: doc.createdAt ? new Date(doc.createdAt) : new Date(),
      updatedAt: doc.updatedAt ? new Date(doc.updatedAt) : new Date(),
    };
  }

  // Fallback defaults from organization document if available
  const org = await db.collection("organization").findOne({
    $or: [
      { id: organizationId },
      ...(ObjectId.isValid(organizationId) ? [{ _id: new ObjectId(organizationId) }] : []),
    ],
  });

  const meta = org?.metadata || {};
  return {
    organizationId,
    tinNumber: meta.tinNumber || "",
    vatNumber: meta.vatNumber || "",
    isVatRegistered: meta.isVatRegistered !== false,
    mrc: meta.mrc || "",
    terminalId: "TERM-01",
    deviceSerial: "",
    mode: "VIRTUAL_MOR_RECEIPT",
    printerProtocol: "WEB_RECEIPT",
    baudRate: 9600,
    taxOffice: "Addis Ababa City Revenue Branch",
    businessLegalName: org?.name || "Hospitality Operations PLC",
    tradeName: org?.name || "Cafe & Restaurant",
    businessAddress: "Addis Ababa, Ethiopia",
  };
}

/**
 * Save or update organization fiscal settings
 */
export async function saveFiscalSettings(
  organizationId: string,
  settings: Partial<FiscalSettings>
): Promise<FiscalSettings> {
  const db = await getDb();
  const now = new Date();

  const orgFilter = {
    $or: [
      { organizationId },
      ...(ObjectId.isValid(organizationId) ? [{ organizationId: new ObjectId(organizationId) }] : []),
    ],
  };

  const updateDoc: any = {
    organizationId,
    updatedAt: now,
  };

  if (settings.tinNumber !== undefined) updateDoc.tinNumber = settings.tinNumber.trim();
  if (settings.vatNumber !== undefined) updateDoc.vatNumber = settings.vatNumber.trim();
  if (settings.isVatRegistered !== undefined) updateDoc.isVatRegistered = Boolean(settings.isVatRegistered);
  if (settings.mrc !== undefined) updateDoc.mrc = settings.mrc.trim().toUpperCase();
  if (settings.terminalId !== undefined) updateDoc.terminalId = settings.terminalId.trim();
  if (settings.deviceSerial !== undefined) updateDoc.deviceSerial = settings.deviceSerial.trim();
  if (settings.mode !== undefined) updateDoc.mode = settings.mode;
  if (settings.printerProtocol !== undefined) updateDoc.printerProtocol = settings.printerProtocol;
  if (settings.baudRate !== undefined) updateDoc.baudRate = Number(settings.baudRate) || 9600;
  if (settings.taxOffice !== undefined) updateDoc.taxOffice = settings.taxOffice.trim();
  if (settings.businessLegalName !== undefined) updateDoc.businessLegalName = settings.businessLegalName.trim();
  if (settings.tradeName !== undefined) updateDoc.tradeName = settings.tradeName.trim();
  if (settings.businessAddress !== undefined) updateDoc.businessAddress = settings.businessAddress.trim();

  await db.collection("fiscal_settings").updateOne(
    orgFilter,
    {
      $set: updateDoc,
      $setOnInsert: { id: randomUUID(), createdAt: now },
    },
    { upsert: true }
  );

  return getFiscalSettings(organizationId);
}

/**
 * Get current fiscal counters (lifetime sequential FS No, Z No, and Grand Total GT)
 */
export async function getFiscalCounters(organizationId: string): Promise<FiscalCounters> {
  const db = await getDb();
  const orgFilter = {
    $or: [
      { organizationId },
      ...(ObjectId.isValid(organizationId) ? [{ organizationId: new ObjectId(organizationId) }] : []),
    ],
  };

  const doc = await db.collection("fiscal_counters").findOne(orgFilter);
  if (doc) {
    return {
      organizationId: String(doc.organizationId),
      lastFsNumber: Number(doc.lastFsNumber) || 0,
      lastZNumber: Number(doc.lastZNumber) || 0,
      grandTotalETB: Number(doc.grandTotalETB) || 0,
      updatedAt: doc.updatedAt ? new Date(doc.updatedAt) : new Date(),
    };
  }

  // Count existing paid orders to initialize baseline FS counter seamlessly
  const paidOrdersCount = await db.collection("orders").countDocuments({
    ...orgFilter,
    status: "PAID",
  });

  const initialCounters: FiscalCounters = {
    organizationId,
    lastFsNumber: paidOrdersCount,
    lastZNumber: 0,
    grandTotalETB: 0,
    updatedAt: new Date(),
  };

  await db.collection("fiscal_counters").insertOne({
    _id: randomUUID(),
    ...initialCounters,
  } as any);

  return initialCounters;
}

/**
 * Generate cryptographic MOR verification signature hash
 */
export function generateFiscalSignature(data: {
  tin: string;
  mrc: string;
  fsNumber: number;
  totalETB: number;
  vatETB: number;
  timestamp: string;
}): string {
  const rawString = `${data.tin}|${data.mrc}|${data.fsNumber}|${data.totalETB.toFixed(2)}|${data.vatETB.toFixed(2)}|${data.timestamp}|ERCA_MOR_SIG`;
  return createHash("sha256").update(rawString).digest("hex").slice(0, 16).toUpperCase();
}

/**
 * Generate Ethiopian Ministry of Revenues standard QR verification payload
 */
export function generateFiscalQrPayload(data: {
  tin: string;
  mrc: string;
  fsNumber: number;
  dateStr: string;
  timeStr: string;
  totalETB: number;
  vatETB: number;
  signature: string;
}): string {
  return `${data.tin || "0000000000"}|${data.mrc || "ETB00000000"}|FS${String(data.fsNumber).padStart(6, "0")}|${data.dateStr}|${data.timeStr}|${data.totalETB.toFixed(2)}|${data.vatETB.toFixed(2)}|${data.signature}`;
}

/**
 * Issue and permanently seal an official MOR Fiscal Receipt for a paid order
 */
export async function issueFiscalReceipt(data: {
  organizationId: string;
  orderId: string;
  cashTenderedETB?: number;
  cashierName?: string;
}): Promise<FiscalReceipt> {
  const db = await getDb();
  const now = new Date();

  const orgFilter = {
    $or: [
      { organizationId: data.organizationId },
      ...(ObjectId.isValid(data.organizationId) ? [{ organizationId: new ObjectId(data.organizationId) }] : []),
    ],
  };

  // Check if fiscal receipt already exists for this order
  const existing = await db.collection("fiscal_receipts").findOne({
    ...orgFilter,
    orderId: data.orderId,
  });

  if (existing) {
    return {
      id: String(existing.id || existing._id),
      organizationId: String(existing.organizationId),
      orderId: String(existing.orderId),
      orderNumber: Number(existing.orderNumber),
      fsNumber: Number(existing.fsNumber),
      fsNumberFormatted: existing.fsNumberFormatted,
      mrc: existing.mrc,
      tin: existing.tin,
      vatNumber: existing.vatNumber,
      date: new Date(existing.date),
      ethiopianDateStr: existing.ethiopianDateStr,
      timeStr: existing.timeStr,
      cashierName: existing.cashierName,
      tableName: existing.tableName,
      orderType: existing.orderType,
      items: existing.items || [],
      subtotalETB: Number(existing.subtotalETB) || 0,
      taxableAmountA_ETB: Number(existing.taxableAmountA_ETB) || 0,
      vatAmountA_ETB: Number(existing.vatAmountA_ETB) || 0,
      exemptAmountB_ETB: Number(existing.exemptAmountB_ETB) || 0,
      serviceChargeETB: Number(existing.serviceChargeETB) || 0,
      tipAmountETB: Number(existing.tipAmountETB) || 0,
      totalETB: Number(existing.totalETB) || 0,
      paymentMethod: existing.paymentMethod || "CASH",
      cashTenderedETB: existing.cashTenderedETB ? Number(existing.cashTenderedETB) : undefined,
      changeETB: existing.changeETB ? Number(existing.changeETB) : undefined,
      fiscalSignature: existing.fiscalSignature,
      qrPayload: existing.qrPayload,
      mode: existing.mode || "VIRTUAL_MOR_RECEIPT",
      isFiscal: true,
      createdAt: new Date(existing.createdAt),
    };
  }

  // Load Order and Fiscal Settings
  const [order, settings] = await Promise.all([
    db.collection("orders").findOne({ ...orgFilter, id: data.orderId }),
    getFiscalSettings(data.organizationId),
  ]);

  if (!order) {
    throw new Error("Order not found");
  }

  // Atomic increment for unbroken sequential FS Number & Lifetime Cumulative Grand Total (GT)
  const counterResult = await db.collection("fiscal_counters").findOneAndUpdate(
    orgFilter,
    {
      $inc: {
        lastFsNumber: 1,
        grandTotalETB: Math.round(order.totalETB * 100) / 100,
      },
      $set: { updatedAt: now },
      $setOnInsert: { lastZNumber: 0 },
    },
    { upsert: true, returnDocument: "after" }
  );

  const nextFsNumber = counterResult?.lastFsNumber || 1;
  const fsNumberFormatted = `FS-${String(nextFsNumber).padStart(6, "0")}`;

  const ethTime = toEthiopianTime(now);
  const ethiopianDateStr = ethTime.dateStr || now.toISOString().split("T")[0];
  const timeStr = ethTime.western24h;

  const subtotal = Number(order.subtotalETB) || 0;
  const vat = Number(order.vatAmountETB) || 0;
  const serviceCharge = Number(order.serviceChargeETB) || 0;
  const tip = Number(order.tipAmountETB) || 0;
  const total = Number(order.totalETB) || 0;

  // Category A = 15% VAT taxable items, Category B = 0% exempt
  const taxableAmountA = settings.isVatRegistered ? subtotal : 0;
  const vatAmountA = settings.isVatRegistered ? vat : 0;
  const exemptAmountB = settings.isVatRegistered ? 0 : subtotal;

  const items: FiscalReceiptItem[] = (order.items || []).map((it: any) => ({
    nameEn: it.nameEn,
    nameAm: it.nameAm || "",
    quantity: Number(it.quantity) || 1,
    priceETB: Number(it.priceETB) || 0,
    totalETB: Math.round((Number(it.priceETB) || 0) * (Number(it.quantity) || 1) * 100) / 100,
    taxCategory: (settings.isVatRegistered ? "A" : "B") as "A" | "B",
  }));

  const cashTendered = data.cashTenderedETB ? Number(data.cashTenderedETB) : undefined;
  const change = cashTendered && cashTendered > total ? Math.round((cashTendered - total) * 100) / 100 : undefined;

  const timestampIso = now.toISOString();
  const fiscalSignature = generateFiscalSignature({
    tin: settings.tinNumber || "0000000000",
    mrc: settings.mrc || "ETB00000000",
    fsNumber: nextFsNumber,
    totalETB: total,
    vatETB: vatAmountA,
    timestamp: timestampIso,
  });

  const qrPayload = generateFiscalQrPayload({
    tin: settings.tinNumber,
    mrc: settings.mrc,
    fsNumber: nextFsNumber,
    dateStr: now.toISOString().slice(0, 10).replace(/-/g, ""),
    timeStr: now.toTimeString().slice(0, 8).replace(/:/g, ""),
    totalETB: total,
    vatETB: vatAmountA,
    signature: fiscalSignature,
  });

  const receiptId = randomUUID();
  const receiptDoc: any = {
    _id: receiptId,
    id: receiptId,
    organizationId: data.organizationId,
    orderId: data.orderId,
    orderNumber: Number(order.orderNumber) || 1,
    fsNumber: nextFsNumber,
    fsNumberFormatted,
    mrc: settings.mrc || "ETB-NOT-CONFIGURED",
    tin: settings.tinNumber || "0000000000",
    vatNumber: settings.vatNumber || "",
    date: now,
    ethiopianDateStr,
    timeStr,
    cashierName: data.cashierName || order.settledBy || "Cashier",
    tableName: order.tableName || `Table ${order.tableNumber}`,
    orderType: order.orderType || "DINE_IN",
    items,
    subtotalETB: subtotal,
    taxableAmountA_ETB: taxableAmountA,
    vatAmountA_ETB: vatAmountA,
    exemptAmountB_ETB: exemptAmountB,
    serviceChargeETB: serviceCharge,
    tipAmountETB: tip,
    totalETB: total,
    paymentMethod: order.paymentMethod || "CASH",
    cashTenderedETB: cashTendered,
    changeETB: change,
    fiscalSignature,
    qrPayload,
    mode: settings.mode,
    isFiscal: settings.mode !== "TRAINING_NON_FISCAL",
    createdAt: now,
  };

  await db.collection("fiscal_receipts").insertOne(receiptDoc);

  // Stamp order document with fiscal reference
  await db.collection("orders").updateOne(
    { ...orgFilter, id: data.orderId },
    {
      $set: {
        fsNumber: nextFsNumber,
        fsNumberFormatted,
        fiscalReceiptId: receiptId,
        fiscalMrc: settings.mrc,
        fiscalTin: settings.tinNumber,
        fiscalSignature,
        isFiscal: settings.mode !== "TRAINING_NON_FISCAL",
      },
    }
  );

  return {
    ...receiptDoc,
    createdAt: now,
    date: now,
  };
}

/**
 * Generate official MOR Fiscal Z-Report block for a shift closing
 */
export async function generateFiscalZReportSummary(data: {
  organizationId: string;
  shiftZReportId?: string;
  startDate?: Date;
  endDate?: Date;
}): Promise<FiscalZReportSummary> {
  const db = await getDb();
  const now = new Date();

  const orgFilter = {
    $or: [
      { organizationId: data.organizationId },
      ...(ObjectId.isValid(data.organizationId) ? [{ organizationId: new ObjectId(data.organizationId) }] : []),
    ],
  };

  const [settings, counters] = await Promise.all([
    getFiscalSettings(data.organizationId),
    getFiscalCounters(data.organizationId),
  ]);

  // Query fiscal receipts within the period
  const query: any = { ...orgFilter };
  if (data.startDate && data.endDate) {
    query.createdAt = { $gte: data.startDate, $lte: data.endDate };
  } else if (data.startDate) {
    query.createdAt = { $gte: data.startDate };
  }

  const receipts = await db.collection("fiscal_receipts").find(query).sort({ fsNumber: 1 }).toArray();

  const fsStart = receipts.length > 0 ? receipts[0].fsNumber : counters.lastFsNumber;
  const fsEnd = receipts.length > 0 ? receipts[receipts.length - 1].fsNumber : counters.lastFsNumber;

  let taxableBaseA = 0;
  let vatAmountA = 0;
  let exemptAmountB = 0;
  let grossSales = 0;

  for (const r of receipts) {
    taxableBaseA += Number(r.taxableAmountA_ETB) || 0;
    vatAmountA += Number(r.vatAmountA_ETB) || 0;
    exemptAmountB += Number(r.exemptAmountB_ETB) || 0;
    grossSales += Number(r.totalETB) || 0;
  }

  // Atomically increment Z-number
  const counterUpdate = await db.collection("fiscal_counters").findOneAndUpdate(
    orgFilter,
    {
      $inc: { lastZNumber: 1 },
      $set: { updatedAt: now },
    },
    { returnDocument: "after" }
  );

  const zNumber = counterUpdate?.lastZNumber || counters.lastZNumber + 1;
  const zNumberFormatted = `Z-${String(zNumber).padStart(4, "0")}`;

  const fiscalSignature = generateFiscalSignature({
    tin: settings.tinNumber || "0000000000",
    mrc: settings.mrc || "ETB00000000",
    fsNumber: zNumber,
    totalETB: grossSales,
    vatETB: vatAmountA,
    timestamp: now.toISOString(),
  });

  return {
    zNumber,
    zNumberFormatted,
    mrc: settings.mrc || "ETB-NOT-CONFIGURED",
    tin: settings.tinNumber || "0000000000",
    vatNumber: settings.vatNumber || "",
    dateStr: now.toISOString().split("T")[0],
    fsStart,
    fsEnd,
    receiptCount: receipts.length,
    dailyTaxableBaseA_ETB: Math.round(taxableBaseA * 100) / 100,
    dailyVatAmountA_ETB: Math.round(vatAmountA * 100) / 100,
    dailyExemptAmountB_ETB: Math.round(exemptAmountB * 100) / 100,
    dailyGrossSalesETB: Math.round(grossSales * 100) / 100,
    fiscalGrandTotalETB: Math.round((counters.grandTotalETB || grossSales) * 100) / 100,
    fiscalSignature,
    generatedAt: now,
  };
}
