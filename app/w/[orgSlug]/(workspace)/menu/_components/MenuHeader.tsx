"use client";
import React from "react";
import { MenuItem } from "../page";

export default function MenuHeader({
  stats,
  viewMode,
  setViewMode,
  searchQuery,
  setSearchQuery,
  openCreateModal,
}: any) {
  return (
    <div className="menu-header">
      <h2>Menu Pricing & Management</h2>
      <div className="stats">
        <span>Total: {stats.total}</span>
        <span>In Stock: {stats.inStock}</span>
      </div>
      <div className="actions">
        <button onClick={() => setViewMode("GRID")}>Grid</button>
        <button onClick={() => setViewMode("REORDER")}>Reorder</button>
        <input
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Search items..."
        />
        <button onClick={openCreateModal}>Add Item</button>
      </div>
    </div>
  );
}
