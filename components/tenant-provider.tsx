"use client";

import React, { createContext, useContext, useEffect } from "react";
import type { TenantContext } from "@/lib/tenant";

const TenantContextReact = createContext<TenantContext | null>(null);

export function TenantProvider({
  value,
  children,
}: {
  value: TenantContext;
  children: React.ReactNode;
}) {
  // Sovereign URL Invariant: Synchronize active organization cookie whenever workspace context is mounted
  useEffect(() => {
    if (value?.org?.id) {
      fetch("/api/organization/set-active", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ organizationId: value.org.id }),
      }).catch(() => {});
    }
  }, [value?.org?.id]);

  return (
    <TenantContextReact.Provider value={value}>
      {children}
    </TenantContextReact.Provider>
  );
}

export function useTenant() {
  const context = useContext(TenantContextReact);
  return context;
}
