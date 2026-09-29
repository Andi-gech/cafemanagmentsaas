"use client";
import React from "react";
import { MenuItem } from "../page";

export default function MenuModal({
  show,
  onClose,
  formData,
  setFormData,
  onSubmit,
  saving,
  error,
  isEdit
}: any) {
  if (!show) return null;

  return (
    <div className="modal-backdrop" style={{ position: "fixed", top: 0, left: 0, right: 0, bottom: 0, background: "rgba(0,0,0,0.5)", display: "flex", justifyContent: "center", alignItems: "center" }}>
      <div className="modal-content" style={{ background: "white", padding: "24px", borderRadius: "8px", width: "100%", maxWidth: "500px" }}>
        <h2>{isEdit ? "Edit Menu Item" : "Add Menu Item"}</h2>
        {error && <div style={{ color: "red", marginBottom: "16px" }}>{error}</div>}
        
        <form onSubmit={onSubmit}>
          <div style={{ marginBottom: "12px" }}>
            <label>Name (English)*</label>
            <input 
              type="text" 
              value={formData.nameEn} 
              onChange={(e) => setFormData({ ...formData, nameEn: e.target.value })} 
              required 
              style={{ width: "100%", padding: "8px", marginTop: "4px" }}
            />
          </div>
          
          <div style={{ marginBottom: "12px" }}>
            <label>Name (Amharic)</label>
            <input 
              type="text" 
              value={formData.nameAm} 
              onChange={(e) => setFormData({ ...formData, nameAm: e.target.value })} 
              style={{ width: "100%", padding: "8px", marginTop: "4px" }}
            />
          </div>

          <div style={{ marginBottom: "12px" }}>
            <label>Category</label>
            <select 
              value={formData.category} 
              onChange={(e) => setFormData({ ...formData, category: e.target.value })}
              style={{ width: "100%", padding: "8px", marginTop: "4px" }}
            >
              <option value="TIBS">Tibs & Meat</option>
              <option value="WOT">Wot & Stews</option>
              <option value="FASTING">Fasting</option>
              <option value="BEVERAGE">Beverages</option>
              <option value="COFFEE">Coffee</option>
              <option value="EXTRAS">Sides & Extras</option>
            </select>
          </div>

          <div style={{ marginBottom: "12px" }}>
            <label>Price (ETB)*</label>
            <input 
              type="number" 
              value={formData.priceETB} 
              onChange={(e) => setFormData({ ...formData, priceETB: e.target.value })} 
              required 
              style={{ width: "100%", padding: "8px", marginTop: "4px" }}
            />
          </div>

          <div style={{ marginBottom: "12px" }}>
            <label>Image URL</label>
            <input 
              type="text" 
              value={formData.imageUrl} 
              onChange={(e) => setFormData({ ...formData, imageUrl: e.target.value })} 
              style={{ width: "100%", padding: "8px", marginTop: "4px" }}
            />
          </div>

          <div style={{ display: "flex", gap: "12px", justifyContent: "flex-end", marginTop: "24px" }}>
            <button type="button" onClick={onClose} disabled={saving} style={{ padding: "8px 16px" }}>Cancel</button>
            <button type="submit" disabled={saving} style={{ padding: "8px 16px", background: "blue", color: "white" }}>
              {saving ? "Saving..." : "Save"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
