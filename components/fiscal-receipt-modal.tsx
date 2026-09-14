"use client";

import { useState } from "react";
import { FiscalReceipt, FiscalSettings } from "@/lib/features/fiscal";
import {
  isWebSerialSupported,
  requestSerialPort,
  sendFiscalReceiptToDevice,
} from "@/lib/hardware/fiscal-printer";
import { Printer, Cpu, X, CheckCircle2, AlertTriangle, ShieldCheck, QrCode } from "lucide-react";

interface FiscalReceiptModalProps {
  receipt: FiscalReceipt;
  settings?: FiscalSettings | null;
  onClose: () => void;
}

export default function FiscalReceiptModal({
  receipt,
  settings,
  onClose,
}: FiscalReceiptModalProps) {
  const [devicePrinting, setDevicePrinting] = useState(false);
  const [deviceStatus, setDeviceStatus] = useState<string | null>(null);
  const [deviceError, setDeviceError] = useState<string | null>(null);

  const isWebSerial = isWebSerialSupported();

  const handlePrintDevice = async () => {
    try {
      setDevicePrinting(true);
      setDeviceError(null);
      setDeviceStatus("Selecting fiscal printer port...");

      const port = await requestSerialPort();
      if (!port) {
        setDeviceStatus(null);
        setDevicePrinting(false);
        return;
      }

      setDeviceStatus("Sending fiscal payload to machine...");
      const protocol = settings?.printerProtocol || "DAISY";
      const baudRate = settings?.baudRate || 9600;

      await sendFiscalReceiptToDevice(port, receipt, protocol, baudRate);
      setDeviceStatus("Official receipt printed by fiscal machine!");
      setTimeout(() => setDeviceStatus(null), 4000);
    } catch (err: any) {
      console.error("Failed to print via fiscal printer hardware:", err);
      setDeviceError(err.message || "Failed to communicate with fiscal machine");
    } finally {
      setDevicePrinting(false);
    }
  };

  const handleBrowserPrint = () => {
    window.print();
  };

  const isTraining = receipt.mode === "TRAINING_NON_FISCAL";

  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        background: "rgba(0, 0, 0, 0.85)",
        backdropFilter: "blur(6px)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        zIndex: 3000,
        padding: 16,
      }}
    >
      <div
        className="card"
        style={{
          width: "100%",
          maxWidth: 420,
          maxHeight: "92vh",
          overflowY: "auto",
          padding: "20px 24px",
          background: "var(--bg-surface)",
          border: "1px solid var(--border-color)",
          borderRadius: "var(--radius-lg)",
        }}
      >
        {/* Modal Action Header */}
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            marginBottom: 14,
            paddingBottom: 10,
            borderBottom: "1px solid var(--border-subtle)",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <ShieldCheck size={18} style={{ color: isTraining ? "var(--warning)" : "var(--success)" }} />
            <div>
              <div style={{ fontSize: 14, fontWeight: 800 }}>
                {isTraining ? "TRAINING RECEIPT" : "OFFICIAL FISCAL RECEIPT"}
              </div>
              <div style={{ fontSize: 11, color: "var(--text-muted)" }}>
                {receipt.fsNumberFormatted} • {receipt.mrc || "ETB"}
              </div>
            </div>
          </div>
          <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={onClose}
              style={{ padding: "4px 8px" }}
            >
              <X size={16} />
            </button>
          </div>
        </div>

        {/* Hardware Status Alerts */}
        {deviceStatus && (
          <div
            style={{
              background: "var(--success-subtle, rgba(16, 185, 129, 0.15))",
              border: "1px solid var(--success)",
              borderRadius: "var(--radius-sm)",
              padding: "8px 12px",
              fontSize: 12,
              color: "var(--success)",
              marginBottom: 12,
              display: "flex",
              alignItems: "center",
              gap: 8,
            }}
          >
            <CheckCircle2 size={15} />
            <span>{deviceStatus}</span>
          </div>
        )}

        {deviceError && (
          <div
            style={{
              background: "var(--danger-subtle, rgba(239, 68, 68, 0.15))",
              border: "1px solid var(--danger)",
              borderRadius: "var(--radius-sm)",
              padding: "8px 12px",
              fontSize: 12,
              color: "var(--danger)",
              marginBottom: 12,
              display: "flex",
              alignItems: "center",
              gap: 8,
            }}
          >
            <AlertTriangle size={15} />
            <span>{deviceError}</span>
          </div>
        )}

        {/* 80mm Printable Thermal Paper Slip */}
        <div
          id="printable-fiscal-receipt"
          style={{
            background: "#ffffff",
            color: "#000000",
            fontFamily: "'Courier New', Courier, monospace",
            padding: "24px 18px",
            borderRadius: 4,
            boxShadow: "0 4px 14px rgba(0, 0, 0, 0.25)",
            fontSize: 12,
            lineHeight: 1.35,
            position: "relative",
          }}
        >
          {isTraining && (
            <div
              style={{
                position: "absolute",
                top: "40%",
                left: "50%",
                transform: "translate(-50%, -50%) rotate(-30deg)",
                fontSize: 26,
                fontWeight: 900,
                color: "rgba(220, 38, 38, 0.25)",
                border: "3px dashed rgba(220, 38, 38, 0.35)",
                padding: "8px 16px",
                whiteSpace: "nowrap",
                pointerEvents: "none",
              }}
            >
              TRAINING MODE
            </div>
          )}

          {/* Official ERCA / MOR Header */}
          <div style={{ textAlign: "center", marginBottom: 10 }}>
            <div style={{ fontSize: 13, fontWeight: 900, letterSpacing: 0.5 }}>
              የኢትዮጵያ ገቢዎች ሚኒስቴር
            </div>
            <div style={{ fontSize: 12, fontWeight: 900, letterSpacing: 0.5 }}>
              MINISTRY OF REVENUES
            </div>
            <div style={{ fontSize: 11, fontWeight: 800, marginTop: 2 }}>
              ህጋዊ የሽያጭ መመዝገቢያ ደረሰኝ
            </div>
            <div style={{ fontSize: 10.5, fontWeight: 700 }}>
              OFFICIAL FISCAL CASH RECEIPT
            </div>
            <div style={{ fontSize: 11, margin: "3px 0" }}>
              ================================
            </div>
            <div style={{ fontSize: 14, fontWeight: 900, textTransform: "uppercase" }}>
              {settings?.businessLegalName || settings?.tradeName || "CAFE & RESTAURANT"}
            </div>
            {settings?.tradeName && settings?.tradeName !== settings?.businessLegalName && (
              <div style={{ fontSize: 11, fontWeight: 700 }}>
                ({settings.tradeName})
              </div>
            )}
            <div style={{ fontSize: 10, color: "#333" }}>
              {settings?.businessAddress || "Addis Ababa, Ethiopia"}
            </div>
            <div style={{ fontSize: 10, color: "#333" }}>
              {settings?.taxOffice || "Addis Ababa City Revenue Branch"}
            </div>
          </div>

          {/* Tax IDs & Machine Registration Header */}
          <div style={{ fontSize: 11, lineHeight: 1.4, borderTop: "1px dashed #000", borderBottom: "1px dashed #000", padding: "6px 0", margin: "6px 0" }}>
            <div style={{ display: "flex", justifyContent: "space-between" }}>
              <span>TIN (የግብር ከፋይ መለያ):</span>
              <strong>{receipt.tin || "0000000000"}</strong>
            </div>
            <div style={{ display: "flex", justifyContent: "space-between" }}>
              <span>VAT Reg No (የቫት ምዝገባ):</span>
              <strong>{receipt.vatNumber || "EXEMPT"}</strong>
            </div>
            <div style={{ display: "flex", justifyContent: "space-between" }}>
              <span>MRC (የማሽን መለያ):</span>
              <strong>{receipt.mrc || "ETB00000000"}</strong>
            </div>
            <div style={{ display: "flex", justifyContent: "space-between" }}>
              <span>FS No (የደረሰኝ ቁጥር):</span>
              <strong style={{ fontSize: 13 }}>{receipt.fsNumberFormatted}</strong>
            </div>
          </div>

          {/* Ticket Metadata */}
          <div style={{ display: "flex", justifyContent: "space-between", fontSize: 10.5, marginBottom: 2 }}>
            <span>Date / ቀን:</span>
            <span>{new Date(receipt.date).toLocaleDateString()} ({receipt.ethiopianDateStr})</span>
          </div>
          <div style={{ display: "flex", justifyContent: "space-between", fontSize: 10.5, marginBottom: 2 }}>
            <span>Time / ሰዓት:</span>
            <span>{receipt.timeStr || new Date(receipt.date).toLocaleTimeString()}</span>
          </div>
          <div style={{ display: "flex", justifyContent: "space-between", fontSize: 10.5, marginBottom: 2 }}>
            <span>Cashier / ተቀባይ:</span>
            <span>{receipt.cashierName || "Staff"}</span>
          </div>
          <div style={{ display: "flex", justifyContent: "space-between", fontSize: 10.5, marginBottom: 6 }}>
            <span>Table/Room (ቦታ):</span>
            <span>{receipt.tableName || `Order #${receipt.orderNumber}`}</span>
          </div>

          {/* Line Items Table */}
          <div style={{ borderTop: "1px solid #000", borderBottom: "1px solid #000", padding: "4px 0", margin: "4px 0" }}>
            <div style={{ display: "flex", justifyContent: "space-between", fontWeight: 800, fontSize: 10.5 }}>
              <span style={{ width: "45%" }}>ITEM / እቃ</span>
              <span style={{ width: "15%", textAlign: "center" }}>QTY</span>
              <span style={{ width: "20%", textAlign: "right" }}>PRICE</span>
              <span style={{ width: "20%", textAlign: "right" }}>TOTAL</span>
            </div>
          </div>

          <div style={{ marginBottom: 6 }}>
            {receipt.items.map((it, idx) => (
              <div
                key={idx}
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  fontSize: 11,
                  padding: "2px 0",
                  lineHeight: 1.3,
                }}
              >
                <span style={{ width: "45%", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                  {it.nameEn}
                </span>
                <span style={{ width: "15%", textAlign: "center" }}>{it.quantity}</span>
                <span style={{ width: "20%", textAlign: "right" }}>{it.priceETB.toFixed(0)}</span>
                <span style={{ width: "20%", textAlign: "right", fontWeight: 700 }}>
                  {it.totalETB.toFixed(2)}*{it.taxCategory}
                </span>
              </div>
            ))}
          </div>

          {/* Calculations & Tax Breakdown */}
          <div style={{ borderTop: "1px dashed #000", paddingTop: 6, margin: "6px 0", fontSize: 11 }}>
            <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 2 }}>
              <span>Subtotal (ድምር):</span>
              <span>{receipt.subtotalETB.toFixed(2)} ETB</span>
            </div>

            {receipt.serviceChargeETB > 0 && (
              <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 2 }}>
                <span>Service Charge 10% (ሰርቪስ):</span>
                <span>{receipt.serviceChargeETB.toFixed(2)} ETB</span>
              </div>
            )}

            <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 2 }}>
              <span>Taxable Base *A (የታክስ መነሻ 15%):</span>
              <span>{receipt.taxableAmountA_ETB.toFixed(2)} ETB</span>
            </div>

            <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 2 }}>
              <span>15% VAT *A (ተጨማሪ እሴት ታክስ):</span>
              <span>{receipt.vatAmountA_ETB.toFixed(2)} ETB</span>
            </div>

            {receipt.exemptAmountB_ETB > 0 && (
              <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 2 }}>
                <span>Exempt *B (ከቫት ነፃ):</span>
                <span>{receipt.exemptAmountB_ETB.toFixed(2)} ETB</span>
              </div>
            )}

            <div
              style={{
                borderTop: "2px solid #000",
                borderBottom: "2px solid #000",
                padding: "4px 0",
                margin: "6px 0",
                display: "flex",
                justifyContent: "space-between",
                fontSize: 15,
                fontWeight: 900,
              }}
            >
              <span>TOTAL (ጠቅላላ ድምር):</span>
              <span>{receipt.totalETB.toFixed(2)} ETB</span>
            </div>

            <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 2 }}>
              <span>Payment Mode (የክፍያ አይነት):</span>
              <strong>{receipt.paymentMethod}</strong>
            </div>

            {receipt.cashTenderedETB !== undefined && (
              <>
                <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 2 }}>
                  <span>Cash Received (የተሰጠ ገንዘብ):</span>
                  <span>{receipt.cashTenderedETB.toFixed(2)} ETB</span>
                </div>
                {receipt.changeETB !== undefined && (
                  <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 2, fontWeight: 700 }}>
                    <span>Change (መልስ):</span>
                    <span>{receipt.changeETB.toFixed(2)} ETB</span>
                  </div>
                )}
              </>
            )}
          </div>

          {/* MOR Official Verification QR Code */}
          <div style={{ textAlign: "center", margin: "12px 0 6px 0" }}>
            <div style={{ display: "flex", justifyContent: "center", marginBottom: 6 }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={`https://api.qrserver.com/v1/create-qr-code/?size=150x150&data=${encodeURIComponent(
                  receipt.qrPayload
                )}`}
                alt="Ethiopian MOR Verification QR"
                style={{ width: 140, height: 140, border: "2px solid #000000", padding: 4 }}
              />
            </div>
            <div style={{ fontSize: 9, wordBreak: "break-all", color: "#444", lineHeight: 1.2 }}>
              SIG: {receipt.fiscalSignature}
            </div>
            <div style={{ fontSize: 9.5, fontWeight: 700, marginTop: 4 }}>
              የገቢዎች ይፋዊ ማረጋገጫ QR ኮድ
            </div>
          </div>

          {/* Footer Warning & Stamping */}
          <div style={{ textAlign: "center", fontSize: 9.5, color: "#222", borderTop: "1px dashed #000", paddingTop: 6, marginTop: 6 }}>
            <div>*** ERCA / MOR FISCAL MEMORY RECORDED ***</div>
            <div style={{ fontSize: 8.5, color: "#666", marginTop: 2 }}>
              Tax Invoice Issued pursuant to Ethiopian Proclamation No. 285/2002
            </div>
            <div style={{ fontSize: 10, fontWeight: 800, marginTop: 4 }}>
              አመሰግናለሁ! THANK YOU!
            </div>
          </div>
        </div>

        {/* Modal Bottom Action Controls */}
        <div style={{ display: "flex", flexDirection: "column", gap: 8, marginTop: 16 }}>
          <div style={{ display: "flex", gap: 10 }}>
            {isWebSerial && (
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={handlePrintDevice}
                disabled={devicePrinting}
                style={{
                  flex: 1,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: 6,
                  fontSize: 12.5,
                }}
              >
                <Cpu size={14} style={{ color: "var(--accent)" }} />
                <span>{devicePrinting ? "Communicating..." : "Send to Fiscal Machine (USB/COM)"}</span>
              </button>
            )}

            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={handleBrowserPrint}
              style={{
                flex: 1,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                gap: 6,
                fontSize: 12.5,
              }}
            >
              <Printer size={14} />
              <span>Print 80mm Thermal Slip</span>
            </button>
          </div>

          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={onClose}
            style={{ width: "100%", fontSize: 12 }}
          >
            Done / Close
          </button>
        </div>
      </div>
    </div>
  );
}
