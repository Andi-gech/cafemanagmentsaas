"use client";
import React from "react";
import { MenuItem } from "../page";

export default function MenuGrid({
  items,
  viewMode,
  openEditModal,
  handleDelete,
  handleToggleStock,
  handleDragStart,
  handleDragOver,
  handleDrop,
}: any) {
  if (items.length === 0) return <div>No items found.</div>;

  return (
    <div className={`menu-grid ${viewMode.toLowerCase()}`}>
      {items.map((item: MenuItem) => (
        <div
          key={item.id}
          className="menu-item-card"
          draggable={viewMode === "REORDER"}
          onDragStart={(e) => handleDragStart(e, item.id)}
          onDragOver={(e) => handleDragOver(e, item.id)}
          onDrop={(e) => handleDrop(e, item.id)}
          style={{ border: "1px solid #ccc", margin: "8px", padding: "16px" }}
        >
          <h3>{item.nameEn} {item.nameAm && `(${item.nameAm})`}</h3>
          <p>Price: {item.priceETB} ETB</p>
          <p>Category: {item.category}</p>
          <p>Status: {item.inStock ? "In Stock" : "Out of Stock"}</p>
          {viewMode === "GRID" && (
            <div className="actions">
              <button onClick={() => openEditModal(item)}>Edit</button>
              <button onClick={() => handleToggleStock(item.id)}>Toggle Stock</button>
              <button onClick={() => handleDelete(item.id)}>Delete</button>
            </div>
          )}
          {viewMode === "REORDER" && <div className="drag-handle">☰ Drag to reorder</div>}
        </div>
      ))}
    </div>
  );
}
