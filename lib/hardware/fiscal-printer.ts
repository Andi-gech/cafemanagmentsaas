import { FiscalReceipt, FiscalPrinterProtocol } from "@/lib/features/fiscal";

/**
 * Check if the browser supports the Web Serial API (Chrome, Edge, Opera, Chromium)
 */
export function isWebSerialSupported(): boolean {
  return typeof window !== "undefined" && "serial" in navigator;
}

/**
 * Prompt user to select a physical fiscal printer USB/COM serial port
 */
export async function requestSerialPort(): Promise<any | null> {
  if (!isWebSerialSupported()) {
    throw new Error("Web Serial API is not supported in this browser. Please use Google Chrome or Microsoft Edge.");
  }
  try {
    const port = await (navigator as any).serial.requestPort();
    return port;
  } catch (err: any) {
    if (err.name === "NotFoundError") {
      return null; // User cancelled port picker dialog
    }
    throw err;
  }
}

/**
 * Open serial port with specified baud rate
 */
export async function openSerialPort(port: any, baudRate: number = 9600): Promise<void> {
  if (!port.readable || !port.writable) {
    await port.open({
      baudRate: Number(baudRate) || 9600,
      dataBits: 8,
      stopBits: 1,
      parity: "none",
      flowControl: "none",
    });
  }
}

/**
 * Send raw buffer to serial port writer
 */
async function writeToSerial(port: any, data: Uint8Array): Promise<void> {
  if (!port.writable) {
    throw new Error("Serial port is not writable or closed");
  }
  const writer = port.writable.getWriter();
  try {
    await writer.write(data);
  } finally {
    writer.releaseLock();
  }
}

/**
 * Build Daisy Fiscal Printer Protocol commands (Daisy Expert, Compact)
 */
export function buildDaisyCommands(receipt: FiscalReceipt): Uint8Array {
  const encoder = new TextEncoder();
  const chunks: number[] = [];

  // Daisy command: 0x20 (Ping / Clear)
  chunks.push(0x02, 0x20, 0x03);

  // Daisy command: 0x30 (Open Fiscal Receipt)
  // Format: <STX><0x30><Operator><Pass><STX>
  const openCmd = `1\t0000\t1\t`;
  chunks.push(0x02, 0x30, ...Array.from(encoder.encode(openCmd)), 0x03);

  // Line items
  for (const it of receipt.items) {
    // 0x31: Sale item. Format: <Name>\t<Tax 'A'>\t<Price>\t<Qty>\t
    const name = it.nameEn.slice(0, 24);
    const taxGroup = it.taxCategory === "A" ? "A" : "B";
    const line = `${name}\t${taxGroup}\t${it.priceETB.toFixed(2)}\t${it.quantity}\t`;
    chunks.push(0x02, 0x31, ...Array.from(encoder.encode(line)), 0x03);
  }

  // Subtotal
  chunks.push(0x02, 0x33, 0x03);

  // Payment: 0x35. Format: <Type 0=Cash, 1=Card, 2=Mobile>\t<Amount>\t
  const payType = receipt.paymentMethod === "CASH" ? "0" : "1";
  const payLine = `${payType}\t${receipt.totalETB.toFixed(2)}\t`;
  chunks.push(0x02, 0x35, ...Array.from(encoder.encode(payLine)), 0x03);

  // Close receipt: 0x38
  chunks.push(0x02, 0x38, 0x03);

  return new Uint8Array(chunks);
}

/**
 * Build Datecs Fiscal Printer Protocol commands (Datecs FP-700, DP-25)
 */
export function buildDatecsCommands(receipt: FiscalReceipt): Uint8Array {
  const encoder = new TextEncoder();
  const chunks: number[] = [];

  function addDatecsPacket(cmd: number, dataStr: string = "") {
    const dataBytes = Array.from(encoder.encode(dataStr));
    const len = dataBytes.length + 0x24; // offset length
    chunks.push(0x01, 0x20, len, cmd, ...dataBytes, 0x05);

    // Calculate checksum
    let sum = 0;
    for (const b of [0x20, len, cmd, ...dataBytes, 0x05]) sum += b;
    const c1 = ((sum >> 12) & 0x0f) + 0x30;
    const c2 = ((sum >> 8) & 0x0f) + 0x30;
    const c3 = ((sum >> 4) & 0x0f) + 0x30;
    const c4 = (sum & 0x0f) + 0x30;
    chunks.push(c1, c2, c3, c4, 0x03);
  }

  // Open receipt (0x30)
  addDatecsPacket(0x30, `1,0000,1`);

  // Items (0x31)
  for (const it of receipt.items) {
    const tax = it.taxCategory === "A" ? "1" : "2";
    addDatecsPacket(0x31, `${it.nameEn.slice(0, 20)}\t${tax}\t${it.priceETB.toFixed(2)}\t${it.quantity}`);
  }

  // Total & Payment (0x35)
  addDatecsPacket(0x35, `0\t${receipt.totalETB.toFixed(2)}`);

  // Close receipt (0x38)
  addDatecsPacket(0x38, "");

  return new Uint8Array(chunks);
}

/**
 * Build Incotex Fiscal Protocol commands (Incotex 133 / 777)
 */
export function buildIncotexCommands(receipt: FiscalReceipt): Uint8Array {
  const encoder = new TextEncoder();
  const text = [
    `\x1B@`, // ESC @ init
    `\x1Ba\x01`, // Center
    `ERCA / MOR FISCAL RECEIPT\n`,
    `TIN: ${receipt.tin}  MRC: ${receipt.mrc}\n`,
    `FS No: ${receipt.fsNumberFormatted}\n`,
    `\x1Ba\x00`, // Left align
    `--------------------------------\n`,
    ...receipt.items.map(
      (it) =>
        `${it.nameEn.slice(0, 16).padEnd(16)} ${String(it.quantity).padStart(2)}x${it.priceETB.toFixed(0)}  ${it.totalETB.toFixed(2)}*${it.taxCategory}\n`
    ),
    `--------------------------------\n`,
    `Subtotal: ${receipt.subtotalETB.toFixed(2)} ETB\n`,
    `15% VAT (A): ${receipt.vatAmountA_ETB.toFixed(2)} ETB\n`,
    `TOTAL: ${receipt.totalETB.toFixed(2)} ETB\n`,
    `\x1Ba\x01`,
    `*** FISCAL MEMORY RECORDED ***\n`,
    `\n\n\n\x1DV\x00`, // Cut
  ].join("");

  return encoder.encode(text);
}

/**
 * Build Generic 80mm ESC/POS Thermal Fiscal text buffer
 */
export function buildEscPosFiscalText(receipt: FiscalReceipt): Uint8Array {
  const encoder = new TextEncoder();
  const sep = "================================";
  const thinSep = "--------------------------------";

  const lines = [
    "\x1B@", // Reset printer
    "\x1Ba\x01", // Center align
    "\x1B!\x10", // Double height
    "MINISTRY OF REVENUES\n",
    "\x1B!\x00", // Standard text
    "የኢትዮጵያ ገቢዎች ሚኒስቴር\n",
    "OFFICIAL FISCAL CASH RECEIPT\n",
    `${sep}\n`,
    `TIN: ${receipt.tin || "0000000000"}\n`,
    `VAT REG: ${receipt.vatNumber || "N/A"}\n`,
    `MRC: ${receipt.mrc || "ETB00000000"}\n`,
    `${thinSep}\n`,
    `FS NO: ${receipt.fsNumberFormatted}\n`,
    `DATE: ${receipt.date ? new Date(receipt.date).toLocaleDateString() : ""} ${receipt.timeStr || ""}\n`,
    `CASHIER: ${receipt.cashierName || "Staff"}\n`,
    `TABLE/ROOM: ${receipt.tableName || "Walk-In"}\n`,
    `${sep}\n`,
    "\x1Ba\x00", // Left align
  ];

  // Header row
  lines.push("ITEM              QTY     TOTAL\n");
  lines.push(`${thinSep}\n`);

  for (const it of receipt.items) {
    const name = it.nameEn.slice(0, 15).padEnd(16, " ");
    const qty = String(it.quantity).padStart(3, " ");
    const tot = `${it.totalETB.toFixed(2)}*${it.taxCategory}`.padStart(11, " ");
    lines.push(`${name}${qty}${tot}\n`);
  }

  lines.push(`${thinSep}\n`);
  lines.push(`SUBTOTAL:             ${receipt.subtotalETB.toFixed(2).padStart(9, " ")} ETB\n`);
  if (receipt.serviceChargeETB > 0) {
    lines.push(`SERVICE CHARGE (10%): ${receipt.serviceChargeETB.toFixed(2).padStart(9, " ")} ETB\n`);
  }
  lines.push(`TAXABLE BASE (15%):   ${receipt.taxableAmountA_ETB.toFixed(2).padStart(9, " ")} ETB\n`);
  lines.push(`VAT 15% (A):          ${receipt.vatAmountA_ETB.toFixed(2).padStart(9, " ")} ETB\n`);
  lines.push(`${sep}\n`);
  lines.push("\x1B!\x20"); // Double width
  lines.push(`GRAND TOTAL: ${receipt.totalETB.toFixed(2)} ETB\n`);
  lines.push("\x1B!\x00"); // Normal
  lines.push(`${sep}\n`);
  lines.push(`PAID VIA: ${receipt.paymentMethod}\n`);
  if (receipt.cashTenderedETB) {
    lines.push(`CASH TENDERED: ${receipt.cashTenderedETB.toFixed(2)} ETB\n`);
    if (receipt.changeETB) {
      lines.push(`CHANGE: ${receipt.changeETB.toFixed(2)} ETB\n`);
    }
  }

  lines.push("\x1Ba\x01"); // Center
  lines.push(`${thinSep}\n`);
  lines.push(`MOR QR VERIFICATION:\n`);
  lines.push(`${receipt.qrPayload}\n`);
  lines.push(`SIG: ${receipt.fiscalSignature}\n`);
  lines.push(`*** END OF FISCAL RECEIPT ***\n\n\n\n`);
  lines.push("\x1DV\x00"); // Full Cut

  return encoder.encode(lines.join(""));
}

/**
 * Dispatch fiscal receipt to physical machine via Web Serial port
 */
export async function sendFiscalReceiptToDevice(
  port: any,
  receipt: FiscalReceipt,
  protocol: FiscalPrinterProtocol = "DAISY",
  baudRate: number = 9600
): Promise<void> {
  await openSerialPort(port, baudRate);

  let byteData: Uint8Array;
  switch (protocol) {
    case "DAISY":
      byteData = buildDaisyCommands(receipt);
      break;
    case "DATECS":
      byteData = buildDatecsCommands(receipt);
      break;
    case "INCOTEX":
      byteData = buildIncotexCommands(receipt);
      break;
    case "TREMOL":
    case "ESC_POS":
    default:
      byteData = buildEscPosFiscalText(receipt);
      break;
  }

  await writeToSerial(port, byteData);
}

/**
 * Test connectivity by sending an inquiry or ping command
 */
export async function testPrinterConnection(port: any, baudRate: number = 9600): Promise<boolean> {
  try {
    await openSerialPort(port, baudRate);
    // Send ESC @ (initialize) test sequence
    await writeToSerial(port, new Uint8Array([0x1b, 0x40]));
    return true;
  } catch (err) {
    console.error("Fiscal printer test failed:", err);
    return false;
  }
}
