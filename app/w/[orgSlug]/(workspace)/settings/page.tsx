"use client";

import { useState, useEffect, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import Header from "@/components/header";
import { authClient } from "@/lib/auth-client";
import { useLanguage } from "@/lib/i18n";
import { useTheme } from "@/components/theme-provider";
import { useTenant } from "@/components/tenant-provider";
import { Save, AlertTriangle, Key, User, Bell, Trash2, ShieldCheck, CheckCircle2, Lock, Clock, Sun, Moon, Monitor, Palette, Globe, Cpu, Receipt, QrCode, Volume2, Send, Laptop, Check, Eye, EyeOff } from "lucide-react";
import { formatOperatingTimeInEthiopian } from "@/lib/time";
import { FiscalSettings, FiscalCounters, FiscalMode, FiscalPrinterProtocol } from "@/lib/features/fiscal";
import { isWebSerialSupported, requestSerialPort, testPrinterConnection } from "@/lib/hardware/fiscal-printer";
import {
  NotificationPreferences,
  DEFAULT_NOTIFICATION_PREFERENCES,
  playNotificationSound,
  getDesktopNotificationPermission,
  requestDesktopNotificationPermission,
  subscribeToPushNotifications,
  unsubscribeFromPushNotifications,
  isPushSubscribed,
} from "@/lib/notifications-client";

function SettingsPageContent() {
  const { locale, setLocale, t } = useLanguage();
  const tenant = useTenant();
  const { data: session } = authClient.useSession();
  const searchParams = useSearchParams();
  const tabParam = searchParams.get("tab");

  const { theme, setTheme, resolvedTheme } = useTheme();

  const [activeTab, setActiveTab] = useState(
    tabParam && ["profile", "appearance", "language", "security", "business_hours", "fiscal", "notifications", "danger"].includes(tabParam)
      ? (tabParam === "language" ? "appearance" : tabParam)
      : "profile"
  );

  useEffect(() => {
    if (tabParam && ["profile", "appearance", "language", "security", "business_hours", "fiscal", "notifications", "danger"].includes(tabParam)) {
      setActiveTab(tabParam === "language" ? "appearance" : tabParam);
    }
  }, [tabParam]);

  const [name, setName] = useState(session?.user?.name || "");
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState("");

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [pwSaving, setPwSaving] = useState(false);
  const [pwError, setPwError] = useState("");
  const [pwSaved, setPwSaved] = useState(false);

  // Account identity providers and password status
  const [providers, setProviders] = useState<string[]>([]);
  const [hasPassword, setHasPassword] = useState<boolean | null>(null);
  const [loadingAccount, setLoadingAccount] = useState(true);

  // Business hours state
  const [openingTime, setOpeningTime] = useState(
    tenant?.org?.branding?.openingTime || (tenant?.org as any)?.metadata?.openingTime || "07:00"
  );
  const [closingTime, setClosingTime] = useState(
    tenant?.org?.branding?.closingTime || (tenant?.org as any)?.metadata?.closingTime || "23:00"
  );
  const [hoursSaving, setHoursSaving] = useState(false);
  const [hoursSaved, setHoursSaved] = useState(false);
  const [hoursError, setHoursError] = useState("");

  // Fiscal Machine & MOR State
  const [fiscalSettings, setFiscalSettings] = useState<FiscalSettings | null>(null);
  const [fiscalCounters, setFiscalCounters] = useState<FiscalCounters | null>(null);
  const [tinNumber, setTinNumber] = useState("");
  const [vatNumber, setVatNumber] = useState("");
  const [isVatRegistered, setIsVatRegistered] = useState(true);
  const [mrc, setMrc] = useState("");
  const [terminalId, setTerminalId] = useState("TERM-01");
  const [deviceSerial, setDeviceSerial] = useState("");
  const [fiscalMode, setFiscalMode] = useState<FiscalMode>("VIRTUAL_MOR_RECEIPT");
  const [printerProtocol, setPrinterProtocol] = useState<FiscalPrinterProtocol>("DAISY");
  const [baudRate, setBaudRate] = useState(9600);
  const [taxOffice, setTaxOffice] = useState("Addis Ababa City Revenue Branch");
  const [businessLegalName, setBusinessLegalName] = useState("");
  const [tradeName, setTradeName] = useState("");
  const [businessAddress, setBusinessAddress] = useState("Addis Ababa, Ethiopia");
  const [fiscalSaving, setFiscalSaving] = useState(false);
  const [fiscalSaved, setFiscalSaved] = useState(false);
  const [fiscalError, setFiscalError] = useState("");
  const [testingDevice, setTestingDevice] = useState(false);
  const [testDeviceStatus, setTestDeviceStatus] = useState<string | null>(null);

  // Danger zone state
  const [deleteConfirm, setDeleteConfirm] = useState("");
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState("");
  const [successionData, setSuccessionData] = useState<{
    companyName?: string;
    otherMembersCount?: number;
    organizationId?: string;
  } | null>(null);
  const [confirmCascade, setConfirmCascade] = useState(false);

  // Notification Preferences State
  const [notifPrefs, setNotifPrefs] = useState<NotificationPreferences>(DEFAULT_NOTIFICATION_PREFERENCES);
  const [notifLoading, setNotifLoading] = useState(true);
  const [notifSaving, setNotifSaving] = useState(false);
  const [notifSaved, setNotifSaved] = useState(false);
  const [notifError, setNotifError] = useState("");
  const [testSending, setTestSending] = useState(false);
  const [testSuccess, setTestSuccess] = useState<string | null>(null);
  const [desktopPermission, setDesktopPermission] = useState<NotificationPermission | "unsupported">("default");

  useEffect(() => {
    if (typeof window !== "undefined") {
      setDesktopPermission(getDesktopNotificationPermission());
    }
  }, []);

  useEffect(() => {
    const orgId = tenant?.org?.id;
    if (!orgId) return;

    setNotifLoading(true);
    fetch(`/api/notifications/preferences?organizationId=${encodeURIComponent(orgId)}`, {
      headers: { "x-organization-id": orgId },
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.preferences) {
          setNotifPrefs(data.preferences);
        }
      })
      .catch((err) => console.error("Failed to load notification preferences:", err))
      .finally(() => setNotifLoading(false));
  }, [tenant?.org?.id]);

  useEffect(() => {
    isPushSubscribed().then((isSub) => {
      if (isSub) {
        setNotifPrefs((prev) => ({ ...prev, browserPushEnabled: true }));
      }
    });
  }, []);

  const handleToggleNotifPref = async (key: keyof NotificationPreferences) => {
    const nextVal = !notifPrefs[key];
    setNotifPrefs((prev) => ({
      ...prev,
      [key]: nextVal,
    }));

    if (key === "browserPushEnabled") {
      const orgId = tenant?.org?.id;
      if (!orgId) return;
      if (nextVal) {
        const res = await subscribeToPushNotifications(orgId);
        if (!res.success) {
          setNotifError(res.error || "Failed to subscribe to Web Push notifications");
          setNotifPrefs((prev) => ({ ...prev, browserPushEnabled: false }));
        } else {
          setDesktopPermission("granted");
          playNotificationSound("info");
        }
      } else {
        await unsubscribeFromPushNotifications(orgId);
      }
    }
  };

  const handleSaveNotifications = async (e: React.FormEvent) => {
    e.preventDefault();
    setNotifSaving(true);
    setNotifSaved(false);
    setNotifError("");
    try {
      const orgId = tenant?.org?.id;
      if (!orgId) throw new Error("Organization not loaded");

      const res = await fetch("/api/notifications/preferences", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-organization-id": orgId,
        },
        body: JSON.stringify({
          organizationId: orgId,
          preferences: notifPrefs,
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to save preferences");

      if (data.preferences) setNotifPrefs(data.preferences);
      setNotifSaved(true);
      setTimeout(() => setNotifSaved(false), 4000);
    } catch (err: any) {
      setNotifError(err.message || "Failed to update notification preferences");
    } finally {
      setNotifSaving(false);
    }
  };

  const handleTestAudio = () => {
    playNotificationSound("service_bell");
  };

  const handleEnableDesktop = async () => {
    const orgId = tenant?.org?.id;
    if (!orgId) return;
    const res = await subscribeToPushNotifications(orgId);
    if (res.success) {
      setDesktopPermission("granted");
      setNotifPrefs((prev) => ({ ...prev, browserPushEnabled: true }));
      playNotificationSound("info");
    } else {
      setNotifError(res.error || "Failed to enable Web Push notifications");
    }
  };

  const handleSendTestNotification = async () => {
    const orgId = tenant?.org?.id;
    if (!orgId) return;

    setTestSending(true);
    setTestSuccess(null);
    try {
      const res = await fetch("/api/notifications/test", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-organization-id": orgId,
        },
        body: JSON.stringify({ type: "SERVICE_CALL" }),
      });

      if (res.ok) {
        setTestSuccess(
          locale === "am"
            ? "የሙከራ ማሳወቂያ ተልኳል! ከላይ ያለውን የደወል ምልክት ይመልከቱ።"
            : "Test alert dispatched! Check the bell icon in the top header."
        );
        setTimeout(() => setTestSuccess(null), 5000);
      }
    } catch (err) {
      console.error("Failed to send test alert:", err);
    } finally {
      setTestSending(false);
    }
  };

  useEffect(() => {
    if (!session?.user) return;
    fetchAccount();
  }, [session?.user]);

  useEffect(() => {
    const orgId = tenant?.org?.id;
    const url = orgId
      ? `/api/organization/customization?organizationId=${encodeURIComponent(orgId)}`
      : `/api/organization/customization`;
    const headers = orgId ? { "x-organization-id": orgId } : undefined;

    fetch(url, { headers })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.organization) {
          if (data.organization.openingTime) setOpeningTime(data.organization.openingTime);
          if (data.organization.closingTime) setClosingTime(data.organization.closingTime);
        }
      })
      .catch((err) => console.error("Failed to load business hours:", err));

    // Load Fiscal Machine Settings & Counters
    if (orgId) {
      fetch(`/api/fiscal/settings?organizationId=${encodeURIComponent(orgId)}`, {
        headers: { "x-organization-id": orgId },
      })
        .then((res) => (res.ok ? res.json() : null))
        .then((data) => {
          if (data?.settings) {
            setFiscalSettings(data.settings);
            setTinNumber(data.settings.tinNumber || "");
            setVatNumber(data.settings.vatNumber || "");
            setIsVatRegistered(data.settings.isVatRegistered !== false);
            setMrc(data.settings.mrc || "");
            setTerminalId(data.settings.terminalId || "TERM-01");
            setDeviceSerial(data.settings.deviceSerial || "");
            setFiscalMode(data.settings.mode || "VIRTUAL_MOR_RECEIPT");
            setPrinterProtocol(data.settings.printerProtocol || "DAISY");
            setBaudRate(data.settings.baudRate || 9600);
            setTaxOffice(data.settings.taxOffice || "Addis Ababa City Revenue Branch");
            setBusinessLegalName(data.settings.businessLegalName || "");
            setTradeName(data.settings.tradeName || "");
            setBusinessAddress(data.settings.businessAddress || "Addis Ababa, Ethiopia");
          }
          if (data?.counters) {
            setFiscalCounters(data.counters);
          }
        })
        .catch((err) => console.error("Failed to load fiscal settings:", err));
    }
  }, [tenant?.org?.id]);

  const handleSaveFiscal = async (e: React.FormEvent) => {
    e.preventDefault();
    setFiscalSaving(true);
    setFiscalSaved(false);
    setFiscalError("");
    try {
      const orgId = tenant?.org?.id;
      if (!orgId) throw new Error("Organization not loaded");

      const res = await fetch("/api/fiscal/settings", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-organization-id": orgId,
        },
        body: JSON.stringify({
          organizationId: orgId,
          tinNumber,
          vatNumber,
          isVatRegistered,
          mrc,
          terminalId,
          deviceSerial,
          mode: fiscalMode,
          printerProtocol,
          baudRate,
          taxOffice,
          businessLegalName,
          tradeName,
          businessAddress,
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to save fiscal settings");

      setFiscalSettings(data.settings);
      if (data.counters) setFiscalCounters(data.counters);
      setFiscalSaved(true);
      setTimeout(() => setFiscalSaved(false), 4000);
    } catch (err: any) {
      setFiscalError(err.message || "Failed to update fiscal settings");
    } finally {
      setFiscalSaving(false);
    }
  };

  const handleTestPrinterConnection = async () => {
    try {
      setTestingDevice(true);
      setTestDeviceStatus("Opening serial port dialog...");
      const port = await requestSerialPort();
      if (!port) {
        setTestDeviceStatus(null);
        setTestingDevice(false);
        return;
      }
      setTestDeviceStatus("Testing connection to fiscal printer...");
      const ok = await testPrinterConnection(port, baudRate);
      if (ok) {
        setTestDeviceStatus("Fiscal printer responded successfully! (Ready)");
      } else {
        setTestDeviceStatus("Printer did not acknowledge test signal. Check cable and baud rate.");
      }
      setTimeout(() => setTestDeviceStatus(null), 5000);
    } catch (err: any) {
      setTestDeviceStatus(`Connection error: ${err.message || "Failed to communicate with serial port"}`);
    } finally {
      setTestingDevice(false);
    }
  };

  const handleSaveHours = async (e: React.FormEvent) => {
    e.preventDefault();
    setHoursSaving(true);
    setHoursSaved(false);
    setHoursError("");
    try {
      const orgId = tenant?.org?.id;
      const headers: Record<string, string> = { "Content-Type": "application/json" };
      if (orgId) headers["x-organization-id"] = orgId;

      const res = await fetch("/api/organization/customization", {
        method: "POST",
        headers,
        body: JSON.stringify({
          organizationId: orgId,
          openingTime,
          closingTime,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to update business operating hours");
      setHoursSaved(true);
      setTimeout(() => setHoursSaved(false), 3000);
    } catch (err: any) {
      setHoursError(err.message || "Failed to update business hours");
    } finally {
      setHoursSaving(false);
    }
  };

  const fetchAccount = async () => {
    try {
      const res = await fetch("/api/user/account");
      if (res.ok) {
        const data = await res.json();
        setProviders(data.providers || []);
        setHasPassword(Boolean(data.hasPassword));
      }
    } catch (err) {
      console.error("Failed to load account identity info:", err);
    } finally {
      setLoadingAccount(false);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSaved(false);
    setError("");
    try {
      const res = await fetch("/api/user/account", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to update profile.");
      }

      setSaved(true);
      setTimeout(() => setSaved(false), 3000);
    } catch (err: any) {
      setError(err?.message || "Failed to update profile.");
    } finally {
      setSaving(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwError("");
    if (newPassword !== confirmPassword) {
      setPwError("Passwords do not match.");
      return;
    }
    if (newPassword.length < 8) {
      setPwError("Password must be at least 8 characters.");
      return;
    }
    setPwSaving(true);
    try {
      await authClient.changePassword({
        currentPassword,
        newPassword,
        revokeOtherSessions: true,
      });
      setPwSaved(true);
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setTimeout(() => setPwSaved(false), 3000);
    } catch (err: any) {
      setPwError(err?.message || "Failed to change password.");
    } finally {
      setPwSaving(false);
    }
  };

  const handleSetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwError("");
    if (newPassword !== confirmPassword) {
      setPwError("Passwords do not match.");
      return;
    }
    if (newPassword.length < 8) {
      setPwError("Password must be at least 8 characters.");
      return;
    }
    setPwSaving(true);
    try {
      const res = await fetch("/api/user/password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ newPassword }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to set password.");
      }
      setPwSaved(true);
      setHasPassword(true);
      setNewPassword("");
      setConfirmPassword("");
      setTimeout(() => setPwSaved(false), 3000);
      fetchAccount();
    } catch (err: any) {
      setPwError(err?.message || "Failed to set password.");
    } finally {
      setPwSaving(false);
    }
  };

  const handleDeleteAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (deleteConfirm !== "DELETE") {
      setDeleteError('Please type "DELETE" exactly to confirm.');
      return;
    }
    if (successionData && !confirmCascade) {
      setDeleteError("Please check the confirmation box to dissolve your company workspace.");
      return;
    }
    setDeleting(true);
    setDeleteError("");
    try {
      const res = await fetch("/api/user/account", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          confirmation: deleteConfirm,
          cascadeWorkspaces: confirmCascade,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        if (data.code === "SUCCESSION_REQUIRED") {
          setSuccessionData({
            companyName: data.companyName,
            otherMembersCount: data.otherMembersCount,
            organizationId: data.organizationId,
          });
          setDeleteError(data.error);
          setDeleting(false);
          return;
        }
        throw new Error(data.error || "Failed to delete account");
      }
      window.location.href = "/";
    } catch (err: any) {
      setDeleteError(err.message || "Failed to delete account");
      setDeleting(false);
    }
  };

  const tabs = [
    { id: "profile", label: locale === "am" ? "መገለጫ" : "Profile", icon: User },
    { id: "appearance", label: locale === "am" ? "ገጽታ እና ቋንቋ" : "Appearance & Language", icon: Palette },
    { id: "security", label: locale === "am" ? "ደህንነት" : "Security", icon: Key },
    { id: "business_hours", label: locale === "am" ? "የስራ ሰዓታት" : "Business Hours", icon: Clock },
    { id: "fiscal", label: locale === "am" ? "የካሽ ማሽን (ገቢዎች)" : "Fiscal Machine (MOR)", icon: ShieldCheck },
    { id: "notifications", label: locale === "am" ? "ማሳወቂያዎች" : "Notifications", icon: Bell },
    { id: "danger", label: locale === "am" ? "አደጋ ዞን" : "Danger Zone", icon: AlertTriangle },
  ];

  return (
    <>
      <Header
        title={locale === "am" ? "ማስተካከያዎች" : "Settings"}
        subtitle={locale === "am" ? "የመለያዎን እና የስራ ቦታዎን ምርጫዎች ያስተዳድሩ" : "Manage your account preferences"}
      />
      <div className="page-content">
        <div className="page-header">
          <div>
            <h1 className="page-header-title">
              {locale === "am" ? "የመለያ ማስተካከያዎች" : "Account Settings"}
            </h1>
            <p className="page-header-desc">
              {locale === "am" ? "መገለጫዎን፣ ደህንነትንና የስራ ሰዓታትን ያዘምኑ" : "Update your profile, security, and notification preferences"}
            </p>
          </div>
        </div>

        {/* Tabs */}
        <div className="settings-tabs">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                id={`settings-tab-${tab.id}`}
                className={`settings-tab${activeTab === tab.id ? " active" : ""}`}
                onClick={() => {
                  setActiveTab(tab.id);
                  if (typeof window !== "undefined") {
                    const url = new URL(window.location.href);
                    url.searchParams.set("tab", tab.id);
                    window.history.replaceState({}, "", url.toString());
                  }
                }}
              >
                <Icon size={14} style={{ display: "inline", marginRight: 6 }} />
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Profile Tab */}
        {activeTab === "profile" && (
          <div style={{ maxWidth: 560 }}>
            <div className="card">
              <div className="card-header">
                <div>
                  <div className="card-title">
                    {locale === "am" ? "የመገለጫ መረጃ" : "Profile Information"}
                  </div>
                  <div className="card-description">
                    {locale === "am" ? "ስምዎን እና የማሳያ ምርጫዎችን ያዘምኑ" : "Update your name and display preferences"}
                  </div>
                </div>
              </div>
              <form onSubmit={handleSaveProfile}>
                <div className="card-body" style={{ display: "flex", flexDirection: "column", gap: 18 }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 20, marginBottom: 8 }}>
                    <div className="avatar avatar-lg">
                      {(name || session?.user?.name || "U")[0]?.toUpperCase()}
                    </div>
                    <div>
                      <div style={{ fontSize: 14, fontWeight: 600, color: "var(--text-primary)", marginBottom: 4 }}>
                        {session?.user?.name}
                      </div>
                      <div style={{ fontSize: 12, color: "var(--text-muted)" }}>
                        {session?.user?.email}
                      </div>
                    </div>
                  </div>

                  {saved && (
                    <div className="alert alert-success" style={{ display: "flex", alignItems: "center", gap: 8 }}>
                      <CheckCircle2 size={16} />
                      <span>{locale === "am" ? "መገለጫዎ በተሳካ ሁኔታ ተዘምኗል።" : "Profile updated successfully."}</span>
                    </div>
                  )}
                  {error && (
                    <div className="alert alert-error">{error}</div>
                  )}

                  <div className="form-group">
                    <label className="form-label" htmlFor="settings-name">
                      {locale === "am" ? "ሙሉ ስም" : "Full name"}
                    </label>
                    <input
                      id="settings-name"
                      type="text"
                      className="form-input"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder={locale === "am" ? "ሙሉ ስምዎን ያስገቡ" : "Your full name"}
                    />
                  </div>

                  <div className="form-group">
                    <label className="form-label" htmlFor="settings-email">
                      {locale === "am" ? "የኢሜይል አድራሻ" : "Email address"}
                    </label>
                    <input
                      id="settings-email"
                      type="email"
                      className="form-input"
                      value={session?.user?.email || ""}
                      disabled
                      style={{ opacity: 0.6 }}
                    />
                    <span className="form-hint">
                      {locale === "am" ? "የኢሜይል አድራሻ በቀጥታ መቀየር አይቻልም።" : "Email address cannot be changed directly."}
                    </span>
                  </div>
                </div>
                <div className="card-footer">
                  <button id="btn-save-profile" type="submit" className="btn btn-primary btn-sm" disabled={saving}>
                    {saving ? <span className="spinner" /> : <Save size={14} />}
                    {saving ? (locale === "am" ? "በመመዝገብ ላይ…" : "Saving…") : (locale === "am" ? "ለውጦችን መዝግብ" : "Save changes")}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Appearance Tab */}
        {activeTab === "appearance" && (
          <div style={{ maxWidth: 640, display: "flex", flexDirection: "column", gap: 20 }}>
            <div className="card">
              <div className="card-header">
                <div>
                  <div className="card-title" style={{ display: "flex", alignItems: "center", gap: 8 }}>
                    <Palette size={18} style={{ color: "var(--accent)" }} />
                    <span>{locale === "am" ? "የገጽታ እና ማሳያ ምርጫዎች" : "Theme & Visual Appearance"}</span>
                  </div>
                  <div className="card-description">
                    {locale === "am"
                      ? "ለካሳ፣ ለኩሽና ስክሪን ወይም ለቢሮ ምቹ የሆነውን የገጽታ ሁኔታ ይምረጡ"
                      : "Choose the visual mode that best fits your venue lighting and till hardware."}
                  </div>
                </div>
              </div>
              <div className="card-body" style={{ display: "flex", flexDirection: "column", gap: 14 }}>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: 14 }}>
                  {/* Light Mode Card */}
                  <button
                    type="button"
                    id="settings-theme-light"
                    onClick={() => setTheme("light")}
                    style={{
                      padding: "18px 16px",
                      borderRadius: "var(--radius-lg)",
                      border: theme === "light" ? "2px solid var(--accent)" : "1px solid var(--border)",
                      background: theme === "light" ? "var(--accent-subtle)" : "var(--bg-elevated)",
                      textAlign: "left",
                      display: "flex",
                      flexDirection: "column",
                      gap: 10,
                      cursor: "pointer",
                      transition: "var(--transition)",
                      position: "relative",
                    }}
                  >
                    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                      <div
                        style={{
                          width: 36,
                          height: 36,
                          borderRadius: "var(--radius-md)",
                          background: "#ffffff",
                          border: "1px solid #e2e8f0",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          color: "#f59e0b",
                          boxShadow: "0 2px 8px rgba(0,0,0,0.06)",
                        }}
                      >
                        <Sun size={20} />
                      </div>
                      {theme === "light" && (
                        <span
                          style={{
                            display: "inline-flex",
                            alignItems: "center",
                            gap: 4,
                            fontSize: 11,
                            fontWeight: 700,
                            color: "var(--accent)",
                            background: "var(--accent-subtle)",
                            padding: "2px 8px",
                            borderRadius: "var(--radius-full)",
                          }}
                        >
                          <CheckCircle2 size={12} />
                          {locale === "am" ? "የነቃ" : "Active"}
                        </span>
                      )}
                    </div>
                    <div>
                      <div style={{ fontSize: 14, fontWeight: 700, color: "var(--text-primary)", marginBottom: 4 }}>
                        {locale === "am" ? "ነጭ ገጽታ (Light)" : "Light Mode"}
                      </div>
                      <div style={{ fontSize: 12, color: "var(--text-secondary)", lineHeight: 1.45 }}>
                        {locale === "am"
                          ? "ለቀን ፈረቃ እና ለብርሃናማ ካሳዎች ተስማሚ"
                          : "High-contrast clean surfaces engineered for bright daytime service."}
                      </div>
                    </div>
                  </button>

                  {/* Dark Mode Card */}
                  <button
                    type="button"
                    id="settings-theme-dark"
                    onClick={() => setTheme("dark")}
                    style={{
                      padding: "18px 16px",
                      borderRadius: "var(--radius-lg)",
                      border: theme === "dark" ? "2px solid var(--accent)" : "1px solid var(--border)",
                      background: theme === "dark" ? "var(--accent-subtle)" : "var(--bg-elevated)",
                      textAlign: "left",
                      display: "flex",
                      flexDirection: "column",
                      gap: 10,
                      cursor: "pointer",
                      transition: "var(--transition)",
                      position: "relative",
                    }}
                  >
                    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                      <div
                        style={{
                          width: 36,
                          height: 36,
                          borderRadius: "var(--radius-md)",
                          background: "#0e1320",
                          border: "1px solid #1e2a3d",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          color: "#8b5cf6",
                          boxShadow: "0 2px 8px rgba(0,0,0,0.4)",
                        }}
                      >
                        <Moon size={20} />
                      </div>
                      {theme === "dark" && (
                        <span
                          style={{
                            display: "inline-flex",
                            alignItems: "center",
                            gap: 4,
                            fontSize: 11,
                            fontWeight: 700,
                            color: "var(--accent)",
                            background: "var(--accent-subtle)",
                            padding: "2px 8px",
                            borderRadius: "var(--radius-full)",
                          }}
                        >
                          <CheckCircle2 size={12} />
                          {locale === "am" ? "የነቃ" : "Active"}
                        </span>
                      )}
                    </div>
                    <div>
                      <div style={{ fontSize: 14, fontWeight: 700, color: "var(--text-primary)", marginBottom: 4 }}>
                        {locale === "am" ? "ጨለማ ገጽታ (Dark)" : "Dark Mode"}
                      </div>
                      <div style={{ fontSize: 12, color: "var(--text-secondary)", lineHeight: 1.45 }}>
                        {locale === "am"
                          ? "የአይን ድካምን የሚቀንስ ጥቁር የካፌና ባር ገጽታ"
                          : "Deep architectural navy theme designed for dining rooms and bars."}
                      </div>
                    </div>
                  </button>

                  {/* System Default Card */}
                  <button
                    type="button"
                    id="settings-theme-system"
                    onClick={() => setTheme("system")}
                    style={{
                      padding: "18px 16px",
                      borderRadius: "var(--radius-lg)",
                      border: theme === "system" ? "2px solid var(--accent)" : "1px solid var(--border)",
                      background: theme === "system" ? "var(--accent-subtle)" : "var(--bg-elevated)",
                      textAlign: "left",
                      display: "flex",
                      flexDirection: "column",
                      gap: 10,
                      cursor: "pointer",
                      transition: "var(--transition)",
                      position: "relative",
                    }}
                  >
                    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                      <div
                        style={{
                          width: 36,
                          height: 36,
                          borderRadius: "var(--radius-md)",
                          background: "var(--bg-surface)",
                          border: "1px solid var(--border)",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          color: "var(--text-secondary)",
                        }}
                      >
                        <Monitor size={20} />
                      </div>
                      {theme === "system" && (
                        <span
                          style={{
                            display: "inline-flex",
                            alignItems: "center",
                            gap: 4,
                            fontSize: 11,
                            fontWeight: 700,
                            color: "var(--accent)",
                            background: "var(--accent-subtle)",
                            padding: "2px 8px",
                            borderRadius: "var(--radius-full)",
                          }}
                        >
                          <CheckCircle2 size={12} />
                          {locale === "am" ? "የነቃ" : "Active"}
                        </span>
                      )}
                    </div>
                    <div>
                      <div style={{ fontSize: 14, fontWeight: 700, color: "var(--text-primary)", marginBottom: 4 }}>
                        {locale === "am" ? "የመሳሪያው ምርጫ (System)" : "System Default"}
                      </div>
                      <div style={{ fontSize: 12, color: "var(--text-secondary)", lineHeight: 1.45 }}>
                        {locale === "am"
                          ? "ከኮምፒውተርዎ ወይም ከታብሌትዎ ስርዓት ጋር በራስ-ሰር የሚመሳሰል"
                          : "Automatically matches your device operating system preference."}
                      </div>
                    </div>
                  </button>
                </div>

                {/* Status Notice */}
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    padding: "12px 16px",
                    borderRadius: "var(--radius-md)",
                    background: "var(--bg-elevated)",
                    border: "1px solid var(--border-subtle)",
                    fontSize: 12.5,
                    marginTop: 8,
                  }}
                >
                  <span style={{ color: "var(--text-secondary)" }}>
                    {locale === "am" ? "በአሁኑ ሰዓት የሚታየው ሁኔታ:" : "Current visual mode in effect:"}{" "}
                    <strong style={{ color: "var(--text-primary)", textTransform: "capitalize" }}>
                      {resolvedTheme} mode
                    </strong>
                  </span>
                  <span style={{ fontSize: 11.5, color: "var(--text-muted)" }}>
                    Instant live sync enabled
                  </span>
                </div>
              </div>
            </div>

            {/* Language & Regional Localization Card */}
            <div className="card">
              <div className="card-header">
                <div>
                  <div className="card-title" style={{ display: "flex", alignItems: "center", gap: 8 }}>
                    <Globe size={18} style={{ color: "var(--accent)" }} />
                    <span>{locale === "am" ? "የቋንቋ ምርጫ" : "Language & Regional Localization"}</span>
                  </div>
                  <div className="card-description">
                    {locale === "am"
                      ? "የስርዓቱን ቋንቋ ይምረጡ። ሁሉም ምናሌዎች፣ ሪፖርቶች እና ደረሰኞች በዚህ ቋንቋ ይታያሉ"
                      : "Choose the operating language for your dashboard, registers, receipts, and reports."}
                  </div>
                </div>
              </div>
              <div className="card-body" style={{ display: "flex", flexDirection: "column", gap: 14 }}>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 14 }}>
                  {/* English Card */}
                  <button
                    type="button"
                    id="settings-lang-en"
                    onClick={() => setLocale("en")}
                    style={{
                      padding: "18px 16px",
                      borderRadius: "var(--radius-lg)",
                      border: locale === "en" ? "2px solid var(--accent)" : "1px solid var(--border)",
                      background: locale === "en" ? "var(--accent-subtle)" : "var(--bg-elevated)",
                      textAlign: "left",
                      display: "flex",
                      flexDirection: "column",
                      gap: 10,
                      cursor: "pointer",
                      transition: "var(--transition)",
                      position: "relative",
                    }}
                  >
                    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                      <div
                        style={{
                          width: 36,
                          height: 36,
                          borderRadius: "var(--radius-md)",
                          background: "var(--bg-surface)",
                          border: "1px solid var(--border)",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          fontWeight: 800,
                          fontSize: 13,
                          color: "var(--accent)",
                        }}
                      >
                        EN
                      </div>
                      {locale === "en" && (
                        <span
                          style={{
                            display: "inline-flex",
                            alignItems: "center",
                            gap: 4,
                            fontSize: 11,
                            fontWeight: 700,
                            color: "var(--accent)",
                            background: "var(--accent-subtle)",
                            padding: "2px 8px",
                            borderRadius: "var(--radius-full)",
                          }}
                        >
                          <CheckCircle2 size={12} />
                          Active
                        </span>
                      )}
                    </div>
                    <div>
                      <div style={{ fontSize: 14, fontWeight: 700, color: "var(--text-primary)", marginBottom: 4 }}>
                        English (US)
                      </div>
                      <div style={{ fontSize: 12, color: "var(--text-secondary)", lineHeight: 1.45 }}>
                        Primary international layout for bilingual teams, guest menus, and global operations.
                      </div>
                    </div>
                  </button>

                  {/* Amharic Card */}
                  <button
                    type="button"
                    id="settings-lang-am"
                    onClick={() => setLocale("am")}
                    style={{
                      padding: "18px 16px",
                      borderRadius: "var(--radius-lg)",
                      border: locale === "am" ? "2px solid var(--accent)" : "1px solid var(--border)",
                      background: locale === "am" ? "var(--accent-subtle)" : "var(--bg-elevated)",
                      textAlign: "left",
                      display: "flex",
                      flexDirection: "column",
                      gap: 10,
                      cursor: "pointer",
                      transition: "var(--transition)",
                      position: "relative",
                    }}
                  >
                    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                      <div
                        style={{
                          width: 36,
                          height: 36,
                          borderRadius: "var(--radius-md)",
                          background: "var(--bg-surface)",
                          border: "1px solid var(--border)",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          fontWeight: 800,
                          fontSize: 13,
                          color: "var(--accent)",
                        }}
                      >
                        አማ
                      </div>
                      {locale === "am" && (
                        <span
                          style={{
                            display: "inline-flex",
                            alignItems: "center",
                            gap: 4,
                            fontSize: 11,
                            fontWeight: 700,
                            color: "var(--accent)",
                            background: "var(--accent-subtle)",
                            padding: "2px 8px",
                            borderRadius: "var(--radius-full)",
                          }}
                        >
                          <CheckCircle2 size={12} />
                          የነቃ
                        </span>
                      )}
                    </div>
                    <div>
                      <div style={{ fontSize: 14, fontWeight: 700, color: "var(--text-primary)", marginBottom: 4 }}>
                        አማርኛ (Amharic)
                      </div>
                      <div style={{ fontSize: 12, color: "var(--text-secondary)", lineHeight: 1.45 }}>
                        ለኢትዮጵያ ካፌዎች፣ ሆቴሎችና ሬስቶራንቶች ሙሉ በሙሉ የተተረጎመ የካሳና አስተዳደር ሥርዓት።
                      </div>
                    </div>
                  </button>
                </div>

                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    padding: "12px 16px",
                    borderRadius: "var(--radius-md)",
                    background: "var(--bg-elevated)",
                    border: "1px solid var(--border-subtle)",
                    fontSize: 12.5,
                    marginTop: 4,
                  }}
                >
                  <span style={{ color: "var(--text-secondary)" }}>
                    {locale === "am" ? "የተመረጠው ቋንቋ:" : "Selected system language:"}{" "}
                    <strong style={{ color: "var(--text-primary)" }}>
                      {locale === "am" ? "አማርኛ (Amharic)" : "English (US)"}
                    </strong>
                  </span>
                  <span style={{ fontSize: 11.5, color: "var(--text-muted)" }}>
                    {locale === "am" ? "በቅጽበት የሚተገበር" : "Applied instantly everywhere"}
                  </span>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Security Tab */}
        {activeTab === "security" && (
          <div style={{ maxWidth: 560, display: "flex", flexDirection: "column", gap: 20 }}>
            {/* Connected Identity Providers */}
            <div className="card">
              <div className="card-header">
                <div>
                  <div className="card-title" style={{ display: "flex", alignItems: "center", gap: 8 }}>
                    <ShieldCheck size={16} style={{ color: "var(--brand-primary)" }} />
                    {locale === "am" ? "የመግቢያ ዘዴዎች" : "Sign-In Methods"}
                  </div>
                  <div className="card-description">
                    {locale === "am" ? "ከመለያዎ ጋር የተገናኙ የማረጋገጫ ዘዴዎች" : "Linked authentication providers for your account"}
                  </div>
                </div>
              </div>
              <div className="card-body" style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                {loadingAccount ? (
                  <div style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13, color: "var(--text-muted)" }}>
                    <span className="spinner" /> {locale === "am" ? "የማረጋገጫ ዘዴዎች በመጫን ላይ…" : "Loading authentication methods…"}
                  </div>
                ) : (
                  <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                    {providers.includes("google") && (
                      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "10px 14px", background: "var(--bg-elevated)", border: "1px solid var(--border)", borderRadius: "var(--radius-sm)" }}>
                        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                          <svg width="18" height="18" viewBox="0 0 24 24">
                            <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                            <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                            <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" />
                            <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" />
                          </svg>
                          <div>
                            <div style={{ fontSize: 13, fontWeight: 600, color: "var(--text-primary)" }}>Google Account</div>
                            <div style={{ fontSize: 12, color: "var(--text-muted)" }}>
                              {locale === "am" ? "የተገናኘው በ " : "Connected as "} {session?.user?.email}
                            </div>
                          </div>
                        </div>
                        <span className="badge badge-success" style={{ fontSize: 11, display: "flex", alignItems: "center", gap: 4 }}>
                          <CheckCircle2 size={12} /> {locale === "am" ? "ተገናኝቷል" : "Connected"}
                        </span>
                      </div>
                    )}


                    {hasPassword && (
                      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "10px 14px", background: "var(--bg-elevated)", border: "1px solid var(--border)", borderRadius: "var(--radius-sm)" }}>
                        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                          <Lock size={18} style={{ color: "var(--text-secondary)" }} />
                          <div>
                            <div style={{ fontSize: 13, fontWeight: 600, color: "var(--text-primary)" }}>
                              {locale === "am" ? "ኢሜይል እና የይለፍ ቃል" : "Email & Password"}
                            </div>
                            <div style={{ fontSize: 12, color: "var(--text-muted)" }}>
                              {locale === "am" ? "በይለፍ ቃል ማረጋገጫ የነቃ ነው" : "Active with password authentication"}
                            </div>
                          </div>
                        </div>
                        <span className="badge badge-success" style={{ fontSize: 11, display: "flex", alignItems: "center", gap: 4 }}>
                          <CheckCircle2 size={12} /> {locale === "am" ? "ተዋቅሯል" : "Configured"}
                        </span>
                      </div>
                    )}

                    {!hasPassword && providers.length > 0 && !loadingAccount && (
                      <div style={{ fontSize: 12, color: "var(--text-muted)", marginTop: 4, lineHeight: 1.5 }}>
                        {locale === "am"
                          ? "ℹ️ መለያዎ በአሁኑ ጊዜ በማህበራዊ ድረ-ገጾች በኩል ይገባል። በቀጥታ በኢሜይልና በይለፍ ቃል ለመግባት ከታች የይለፍ ቃል ማዘጋጀት ይችላሉ።"
                          : "ℹ️ Your account currently logs in via social authentication. You can add a password below to enable direct email and password sign-in."}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>

            {/* Password Management */}
            <div className="card">
              <div className="card-header">
                <div>
                  <div className="card-title">
                    {hasPassword
                      ? (locale === "am" ? "የይለፍ ቃል ቀይር" : "Change Password")
                      : (locale === "am" ? "አዲስ የይለፍ ቃል አዘጋጅ" : "Set Account Password")}
                  </div>
                  <div className="card-description">
                    {hasPassword
                      ? (locale === "am" ? "መለያዎ ጠንካራ እና የተለየ የይለፍ ቃል መጠቀሙን ያረጋግጡ" : "Ensure your account is using a strong, unique password")
                      : (locale === "am" ? "በቀጥታ በኢሜይልና በይለፍ ቃል ለመግባት አዲስ የይለፍ ቃል ይፍጠሩ" : "Create a password to enable direct email and password login alongside social sign-in")}
                  </div>
                </div>
              </div>
              <form onSubmit={hasPassword ? handleChangePassword : handleSetPassword}>
                <div className="card-body" style={{ display: "flex", flexDirection: "column", gap: 16 }}>
                  {pwSaved && (
                    <div className="alert alert-success" style={{ display: "flex", alignItems: "center", gap: 8 }}>
                      <CheckCircle2 size={16} />
                      <span>
                        {hasPassword
                          ? (locale === "am" ? "የይለፍ ቃል በተሳካ ሁኔታ ተቀይሯል።" : "Password changed successfully.")
                          : (locale === "am" ? "የይለፍ ቃል በተሳካ ሁኔታ ተቀምጧል! አሁን በኢሜይልና በይለፍ ቃል መግባት ይችላሉ።" : "Password set successfully! You can now log in with email and password.")}
                      </span>
                    </div>
                  )}
                  {pwError && <div className="alert alert-error">{pwError}</div>}

                  {hasPassword ? (
                    <div className="form-group">
                      <label className="form-label" htmlFor="current-password">
                        {locale === "am" ? "የአሁኑ የይለፍ ቃል" : "Current password"}
                      </label>
                      <div style={{ position: "relative" }}>
                        <input
                          id="current-password"
                          type={showCurrentPassword ? "text" : "password"}
                          className="form-input"
                          value={currentPassword}
                          onChange={(e) => setCurrentPassword(e.target.value)}
                          placeholder={locale === "am" ? "የአሁኑን የይለፍ ቃል ያስገቡ" : "Your current password"}
                          style={{ paddingRight: 40 }}
                          required
                        />
                        <button
                          type="button"
                          id="btn-toggle-current-password"
                          className="password-toggle-btn"
                          onClick={() => setShowCurrentPassword((prev) => !prev)}
                          aria-label={showCurrentPassword ? (locale === "am" ? "የይለፍ ቃል ደብቅ" : "Hide password") : (locale === "am" ? "የይለፍ ቃል አሳይ" : "Show password")}
                          title={showCurrentPassword ? (locale === "am" ? "የይለፍ ቃል ደብቅ" : "Hide password") : (locale === "am" ? "የይለፍ ቃል አሳይ" : "Show password")}
                        >
                          {showCurrentPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div style={{ padding: 12, background: "var(--bg-elevated)", border: "1px solid var(--border-subtle)", borderRadius: "var(--radius-sm)", fontSize: 13, color: "var(--text-secondary)" }}>
                      <Key size={14} style={{ display: "inline", verticalAlign: "middle", marginRight: 6, color: "var(--accent)" }} />
                      <strong>{locale === "am" ? "የይለፍ ቃል አልተዘጋጀም፡" : "No password set:"}</strong>{" "}
                      {locale === "am"
                        ? `መለያዎን በማህበራዊ ድረ-ገጾች (${providers.join(", ")}) የከፈቱት ነዎት። እዚህ የይለፍ ቃል በማዘጋጀት በሁለቱም ዘዴዎች መግባት ይችላሉ።`
                        : `You originally signed up using social authentication (${providers.join(", ")}). Setting a password here will let you log in using both methods.`}
                    </div>
                  )}

                  <div className="form-group">
                    <label className="form-label" htmlFor="new-password">
                      {locale === "am" ? "አዲስ የይለፍ ቃል" : "New password"}
                    </label>
                    <div style={{ position: "relative" }}>
                      <input
                        id="new-password"
                        type={showNewPassword ? "text" : "password"}
                        className="form-input"
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        placeholder={locale === "am" ? "ቢያንስ 8 ፊደላት" : "At least 8 characters"}
                        style={{ paddingRight: 40 }}
                        required
                        minLength={8}
                      />
                      <button
                        type="button"
                        id="btn-toggle-settings-new-password"
                        className="password-toggle-btn"
                        onClick={() => setShowNewPassword((prev) => !prev)}
                        aria-label={showNewPassword ? (locale === "am" ? "የይለፍ ቃል ደብቅ" : "Hide password") : (locale === "am" ? "የይለፍ ቃል አሳይ" : "Show password")}
                        title={showNewPassword ? (locale === "am" ? "የይለፍ ቃል ደብቅ" : "Hide password") : (locale === "am" ? "የይለፍ ቃል አሳይ" : "Show password")}
                      >
                        {showNewPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                      </button>
                    </div>
                  </div>
                  <div className="form-group">
                    <label className="form-label" htmlFor="confirm-password">
                      {locale === "am" ? "አዲሱን የይለፍ ቃል አረጋግጥ" : "Confirm new password"}
                    </label>
                    <div style={{ position: "relative" }}>
                      <input
                        id="confirm-password"
                        type={showConfirmPassword ? "text" : "password"}
                        className="form-input"
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        placeholder={locale === "am" ? "አዲሱን የይለፍ ቃል ይድገሙ" : "Repeat new password"}
                        style={{ paddingRight: 40 }}
                        required
                      />
                      <button
                        type="button"
                        id="btn-toggle-settings-confirm-password"
                        className="password-toggle-btn"
                        onClick={() => setShowConfirmPassword((prev) => !prev)}
                        aria-label={showConfirmPassword ? (locale === "am" ? "የይለፍ ቃል ደብቅ" : "Hide password") : (locale === "am" ? "የይለፍ ቃል አሳይ" : "Show password")}
                        title={showConfirmPassword ? (locale === "am" ? "የይለፍ ቃል ደብቅ" : "Hide password") : (locale === "am" ? "የይለፍ ቃል አሳይ" : "Show password")}
                      >
                        {showConfirmPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                      </button>
                    </div>
                  </div>
                </div>
                <div className="card-footer">
                  <button
                    id={hasPassword ? "btn-change-password" : "btn-set-password"}
                    type="submit"
                    className="btn btn-primary btn-sm"
                    disabled={pwSaving}
                  >
                    {pwSaving ? <span className="spinner" /> : <Key size={14} />}
                    {pwSaving
                      ? (locale === "am" ? "በመመዝገብ ላይ…" : "Saving…")
                      : (hasPassword
                          ? (locale === "am" ? "የይለፍ ቃል አዘምን" : "Update password")
                          : (locale === "am" ? "የይለፍ ቃል መዝግብ" : "Set password"))}
                  </button>
                </div>
              </form>
            </div>

            {/* Danger Zone Link */}
            <div className="card" style={{ borderColor: "var(--danger)" }}>
              <div className="card-header">
                <div>
                  <div className="card-title" style={{ color: "var(--danger)" }}>
                    <AlertTriangle size={16} style={{ display: "inline", marginRight: 8 }} />
                    {locale === "am" ? "አደጋ ዞን" : "Danger Zone"}
                  </div>
                  <div className="card-description">
                    {locale === "am" ? "የማይቀለበሱ የመለያ እርምጃዎች" : "Irreversible account actions"}
                  </div>
                </div>
              </div>
              <div className="card-body">
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 16 }}>
                  <div>
                    <div style={{ fontSize: 14, fontWeight: 600, color: "var(--text-primary)", marginBottom: 4 }}>
                      {locale === "am" ? "መለያ አጥፋ" : "Delete account"}
                    </div>
                    <div style={{ fontSize: 13, color: "var(--text-secondary)" }}>
                      {locale === "am"
                        ? "መለያዎን እና ሁሉንም ተዛማጅ መረጃዎች እስከመጨረሻው ያጥፉ። ይህ ድርጊት አይቀለበስም።"
                        : "Permanently delete your account and all associated data. This cannot be undone."}
                    </div>
                  </div>
                  <button
                    id="btn-delete-account"
                    type="button"
                    className="btn btn-danger btn-sm"
                    style={{ flexShrink: 0 }}
                    onClick={() => setActiveTab("danger")}
                  >
                    {locale === "am" ? "ወደ መለያ ማጥፊያ ሂድ" : "Go to Delete Account"}
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Business Hours Tab */}
        {activeTab === "business_hours" && (
          <div style={{ maxWidth: 640 }}>
            <div className="card">
              <div className="card-header">
                <div>
                  <div className="card-title">
                    {locale === "am" ? "የድርጅቱ የስራ እና የአገልግሎት ሰዓታት" : "Company Business & Operating Hours"}
                  </div>
                  <div className="card-description">
                    {locale === "am"
                      ? "ለካፌ/ሬስቶራንት እና ለሆቴል አገልግሎቶች የቀን መክፈቻና መዝጊያ ሰዓታትን ይወስኑ"
                      : "Set daily opening and closing hours for café dining and hotel lodging operations"}
                  </div>
                </div>
              </div>
              <form onSubmit={handleSaveHours}>
                <div className="card-body" style={{ display: "flex", flexDirection: "column", gap: 18 }}>
                  {hoursSaved && (
                    <div className="alert alert-success" style={{ display: "flex", alignItems: "center", gap: 8 }}>
                      <CheckCircle2 size={16} />
                      <span>{locale === "am" ? "የስራ ሰዓታት በተሳካ ሁኔታ ተቀምጧል።" : "Company business hours saved successfully."}</span>
                    </div>
                  )}
                  {hoursError && (
                    <div className="alert alert-error">{hoursError}</div>
                  )}

                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>
                    <div className="form-group">
                      <label className="form-label" htmlFor="company-opening-time">
                        {locale === "am" ? "የመክፈቻ / መጀመሪያ ሰዓት" : "Start / Opening Time"}
                      </label>
                      <input
                        id="company-opening-time"
                        type="time"
                        className="form-input"
                        value={openingTime}
                        onChange={(e) => setOpeningTime(e.target.value)}
                        required
                      />
                      <span className="form-hint">
                        {locale === "am" ? "የጠዋት አገልግሎት መጀመሪያ (ለምሳሌ 07:00 ጠዋት)" : "Daily morning service commencement (e.g. 07:00 AM)."}
                      </span>
                      {openingTime && (
                        <span
                          style={{
                            display: "inline-flex",
                            alignItems: "center",
                            gap: 5,
                            marginTop: 6,
                            padding: "3px 10px",
                            background: "var(--accent-subtle)",
                            borderRadius: "var(--radius-sm)",
                            fontSize: 12,
                            fontWeight: 600,
                            color: "var(--accent)",
                            letterSpacing: 0.2,
                          }}
                        >
                          <Clock size={11} />
                          {formatOperatingTimeInEthiopian(openingTime, locale)}
                        </span>
                      )}
                    </div>

                    <div className="form-group">
                      <label className="form-label" htmlFor="company-closing-time">
                        {locale === "am" ? "የመዝጊያ / ማብቂያ ሰዓት" : "Closing / End Time"}
                      </label>
                      <input
                        id="company-closing-time"
                        type="time"
                        className="form-input"
                        value={closingTime}
                        onChange={(e) => setClosingTime(e.target.value)}
                        required
                      />
                      <span className="form-hint">
                        {locale === "am" ? "የማታ አገልግሎትና የወጥ ቤት መዝጊያ (ለምሳሌ 23:00 ማታ)" : "Nightly service shutdown & kitchen close (e.g. 23:00 PM)."}
                      </span>
                      {closingTime && (
                        <span
                          style={{
                            display: "inline-flex",
                            alignItems: "center",
                            gap: 5,
                            marginTop: 6,
                            padding: "3px 10px",
                            background: "var(--accent-subtle)",
                            borderRadius: "var(--radius-sm)",
                            fontSize: 12,
                            fontWeight: 600,
                            color: "var(--accent)",
                            letterSpacing: 0.2,
                          }}
                        >
                          <Clock size={11} />
                          {formatOperatingTimeInEthiopian(closingTime, locale)}
                        </span>
                      )}
                    </div>
                  </div>

                  <div
                    style={{
                      padding: "12px 16px",
                      background: "var(--bg-elevated)",
                      borderRadius: "var(--radius-sm)",
                      border: "1px solid var(--border)",
                      fontSize: 12.5,
                      color: "var(--text-secondary)",
                      lineHeight: 1.5,
                    }}
                  >
                    <Clock size={14} style={{ display: "inline", verticalAlign: "middle", marginRight: 6, color: "var(--accent)" }} />
                    <strong>{locale === "am" ? "የስራ መርሃግብር፡" : "Operational Schedule:"}</strong>{" "}
                    {locale === "am"
                      ? "የስራ ሰዓታት የወጥ ቤት ክፍሎች የሚከፈቱበትን፣ የሰራተኞች ፈረቃ የሚሰራበትንና የኦንላይን QR ሜኑ እና የክፍል ማስያዣ አገልግሎት ትዕዛዝ የሚቀበሉበትን ሰዓት ይወስናል።"
                      : "Business hours define when kitchen stations are active, staff shifts operate, and when the online QR menu and room booking portal accept live customer orders."}
                  </div>
                </div>

                <div className="card-footer">
                  <button
                    type="submit"
                    className="btn btn-primary"
                    disabled={hoursSaving}
                    style={{ display: "flex", alignItems: "center", gap: 6 }}
                  >
                    <Save size={15} />
                    <span>{hoursSaving ? (locale === "am" ? "በመመዝገብ ላይ…" : "Saving Hours…") : (locale === "am" ? "የስራ ሰዓታትን መዝግብ" : "Save Business Hours")}</span>
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Ethiopian Ministry of Revenues (MOR / ERCA) Fiscal Machine Tab */}
        {activeTab === "fiscal" && (
          <div style={{ maxWidth: 760 }}>
            {/* Live Fiscal Memory Overview Banner */}
            <div
              className="card"
              style={{
                marginBottom: 20,
                background: "var(--bg-elevated)",
                border: "1px solid var(--border)",
                padding: "18px 22px",
              }}
            >
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 14 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                  <ShieldCheck size={22} style={{ color: fiscalMode === "TRAINING_NON_FISCAL" ? "var(--warning)" : "var(--success)" }} />
                  <div>
                    <h3 style={{ margin: 0, fontSize: 16, fontWeight: 800 }}>
                      {locale === "am" ? "የገቢዎች ይፋዊ ፊስካል ማህደረ-ትውስታ" : "Official MOR Fiscal Memory Status"}
                    </h3>
                    <div style={{ fontSize: 12, color: "var(--text-muted)", marginTop: 2 }}>
                      {mrc ? `MRC: ${mrc} • TIN: ${tinNumber || "Not Set"}` : (locale === "am" ? "የካሽ ማሽን ገና አልተመዘገበም" : "Fiscal machine registration pending")}
                    </div>
                  </div>
                </div>
                <span
                  style={{
                    fontSize: 11,
                    fontWeight: 700,
                    padding: "4px 10px",
                    borderRadius: 12,
                    background: fiscalMode === "HARDWARE_FISCAL_PRINTER"
                      ? "var(--success-subtle, rgba(16, 185, 129, 0.15))"
                      : fiscalMode === "VIRTUAL_MOR_RECEIPT"
                      ? "var(--info-subtle, rgba(56, 189, 248, 0.15))"
                      : "var(--warning-subtle, rgba(245, 158, 11, 0.15))",
                    color: fiscalMode === "HARDWARE_FISCAL_PRINTER"
                      ? "var(--success)"
                      : fiscalMode === "VIRTUAL_MOR_RECEIPT"
                      ? "var(--info, #38bdf8)"
                      : "var(--warning)",
                    border: "1px solid currentColor",
                  }}
                >
                  {fiscalMode === "HARDWARE_FISCAL_PRINTER"
                    ? "HARDWARE FISCAL PRINTER"
                    : fiscalMode === "VIRTUAL_MOR_RECEIPT"
                    ? "VIRTUAL MOR E-RECEIPTS"
                    : "TRAINING MODE"}
                </span>
              </div>

              {/* Fiscal Counters Grid */}
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: 12 }}>
                <div style={{ background: "var(--bg-base)", padding: "12px 14px", borderRadius: "var(--radius-md)", border: "1px solid var(--border-subtle)" }}>
                  <div style={{ fontSize: 11, color: "var(--text-muted)", textTransform: "uppercase", fontWeight: 700 }}>
                    {locale === "am" ? "የመጨረሻው ደረሰኝ (FS No.)" : "Last Fiscal Sales (FS)"}
                  </div>
                  <div style={{ fontSize: 18, fontWeight: 900, color: "var(--text-primary)", marginTop: 4 }}>
                    FS-{String(fiscalCounters?.lastFsNumber || 0).padStart(6, "0")}
                  </div>
                </div>

                <div style={{ background: "var(--bg-base)", padding: "12px 14px", borderRadius: "var(--radius-md)", border: "1px solid var(--border-subtle)" }}>
                  <div style={{ fontSize: 11, color: "var(--text-muted)", textTransform: "uppercase", fontWeight: 700 }}>
                    {locale === "am" ? "የዜድ ቆጣሪ (Z-Counter)" : "Fiscal Z-Counter"}
                  </div>
                  <div style={{ fontSize: 18, fontWeight: 900, color: "var(--text-primary)", marginTop: 4 }}>
                    Z-{String(fiscalCounters?.lastZNumber || 0).padStart(4, "0")}
                  </div>
                </div>

                <div style={{ background: "var(--bg-base)", padding: "12px 14px", borderRadius: "var(--radius-md)", border: "1px solid var(--border-subtle)" }}>
                  <div style={{ fontSize: 11, color: "var(--text-muted)", textTransform: "uppercase", fontWeight: 700 }}>
                    {locale === "am" ? "የማይሰረዝ ጠቅላላ (GT)" : "Cumulative Grand Total (GT)"}
                  </div>
                  <div style={{ fontSize: 18, fontWeight: 900, color: "var(--accent)", marginTop: 4 }}>
                    {(fiscalCounters?.grandTotalETB || 0).toLocaleString()} ETB
                  </div>
                </div>
              </div>
            </div>

            {/* Fiscal Setup Form */}
            <div className="card">
              <div className="card-header">
                <div>
                  <div className="card-title">
                    {t("fiscalSettingsTitle")}
                  </div>
                  <div className="card-description">
                    {t("fiscalSettingsSubtitle")}
                  </div>
                </div>
              </div>

              <form onSubmit={handleSaveFiscal}>
                <div className="card-body" style={{ display: "flex", flexDirection: "column", gap: 18 }}>
                  {fiscalSaved && (
                    <div className="alert alert-success" style={{ display: "flex", alignItems: "center", gap: 8 }}>
                      <CheckCircle2 size={16} />
                      {t("fiscalSavedSuccess")}
                    </div>
                  )}

                  {fiscalError && (
                    <div className="alert alert-error" style={{ display: "flex", alignItems: "center", gap: 8 }}>
                      <AlertTriangle size={16} />
                      {fiscalError}
                    </div>
                  )}

                  {/* Section A: Tax Identity */}
                  <div>
                    <h4 style={{ fontSize: 13.5, fontWeight: 700, marginBottom: 10, color: "var(--text-primary)" }}>
                      1. {locale === "am" ? "የግብር ከፋይ እና የተጨማሪ እሴት ታክስ (VAT) መረጃ" : "Taxpayer & VAT Identification"}
                    </h4>
                    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14 }}>
                      <div className="form-group">
                        <label className="form-label" htmlFor="fiscal-tin">
                          {t("fiscalTin")} *
                        </label>
                        <input
                          id="fiscal-tin"
                          type="text"
                          maxLength={10}
                          className="form-input"
                          placeholder={t("fiscalTinPlaceholder")}
                          value={tinNumber}
                          onChange={(e) => setTinNumber(e.target.value.replace(/\D/g, ""))}
                        />
                        <div style={{ fontSize: 11, color: "var(--text-muted)", marginTop: 4 }}>
                          {locale === "am" ? "በገቢዎች የተሰጠ 10 አሃዝ የቲን ቁጥር" : "10 numeric digits assigned by MOR"}
                        </div>
                      </div>

                      <div className="form-group">
                        <label className="form-label" htmlFor="fiscal-vat">
                          {t("fiscalVatNo")}
                        </label>
                        <input
                          id="fiscal-vat"
                          type="text"
                          className="form-input"
                          placeholder={t("fiscalVatNoPlaceholder")}
                          value={vatNumber}
                          onChange={(e) => setVatNumber(e.target.value)}
                        />
                        <div style={{ fontSize: 11, color: "var(--text-muted)", marginTop: 4 }}>
                          {locale === "am" ? "የቫት ምዝገባ ቁጥር" : "VAT certificate number"}
                        </div>
                      </div>
                    </div>

                    <div style={{ marginTop: 10 }}>
                      <label style={{ display: "flex", alignItems: "center", gap: 8, cursor: "pointer", fontSize: 13 }}>
                        <input
                          type="checkbox"
                          checked={isVatRegistered}
                          onChange={(e) => setIsVatRegistered(e.target.checked)}
                          style={{ width: 16, height: 16, accentColor: "var(--accent)" }}
                        />
                        <span style={{ fontWeight: 600 }}>{t("fiscalIsVatRegistered")}</span>
                      </label>
                      <div style={{ fontSize: 11.5, color: "var(--text-muted)", marginLeft: 24, marginTop: 2 }}>
                        {locale === "am"
                          ? "ይህ ሲበራ በሽያጭ ደረሰኞች ላይ 15% ተጨማሪ እሴት ታክስ (Category A) ይሰላል።"
                          : "When enabled, 15% VAT is calculated on Category A menu sales."}
                      </div>
                    </div>
                  </div>

                  <div style={{ borderTop: "1px solid var(--border-subtle)" }} />

                  {/* Section B: Machine Registration */}
                  <div>
                    <h4 style={{ fontSize: 13.5, fontWeight: 700, marginBottom: 10, color: "var(--text-primary)" }}>
                      2. {locale === "am" ? "የካሽ መመዝገቢያ ማሽን እና ተርሚናል መለያ" : "Machine Registration Code (MRC) & Terminal"}
                    </h4>
                    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 14 }}>
                      <div className="form-group">
                        <label className="form-label" htmlFor="fiscal-mrc">
                          {t("fiscalMrc")} *
                        </label>
                        <input
                          id="fiscal-mrc"
                          type="text"
                          className="form-input"
                          placeholder={t("fiscalMrcPlaceholder")}
                          value={mrc}
                          onChange={(e) => setMrc(e.target.value.toUpperCase())}
                        />
                        <div style={{ fontSize: 11, color: "var(--text-muted)", marginTop: 4 }}>
                          {locale === "am" ? "ምሳሌ፡ ETB01234567" : "e.g. ETB01234567"}
                        </div>
                      </div>

                      <div className="form-group">
                        <label className="form-label" htmlFor="fiscal-terminal">
                          {t("fiscalTerminalId")}
                        </label>
                        <input
                          id="fiscal-terminal"
                          type="text"
                          className="form-input"
                          placeholder="TERM-01"
                          value={terminalId}
                          onChange={(e) => setTerminalId(e.target.value)}
                        />
                      </div>

                      <div className="form-group">
                        <label className="form-label" htmlFor="fiscal-serial">
                          {t("fiscalDeviceSerial")}
                        </label>
                        <input
                          id="fiscal-serial"
                          type="text"
                          className="form-input"
                          placeholder="SN-98765432"
                          value={deviceSerial}
                          onChange={(e) => setDeviceSerial(e.target.value)}
                        />
                      </div>
                    </div>
                  </div>

                  <div style={{ borderTop: "1px solid var(--border-subtle)" }} />

                  {/* Section C: Operating Mode */}
                  <div>
                    <h4 style={{ fontSize: 13.5, fontWeight: 700, marginBottom: 10, color: "var(--text-primary)" }}>
                      3. {t("fiscalMode")}
                    </h4>
                    <div style={{ display: "grid", gridTemplateColumns: "1fr", gap: 10 }}>
                      {[
                        {
                          id: "VIRTUAL_MOR_RECEIPT",
                          title: t("fiscalModeVirtual"),
                          desc: locale === "am"
                            ? "አካላዊ ፕሪንተር ሳያስፈልግ ይፋዊ የገቢዎች ደረሰኝ ከነQR ኮድ ማረጋገጫና የማይሰረዝ ቆጣሪ ጋር ያትማል።"
                            : "Generates certified MOR 80mm thermal receipts with verification QR code and sequential FS numbers directly in browser.",
                          badge: "RECOMMENDED FOR WEB POS",
                        },
                        {
                          id: "HARDWARE_FISCAL_PRINTER",
                          title: t("fiscalModeHardware"),
                          desc: locale === "am"
                            ? "በUSB ወይም RS232 COM ፖርት የተገናኘ የኢትዮጵያ የካሽ ማሽን (Daisy, Datecs, Incotex) በቀጥታ ትዕዛዝ ይቀበላል።"
                            : "Transmits fiscal commands directly to attached Ethiopian fiscal cash register via Web Serial API.",
                          badge: "USB / COM SERIAL",
                        },
                        {
                          id: "TRAINING_NON_FISCAL",
                          title: t("fiscalModeTraining"),
                          desc: locale === "am"
                            ? "ለሰራተኞች ልምምድ የሚሆን የሙከራ ሁኔታ፤ ህጋዊ ደረሰኝ አይቆጠርም።"
                            : "Practice mode for training staff; receipts are marked with TRAINING MODE watermark.",
                          badge: "NON-FISCAL",
                        },
                      ].map((m) => (
                        <div
                          key={m.id}
                          onClick={() => setFiscalMode(m.id as FiscalMode)}
                          style={{
                            padding: "12px 14px",
                            borderRadius: "var(--radius-md)",
                            background: fiscalMode === m.id ? "var(--accent-subtle, rgba(54, 200, 25, 0.12))" : "var(--bg-elevated)",
                            border: `1.5px solid ${fiscalMode === m.id ? "var(--accent)" : "var(--border-subtle)"}`,
                            cursor: "pointer",
                            display: "flex",
                            justifyContent: "space-between",
                            alignItems: "center",
                          }}
                        >
                          <div>
                            <div style={{ fontSize: 13.5, fontWeight: 700, color: fiscalMode === m.id ? "var(--accent)" : "var(--text-primary)" }}>
                              {m.title}
                            </div>
                            <div style={{ fontSize: 11.5, color: "var(--text-muted)", marginTop: 2 }}>
                              {m.desc}
                            </div>
                          </div>
                          <span style={{ fontSize: 10, fontWeight: 700, padding: "2px 8px", borderRadius: 4, background: "var(--bg-base)", border: "1px solid var(--border-subtle)", whiteSpace: "nowrap" }}>
                            {m.badge}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Section D: Hardware Settings & Web Serial Connection Test */}
                  {fiscalMode === "HARDWARE_FISCAL_PRINTER" && (
                    <div style={{ background: "var(--bg-base)", padding: 14, borderRadius: "var(--radius-md)", border: "1px solid var(--border)" }}>
                      <h4 style={{ fontSize: 13, fontWeight: 700, marginBottom: 10, display: "flex", alignItems: "center", gap: 6 }}>
                        <Cpu size={15} style={{ color: "var(--accent)" }} />
                        <span>{locale === "am" ? "የአካላዊ ፕሪንተር ዝርዝር ማስተካከያ" : "Fiscal Hardware Printer Protocol"}</span>
                      </h4>

                      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14, marginBottom: 12 }}>
                        <div className="form-group">
                          <label className="form-label">{t("fiscalPrinterModel")}</label>
                          <select
                            className="form-input"
                            value={printerProtocol}
                            onChange={(e) => setPrinterProtocol(e.target.value as FiscalPrinterProtocol)}
                          >
                            <option value="DAISY">Daisy (Expert / Compact)</option>
                            <option value="DATECS">Datecs (FP-700 / DP-25)</option>
                            <option value="INCOTEX">Incotex (133 / 777)</option>
                            <option value="TREMOL">Tremol EFD</option>
                            <option value="ESC_POS">Generic 80mm ESC/POS Fiscal</option>
                          </select>
                        </div>

                        <div className="form-group">
                          <label className="form-label">{t("fiscalBaudRate")}</label>
                          <select
                            className="form-input"
                            value={baudRate}
                            onChange={(e) => setBaudRate(Number(e.target.value))}
                          >
                            <option value={9600}>9600 bps (Standard)</option>
                            <option value={19200}>19200 bps</option>
                            <option value={38400}>38400 bps</option>
                            <option value={115200}>115200 bps (High Speed USB)</option>
                          </select>
                        </div>
                      </div>

                      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", paddingTop: 8, borderTop: "1px dashed var(--border-subtle)" }}>
                        <div style={{ fontSize: 11.5, color: "var(--text-muted)" }}>
                          {isWebSerialSupported()
                            ? "✓ Web Serial API Supported in this browser"
                            : "⚠️ Web Serial requires Chrome or Edge on desktop"}
                        </div>
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={handleTestPrinterConnection}
                          disabled={testingDevice || !isWebSerialSupported()}
                          style={{ display: "flex", alignItems: "center", gap: 6 }}
                        >
                          <Cpu size={14} />
                          <span>{testingDevice ? "Testing..." : t("fiscalTestConnection")}</span>
                        </button>
                      </div>

                      {testDeviceStatus && (
                        <div style={{ fontSize: 12, marginTop: 8, color: "var(--info, #38bdf8)", fontWeight: 600 }}>
                          {testDeviceStatus}
                        </div>
                      )}
                    </div>
                  )}

                  <div style={{ borderTop: "1px solid var(--border-subtle)" }} />

                  {/* Section E: Business Legal Registration */}
                  <div>
                    <h4 style={{ fontSize: 13.5, fontWeight: 700, marginBottom: 10, color: "var(--text-primary)" }}>
                      4. {locale === "am" ? "የድርጅት ይፋዊ ምዝገባ እና ቅርንጫፍ መረጃ" : "Registered Business & Tax Office Profile"}
                    </h4>
                    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14 }}>
                      <div className="form-group">
                        <label className="form-label">{t("fiscalLegalName")}</label>
                        <input
                          type="text"
                          className="form-input"
                          placeholder="e.g. Abyssinia Hospitality PLC"
                          value={businessLegalName}
                          onChange={(e) => setBusinessLegalName(e.target.value)}
                        />
                      </div>

                      <div className="form-group">
                        <label className="form-label">{t("fiscalTradeName")}</label>
                        <input
                          type="text"
                          className="form-input"
                          placeholder="e.g. Blue Nile Cafe & Lounge"
                          value={tradeName}
                          onChange={(e) => setTradeName(e.target.value)}
                        />
                      </div>

                      <div className="form-group">
                        <label className="form-label">{t("fiscalTaxOffice")}</label>
                        <input
                          type="text"
                          className="form-input"
                          placeholder="e.g. Bole Subcity MOR Branch"
                          value={taxOffice}
                          onChange={(e) => setTaxOffice(e.target.value)}
                        />
                      </div>

                      <div className="form-group">
                        <label className="form-label">{t("fiscalAddress")}</label>
                        <input
                          type="text"
                          className="form-input"
                          placeholder="e.g. Bole Medhanialem, Addis Ababa"
                          value={businessAddress}
                          onChange={(e) => setBusinessAddress(e.target.value)}
                        />
                      </div>
                    </div>
                  </div>
                </div>

                <div className="card-footer" style={{ display: "flex", justifyContent: "flex-end" }}>
                  <button
                    type="submit"
                    className="btn btn-primary btn-sm"
                    disabled={fiscalSaving}
                    style={{ display: "flex", alignItems: "center", gap: 6 }}
                  >
                    <Save size={14} />
                    <span>{fiscalSaving ? (locale === "am" ? "በመመዝገብ ላይ..." : "Saving...") : t("fiscalSaveBtn")}</span>
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Notifications Tab */}
        {activeTab === "notifications" && (
          <div style={{ maxWidth: 640, display: "flex", flexDirection: "column", gap: 20 }}>
            {/* Feedback Banners */}
            {notifSaved && (
              <div
                style={{
                  padding: "12px 16px",
                  borderRadius: "var(--radius-md)",
                  background: "var(--success-subtle)",
                  border: "1px solid var(--success)",
                  color: "var(--success)",
                  fontSize: 13.5,
                  fontWeight: 600,
                  display: "flex",
                  alignItems: "center",
                  gap: 10,
                }}
              >
                <CheckCircle2 size={18} />
                <span>
                  {locale === "am"
                    ? "የማሳወቂያ ምርጫዎችዎ በተሳካ ሁኔታ ተመዝግበዋል!"
                    : "Notification preferences saved successfully!"}
                </span>
              </div>
            )}

            {notifError && (
              <div
                style={{
                  padding: "12px 16px",
                  borderRadius: "var(--radius-md)",
                  background: "var(--danger-subtle)",
                  border: "1px solid var(--danger)",
                  color: "var(--danger)",
                  fontSize: 13.5,
                  fontWeight: 600,
                  display: "flex",
                  alignItems: "center",
                  gap: 10,
                }}
              >
                <AlertTriangle size={18} />
                <span>{notifError}</span>
              </div>
            )}

            {testSuccess && (
              <div
                style={{
                  padding: "12px 16px",
                  borderRadius: "var(--radius-md)",
                  background: "var(--accent-subtle)",
                  border: "1px solid var(--accent)",
                  color: "var(--accent)",
                  fontSize: 13.5,
                  fontWeight: 600,
                  display: "flex",
                  alignItems: "center",
                  gap: 10,
                }}
              >
                <Bell size={18} />
                <span>{testSuccess}</span>
              </div>
            )}

            {/* Section 1: Real-Time Operational Signals */}
            <div className="card">
              <div className="card-header">
                <div>
                  <div className="card-title">
                    {locale === "am" ? "የስራ እንቅስቃሴ ማሳወቂያዎች" : "Operational Live Alerts"}
                  </div>
                  <div className="card-description">
                    {locale === "am"
                      ? "የደንበኛ ጥሪዎችን፣ አዳዲስ ትዕዛዞችንና የዕቃ ክምችት ማስጠንቀቂያዎችን ይቆጣጠሩ"
                      : "Control live popups and signals for table calls, incoming orders, and inventory"}
                  </div>
                </div>
              </div>

              <div className="card-body" style={{ display: "flex", flexDirection: "column", gap: 0 }}>
                {[
                  {
                    key: "serviceCalls" as const,
                    id: "pref-service-calls",
                    label: locale === "am" ? "የደንበኛ ጠረጴዛ ደወል ጥሪዎች" : "Table Service Bell Calls",
                    desc: locale === "am" ? "ደንበኞች አስተናጋጅ፣ ተጨማሪ እንጀራ፣ ውሃ ወይም ሂሳብ ሲጠይቁ" : "When a guest at a table requests waiter assistance, injera, water, or bill",
                  },
                  {
                    key: "newOrders" as const,
                    id: "pref-new-orders",
                    label: locale === "am" ? "አዳዲስ የወጥ ቤትና ባር ትዕዛዞች" : "Kitchen & Bar Orders",
                    desc: locale === "am" ? "አዲስ ትዕዛዝ በPOS ወይም በደንበኛ ሲገባ" : "Real-time alerts when new orders are placed",
                  },
                  {
                    key: "lowStock" as const,
                    id: "pref-low-stock",
                    label: locale === "am" ? "አነስተኛ የዕቃ ክምችት ማስጠንቀቂያዎች" : "Low-Stock Inventory Warnings",
                    desc: locale === "am" ? "የዕቃ ክምችት ከዝቅተኛው ወሰን በታች ሲወርድ" : "Urgent alerts when ingredients or beverages drop below their threshold",
                  },
                  {
                    key: "reservations" as const,
                    id: "pref-reservations",
                    label: locale === "am" ? "የጠረጴዛ ቦታ ማስያዣዎች" : "Table Dining Reservations",
                    desc: locale === "am" ? "አዲስ የጠረጴዛ ቦታ ማስያዣ ሲረጋገጥ" : "Notifications when guests book dining reservations",
                  },
                  {
                    key: "roomBookings" as const,
                    id: "pref-rooms",
                    label: locale === "am" ? "የሆቴል ክፍል ቦታ ማስያዣዎች" : "Hotel Room Bookings & Front Desk",
                    desc: locale === "am" ? "የእንግዳ ክፍል ሲያዝ ወይም መግባት ሲረጋገጥ" : "Alerts for room holds, check-ins, and guest folio requests",
                  },
                ].map((item, i, arr) => (
                  <div
                    key={item.id}
                    onClick={() => handleToggleNotifPref(item.key)}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      padding: "16px 14px",
                      borderRadius: "var(--radius-md)",
                      borderBottom: i < arr.length - 1 ? "1px solid var(--border-subtle)" : "none",
                      gap: 16,
                      cursor: "pointer",
                      transition: "background 0.15s ease",
                    }}
                    onMouseEnter={(e) => {
                      (e.currentTarget as HTMLElement).style.background = "var(--bg-elevated)";
                    }}
                    onMouseLeave={(e) => {
                      (e.currentTarget as HTMLElement).style.background = "transparent";
                    }}
                  >
                    <div>
                      <div style={{ fontSize: 14, fontWeight: 600, color: "var(--text-primary)" }}>{item.label}</div>
                      <div style={{ fontSize: 12, color: "var(--text-muted)", marginTop: 2 }}>{item.desc}</div>
                    </div>

                    <div style={{ position: "relative", display: "inline-block", width: 42, height: 24, flexShrink: 0, pointerEvents: "none" }}>
                      <input
                        id={item.id}
                        type="checkbox"
                        checked={Boolean(notifPrefs[item.key])}
                        readOnly
                        style={{ opacity: 0, width: 0, height: 0, position: "absolute" }}
                      />
                      <span
                        style={{
                          position: "absolute",
                          inset: 0,
                          background: notifPrefs[item.key] ? "var(--accent)" : "var(--border)",
                          borderRadius: 12,
                          transition: "var(--transition)",
                          display: "flex",
                          alignItems: "center",
                        }}
                      >
                        <span
                          style={{
                            position: "absolute",
                            left: 3,
                            width: 18,
                            height: 18,
                            background: "#ffffff",
                            borderRadius: "50%",
                            transition: "var(--transition)",
                            transform: notifPrefs[item.key] ? "translateX(18px)" : "translateX(0)",
                            boxShadow: "0 1px 3px rgba(0,0,0,0.2)",
                          }}
                        />
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Section 2: Organization & Security */}
            <div className="card">
              <div className="card-header">
                <div>
                  <div className="card-title">
                    {locale === "am" ? "የድርጅትና የደህንነት ማሳወቂያዎች" : "Organization & Security"}
                  </div>
                  <div className="card-description">
                    {locale === "am"
                      ? "የቡድን አባላት እንቅስቃሴንና የደህንነት ማሻሻያዎችን ይከታተሉ"
                      : "Stay informed about team changes and account security events"}
                  </div>
                </div>
              </div>

              <div className="card-body" style={{ display: "flex", flexDirection: "column", gap: 0 }}>
                {[
                  {
                    key: "memberJoined" as const,
                    id: "notif-new-member",
                    label: locale === "am" ? "አዲስ የቡድን አባል" : "New team member",
                    desc: locale === "am" ? "አዲስ ሰራተኛ ወይም አስተዳዳሪ ድርጅቱን ሲቀላቀል" : "When someone accepts an invitation and joins your organization",
                  },
                  {
                    key: "securityAlerts" as const,
                    id: "notif-security",
                    label: locale === "am" ? "የደህንነት ማስጠንቀቂያዎች" : "Security alerts",
                    desc: locale === "am" ? "ያልተለመደ የመግቢያ ሙከራ ሲኖር" : "Unusual sign-in activity or credential modifications",
                  },
                  {
                    key: "productUpdates" as const,
                    id: "notif-updates",
                    label: locale === "am" ? "የሲስተም አዳዲስ ባህሪያት" : "Product updates",
                    desc: locale === "am" ? "አዳዲስ ማሻሻያዎችና ገጽታዎች ሲጨመሩ" : "New feature launches and software improvements",
                  },
                  {
                    key: "weeklyDigest" as const,
                    id: "notif-digest",
                    label: locale === "am" ? "ሳምንታዊ የሪፖርት ማጠቃለያ" : "Weekly digest",
                    desc: locale === "am" ? "የስራ ቦታዎ ሳምንታዊ የሽያጭና የስራ እንቅስቃሴ" : "A weekly summary of sales, orders, and staff performance",
                  },
                ].map((item, i, arr) => (
                  <div
                    key={item.id}
                    onClick={() => handleToggleNotifPref(item.key)}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      padding: "16px 14px",
                      borderRadius: "var(--radius-md)",
                      borderBottom: i < arr.length - 1 ? "1px solid var(--border-subtle)" : "none",
                      gap: 16,
                      cursor: "pointer",
                      transition: "background 0.15s ease",
                    }}
                    onMouseEnter={(e) => {
                      (e.currentTarget as HTMLElement).style.background = "var(--bg-elevated)";
                    }}
                    onMouseLeave={(e) => {
                      (e.currentTarget as HTMLElement).style.background = "transparent";
                    }}
                  >
                    <div>
                      <div style={{ fontSize: 14, fontWeight: 600, color: "var(--text-primary)" }}>{item.label}</div>
                      <div style={{ fontSize: 12, color: "var(--text-muted)", marginTop: 2 }}>{item.desc}</div>
                    </div>

                    <div style={{ position: "relative", display: "inline-block", width: 42, height: 24, flexShrink: 0, pointerEvents: "none" }}>
                      <input
                        id={item.id}
                        type="checkbox"
                        checked={Boolean(notifPrefs[item.key])}
                        readOnly
                        style={{ opacity: 0, width: 0, height: 0, position: "absolute" }}
                      />
                      <span
                        style={{
                          position: "absolute",
                          inset: 0,
                          background: notifPrefs[item.key] ? "var(--accent)" : "var(--border)",
                          borderRadius: 12,
                          transition: "var(--transition)",
                          display: "flex",
                          alignItems: "center",
                        }}
                      >
                        <span
                          style={{
                            position: "absolute",
                            left: 3,
                            width: 18,
                            height: 18,
                            background: "#ffffff",
                            borderRadius: "50%",
                            transition: "var(--transition)",
                            transform: notifPrefs[item.key] ? "translateX(18px)" : "translateX(0)",
                            boxShadow: "0 1px 3px rgba(0,0,0,0.2)",
                          }}
                        />
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Section 3: Delivery Channels & Audio Hardware */}
            <div className="card">
              <div className="card-header">
                <div>
                  <div className="card-title">
                    {locale === "am" ? "የማሳወቂያ ቻናሎችና የድምጽ ቅንብር" : "Delivery Channels & Audio Chimes"}
                  </div>
                  <div className="card-description">
                    {locale === "am"
                      ? "የድምጽ ደወል እና የኮምፒውተር ዴስክቶፕ ማሳወቂያዎችን ያቀናብሩ"
                      : "Configure acoustic chimes and native browser push notifications"}
                  </div>
                </div>
              </div>

              <div className="card-body" style={{ display: "flex", flexDirection: "column", gap: 16 }}>
                {/* Audio Sound Chime */}
                <div
                  onClick={() => handleToggleNotifPref("soundEnabled")}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    padding: "16px 14px",
                    borderRadius: "var(--radius-md)",
                    borderBottom: "1px solid var(--border-subtle)",
                    gap: 16,
                    cursor: "pointer",
                    transition: "background 0.15s ease",
                  }}
                  onMouseEnter={(e) => {
                    (e.currentTarget as HTMLElement).style.background = "var(--bg-elevated)";
                  }}
                  onMouseLeave={(e) => {
                    (e.currentTarget as HTMLElement).style.background = "transparent";
                  }}
                >
                  <div>
                    <div style={{ fontSize: 14, fontWeight: 600, color: "var(--text-primary)" }}>
                      {locale === "am" ? "የድምጽ ደወል ማሳወቂያ" : "Acoustic Audio Chimes"}
                    </div>
                    <div style={{ fontSize: 12, color: "var(--text-muted)", marginTop: 2 }}>
                      {locale === "am"
                        ? "አስቸኳይ የጠረጴዛ ጥሪ ወይም አዲስ ትዕዛዝ ሲመጣ ደስ የሚል የደወል ድምጽ ያሰማል"
                        : "Play a dual-harmonic cafe chime for urgent table service calls and tickets"}
                    </div>
                  </div>

                  <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleTestAudio();
                      }}
                      className="btn btn-outline btn-sm"
                      style={{ fontSize: 12, display: "flex", alignItems: "center", gap: 6 }}
                    >
                      <Volume2 size={14} />
                      <span>{locale === "am" ? "ድምጽ ሞክር" : "Test Chime"}</span>
                    </button>

                    <div style={{ position: "relative", display: "inline-block", width: 42, height: 24, flexShrink: 0, pointerEvents: "none" }}>
                      <input
                        id="pref-sound"
                        type="checkbox"
                        checked={Boolean(notifPrefs.soundEnabled)}
                        readOnly
                        style={{ opacity: 0, width: 0, height: 0, position: "absolute" }}
                      />
                      <span
                        style={{
                          position: "absolute",
                          inset: 0,
                          background: notifPrefs.soundEnabled ? "var(--accent)" : "var(--border)",
                          borderRadius: 12,
                          transition: "var(--transition)",
                          display: "flex",
                          alignItems: "center",
                        }}
                      >
                        <span
                          style={{
                            position: "absolute",
                            left: 3,
                            width: 18,
                            height: 18,
                            background: "#ffffff",
                            borderRadius: "50%",
                            transition: "var(--transition)",
                            transform: notifPrefs.soundEnabled ? "translateX(18px)" : "translateX(0)",
                            boxShadow: "0 1px 3px rgba(0,0,0,0.2)",
                          }}
                        />
                      </span>
                    </div>
                  </div>
                </div>

                {/* Desktop Push Notifications */}
                <div
                  onClick={() => handleToggleNotifPref("browserPushEnabled")}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    padding: "16px 14px",
                    borderRadius: "var(--radius-md)",
                    gap: 16,
                    cursor: "pointer",
                    transition: "background 0.15s ease",
                  }}
                  onMouseEnter={(e) => {
                    (e.currentTarget as HTMLElement).style.background = "var(--bg-elevated)";
                  }}
                  onMouseLeave={(e) => {
                    (e.currentTarget as HTMLElement).style.background = "transparent";
                  }}
                >
                  <div>
                    <div style={{ fontSize: 14, fontWeight: 600, color: "var(--text-primary)" }}>
                      {locale === "am" ? "የዴስክቶፕ ማሳወቂያዎች" : "Browser Desktop Notifications"}
                    </div>
                    <div style={{ fontSize: 12, color: "var(--text-muted)", marginTop: 2 }}>
                      {locale === "am"
                        ? "ገጹ ከበስተጀርባ በሚሆንበት ጊዜም በኮምፒውተርዎ ላይ ማሳወቂያ ይቀበሉ"
                        : "Receive operating alerts even when this browser tab is running in the background"}
                    </div>
                  </div>

                  <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                    {desktopPermission !== "granted" ? (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleEnableDesktop();
                        }}
                        className="btn btn-outline btn-sm"
                        style={{ fontSize: 12, display: "flex", alignItems: "center", gap: 6 }}
                      >
                        <Laptop size={14} />
                        <span>{locale === "am" ? "አንቃ" : "Enable in Browser"}</span>
                      </button>
                    ) : (
                      <span
                        style={{
                          fontSize: 11,
                          fontWeight: 700,
                          color: "var(--success)",
                          background: "var(--success-subtle)",
                          padding: "4px 8px",
                          borderRadius: "var(--radius-sm)",
                          display: "flex",
                          alignItems: "center",
                          gap: 4,
                        }}
                      >
                        <Check size={12} />
                        <span>{locale === "am" ? "ተፈቅዷል" : "Allowed"}</span>
                      </span>
                    )}

                    <div style={{ position: "relative", display: "inline-block", width: 42, height: 24, flexShrink: 0, pointerEvents: "none" }}>
                      <input
                        id="pref-desktop"
                        type="checkbox"
                        checked={Boolean(notifPrefs.browserPushEnabled)}
                        readOnly
                        style={{ opacity: 0, width: 0, height: 0, position: "absolute" }}
                      />
                      <span
                        style={{
                          position: "absolute",
                          inset: 0,
                          background: notifPrefs.browserPushEnabled ? "var(--accent)" : "var(--border)",
                          borderRadius: 12,
                          transition: "var(--transition)",
                          display: "flex",
                          alignItems: "center",
                        }}
                      >
                        <span
                          style={{
                            position: "absolute",
                            left: 3,
                            width: 18,
                            height: 18,
                            background: "#ffffff",
                            borderRadius: "50%",
                            transition: "var(--transition)",
                            transform: notifPrefs.browserPushEnabled ? "translateX(18px)" : "translateX(0)",
                            boxShadow: "0 1px 3px rgba(0,0,0,0.2)",
                          }}
                        />
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Action buttons footer */}
              <div
                className="card-footer"
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  flexWrap: "wrap",
                  gap: 12,
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <button
                    id="btn-save-notifications"
                    type="button"
                    onClick={handleSaveNotifications}
                    disabled={notifSaving}
                    className="btn btn-primary btn-sm"
                    style={{ minWidth: 140, display: "flex", alignItems: "center", justifyContent: "center", gap: 6 }}
                  >
                    <Save size={14} />
                    <span>
                      {notifSaving
                        ? locale === "am"
                          ? "በመመዝገብ ላይ..."
                          : "Saving..."
                        : locale === "am"
                        ? "ምርጫዎችን መዝግብ"
                        : "Save preferences"}
                    </span>
                  </button>
                </div>

                {/* Send Test Notification Button */}
                <button
                  type="button"
                  onClick={handleSendTestNotification}
                  disabled={testSending}
                  className="btn btn-ghost btn-sm"
                  style={{
                    fontSize: 12,
                    fontWeight: 600,
                    color: "var(--text-secondary)",
                    display: "flex",
                    alignItems: "center",
                    gap: 6,
                  }}
                >
                  <Send size={13} />
                  <span>
                    {testSending
                      ? locale === "am"
                        ? "በመላክ ላይ..."
                        : "Sending..."
                      : locale === "am"
                      ? "የሙከራ ማሳወቂያ ላክ"
                      : "Send Test Notification"}
                  </span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Danger Zone Tab with Interactive Succession Resolver */}
        {activeTab === "danger" && (
          <div style={{ maxWidth: 560 }}>
            <div
              className="card"
              style={{
                border: "1px solid var(--danger)",
                background: "var(--danger-subtle)",
              }}
            >
              <div className="card-header">
                <div>
                  <div
                    className="card-title"
                    style={{ color: "var(--danger)", display: "flex", alignItems: "center", gap: 8 }}
                  >
                    <AlertTriangle size={18} />
                    {locale === "am" ? "መለያ እና የስራ ቦታዎችን አጥፋ" : "Delete Account & Workspaces"}
                  </div>
                  <div className="card-description">
                    {locale === "am"
                      ? "የግል መገለጫዎን፣ ምስክርነቶችንና የስራ ቦታዎችን እስከመጨረሻው ያጥፉ።"
                      : "Permanently delete your personal profile, credentials, and company workspaces."}
                  </div>
                </div>
              </div>

              <form onSubmit={handleDeleteAccount}>
                <div className="card-body" style={{ display: "flex", flexDirection: "column", gap: 16 }}>
                  {deleteError && (
                    <div className="alert alert-error" style={{ fontSize: 13, padding: "12px 16px" }}>
                      {deleteError}
                    </div>
                  )}

                  {/* Succession Warning & Cascade Checkbox if blocked by multi-member ownership */}
                  {successionData && (
                    <div
                      style={{
                        padding: 16,
                        background: "var(--danger-subtle)",
                        border: "1px solid var(--danger)",
                        borderRadius: "var(--radius-md)",
                        display: "flex",
                        flexDirection: "column",
                        gap: 10,
                      }}
                    >
                      <div style={{ fontSize: 13.5, fontWeight: 700, color: "var(--danger)", display: "flex", alignItems: "center", gap: 6 }}>
                        <AlertTriangle size={16} />
                        {locale === "am" ? "የስራ ቦታ ውሳኔ ያስፈልጋል" : "Workspace Succession Action Required"}
                      </div>
                      <p style={{ fontSize: 13, color: "var(--text-secondary)", lineHeight: 1.5, margin: 0 }}>
                        {locale === "am"
                          ? `እርስዎ ${successionData.otherMembersCount} ንቁ አባላት ያሉት የ${successionData.companyName} ዋና ባለቤት ነዎት። መለያዎን ለማጥፋት ባለቤትነትን ለሌላ አባል ማስተላለፍ ወይም የስራ ቦታውን ሙሉ በሙሉ ማፍረስ ያስፈልጋል።`
                          : `You are the primary owner of ${successionData.companyName} which has ${successionData.otherMembersCount} active team member(s). Deleting your account requires either transferring ownership to another member, or dissolving the workspace entirely.`}
                      </p>
                      <label
                        style={{
                          display: "flex",
                          alignItems: "flex-start",
                          gap: 10,
                          padding: "10px 12px",
                          background: "var(--bg-card)",
                          border: "1px solid var(--border)",
                          borderRadius: "var(--radius-sm)",
                          cursor: "pointer",
                          fontSize: 12.5,
                          fontWeight: 500,
                          color: "var(--text-primary)",
                        }}
                      >
                        <input
                          id="confirm-cascade-checkbox"
                          type="checkbox"
                          checked={confirmCascade}
                          onChange={(e) => setConfirmCascade(e.target.checked)}
                          style={{ marginTop: 2 }}
                        />
                        <span>
                          <strong>{locale === "am" ? "የስራ ቦታ መፍረስ ማረጋገጫ፡" : "Confirm Workspace Dissolution:"}</strong>{" "}
                          {locale === "am"
                            ? `${successionData.companyName} እንዲፈርስና የሁሉም አባላት መለያዎችና የደንበኝነት ምዝገባዎች እንዲሰረዙ በግልጽ አረጋግጣለሁ።`
                            : `I explicitly authorize the immediate dissolution of ${successionData.companyName} and termination of all member accounts and subscription trials.`}
                        </span>
                      </label>
                    </div>
                  )}

                  <div
                    style={{
                      background: "var(--danger-subtle)",
                      border: "1px solid var(--danger)",
                      padding: 16,
                      borderRadius: "var(--radius-md)",
                      fontSize: 13,
                      lineHeight: 1.6,
                      color: "var(--text-secondary)",
                    }}
                  >
                    <strong style={{ color: "var(--danger)", display: "flex", alignItems: "center", gap: 6, marginBottom: 6 }}>
                      <AlertTriangle size={15} />
                      <span>{locale === "am" ? "ይህ እርምጃ እስከመጨረሻው የሚጸና ሲሆን ሊቀለበስ አይችልም፡" : "This action is permanent and cannot be undone:"}</span>
                    </strong>
                    <ul style={{ margin: 0, paddingLeft: 18, display: "flex", flexDirection: "column", gap: 4 }}>
                      <li>
                        {locale === "am"
                          ? "ሁሉም የእርስዎ የስራ ቦታዎችና የሙከራ ምዝገባዎች እስከመጨረሻው ይሰረዛሉ።"
                          : "All your solo workspaces and subscription trials will be permanently wiped."}
                      </li>
                      <li>
                        {locale === "am"
                          ? "የመግቢያ ምስክርነቶችዎ፣ ኢሜይልዎና ወቅታዊ ገጾችዎ ወዲያውኑ ይጠፋሉ።"
                          : "Your login credentials, email, and sessions will be destroyed immediately."}
                      </li>
                      <li>
                        {locale === "am"
                          ? "የቀደሙ የክፍያ ደረሰኞችና ከተሰረዙት ስራ ቦታዎች ጋር የተያያዙ መረጃዎች በሙሉ ይጸዳሉ።"
                          : "Past invoice records and data tied to dissolved workspaces will be purged."}
                      </li>
                    </ul>
                  </div>

                  <div className="form-group">
                    <label className="form-label" htmlFor="delete-confirm-input">
                      {locale === "am" ? (
                        <>ለማረጋገጥ ከታች <strong style={{ color: "var(--danger)" }}>DELETE</strong> ብለው ይጻፉ፡</>
                      ) : (
                        <>To confirm, type <strong style={{ color: "var(--danger)" }}>DELETE</strong> below:</>
                      )}
                    </label>
                    <input
                      id="delete-confirm-input"
                      type="text"
                      className="form-input"
                      placeholder="DELETE"
                      value={deleteConfirm}
                      onChange={(e) => setDeleteConfirm(e.target.value)}
                      required
                      style={{
                        borderColor: deleteConfirm === "DELETE" ? "var(--danger)" : undefined,
                      }}
                    />
                  </div>
                </div>

                <div className="card-footer" style={{ borderTop: "1px solid var(--border-subtle)", display: "flex", justifyContent: "flex-end" }}>
                  <button
                    id="btn-confirm-delete-account"
                    type="submit"
                    className="btn btn-primary btn-sm"
                    disabled={deleting || deleteConfirm !== "DELETE" || (Boolean(successionData) && !confirmCascade)}
                    style={{
                      background: deleteConfirm === "DELETE" && (!successionData || confirmCascade) ? "var(--danger)" : "var(--bg-elevated)",
                      borderColor: deleteConfirm === "DELETE" && (!successionData || confirmCascade) ? "var(--danger)" : "var(--border)",
                      color: deleteConfirm === "DELETE" && (!successionData || confirmCascade) ? "var(--text-inverse)" : "var(--text-muted)",
                    }}
                  >
                    {deleting ? <span className="spinner" /> : <Trash2 size={14} />}
                    {deleting
                      ? (locale === "am" ? "በማጥፋት ላይ…" : "Deleting account…")
                      : (confirmCascade
                          ? (locale === "am" ? "የስራ ቦታዎችን አፍርስ እና መለያ አጥፋ" : "Dissolve Workspaces & Delete Account")
                          : (locale === "am" ? "መለያዬን እስከመጨረሻው አጥፋ" : "Permanently Delete My Account"))}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    </>
  );
}

export default function ScopedSettingsPage() {
  return (
    <Suspense
      fallback={
        <div style={{ display: "flex", height: "60vh", alignItems: "center", justifyContent: "center" }}>
          <div className="spinner" style={{ width: 32, height: 32 }} />
        </div>
      }
    >
      <SettingsPageContent />
    </Suspense>
  );
}
