"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import {
  BarChart3, Bell, Building2, Camera, Car, ClipboardList, FileText, Gauge, Home, LogOut, Map as MapIcon, Menu, PlusCircle, ScrollText, Settings, ShieldAlert, Siren, Users, UserCircle, Users2,
} from "lucide-react";
import { Logo } from "./Logo";
import { Modal, cx } from "./ui";
import { AlertsProvider } from "./AlertsProvider";
import { AlertBanner } from "./AlertBanner";
import { api } from "@/lib/client";
import { ROLE_LABELS, type RoleName } from "@/lib/roles";

type Item = { href: string; label: string; icon: ReactNode; exact?: boolean; badge?: boolean; mobile?: boolean };
const i = "h-5 w-5";

function navFor(role: RoleName): Item[] {
  if (role === "GOVERNMENT") return [
    { href: "/gov", label: "Dashboard", icon: <Gauge className={i} />, exact: true, mobile: true },
    { href: "/gov/complaints", label: "Complaints", icon: <ClipboardList className={i} />, mobile: true },
    { href: "/gov/analytics", label: "Analytics", icon: <BarChart3 className={i} />, mobile: true },
    { href: "/gov/damage", label: "Vehicle Damage", icon: <Car className={i} /> },
    { href: "/map", label: "Map", icon: <MapIcon className={i} />, mobile: true },
    { href: "/notifications", label: "Notifications", icon: <Bell className={i} />, badge: true },
    { href: "/profile", label: "Profile", icon: <UserCircle className={i} /> },
  ];
  if (role === "ADMIN") return [
    { href: "/admin", label: "Overview", icon: <Gauge className={i} />, exact: true, mobile: true },
    { href: "/admin/users", label: "Users", icon: <Users className={i} />, mobile: true },
    { href: "/admin/departments", label: "Departments", icon: <Building2 className={i} />, mobile: true },
    { href: "/admin/moderation", label: "Moderation", icon: <ShieldAlert className={i} />, mobile: true },
    { href: "/admin/audit", label: "Audit logs", icon: <ScrollText className={i} /> },
    { href: "/admin/settings", label: "Settings", icon: <Settings className={i} /> },
    { href: "/gov/complaints", label: "Complaints", icon: <ClipboardList className={i} /> },
    { href: "/gov/analytics", label: "Analytics", icon: <BarChart3 className={i} /> },
    { href: "/map", label: "Map", icon: <MapIcon className={i} /> },
    { href: "/notifications", label: "Notifications", icon: <Bell className={i} />, badge: true },
    { href: "/profile", label: "Profile", icon: <UserCircle className={i} /> },
  ];
  return [
    { href: "/", label: "Home", icon: <Home className={i} />, exact: true, mobile: true },
    { href: "/map", label: "Map", icon: <MapIcon className={i} />, mobile: true },
    { href: "/detect", label: "Detect Pothole", icon: <Camera className={i} /> },
    { href: "/report", label: "Report Pothole", icon: <PlusCircle className={i} />, mobile: true },
    { href: "/vehicle-damage", label: "Vehicle Damage", icon: <Car className={i} /> },
    { href: "/my-reports", label: "My Reports", icon: <FileText className={i} />, mobile: true },
    { href: "/community", label: "Community", icon: <Users2 className={i} /> },
    { href: "/alerts", label: "Alerts", icon: <Siren className={i} /> },
    { href: "/notifications", label: "Notifications", icon: <Bell className={i} />, badge: true },
    { href: "/profile", label: "Profile", icon: <UserCircle className={i} />, mobile: true },
  ];
}

export function Shell({ user, children }: { user: { name: string; role: RoleName; departmentName: string | null; alertRadiusM: number; alertSound: boolean }; children: ReactNode }) {
  const path = usePathname();
  const router = useRouter();
  const items = navFor(user.role);
  const [unread, setUnread] = useState(0);
  const [more, setMore] = useState(false);
  const staff = user.role === "GOVERNMENT" || user.role === "ADMIN";

  useEffect(() => {
    let alive = true;
    const poll = () => api<{ unread: number }>("/api/notifications?unread=true").then((r) => alive && setUnread(r.unread)).catch(() => {});
    poll();
    const t = setInterval(poll, 45000);
    return () => { alive = false; clearInterval(t); };
  }, [path]);

  const active = (it: Item) => (it.exact ? path === it.href : path.startsWith(it.href));
  async function logout() { await api("/api/auth/logout", { method: "POST" }); router.push("/login"); router.refresh(); }
  const mobileItems = items.filter((x) => x.mobile).slice(0, 4);
  const fullBleed = path === "/map";

  const link = (it: Item, onClick?: () => void) => (
    <Link key={it.href} href={it.href} onClick={onClick}
      className={cx("flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition", active(it) ? "bg-brand text-white shadow-sm" : "text-slate-600 hover:bg-brand-50 hover:text-brand")}>
      {it.icon}<span className="flex-1">{it.label}</span>
      {it.badge && unread > 0 && <span className="rounded-full bg-sev-high px-1.5 text-[11px] font-bold text-white">{unread > 99 ? "99+" : unread}</span>}
    </Link>
  );

  const body = (
    <div className="min-h-screen lg:pl-64">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-slate-100 bg-white p-4 lg:flex">
        <Link href="/" className="mb-5 px-2"><Logo /></Link>
        {staff && <div className="mb-3 rounded-xl bg-navy px-3 py-2 text-xs font-semibold text-sky-100">{user.role === "ADMIN" ? "Administrator console" : user.departmentName ?? "Government"}</div>}
        <nav className="flex-1 space-y-1 overflow-y-auto" aria-label="Main">{items.map((it) => link(it))}</nav>
        <div className="mt-3 border-t border-slate-100 pt-3">
          <div className="mb-2 px-2"><div className="truncate text-sm font-bold">{user.name}</div><div className="text-xs text-slate-500">{ROLE_LABELS[user.role]}</div></div>
          <button onClick={logout} className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold text-slate-600 hover:bg-red-50 hover:text-sev-high"><LogOut className="h-5 w-5" />Sign out</button>
        </div>
      </aside>

      <header className="sticky top-0 z-20 flex items-center justify-between bg-gradient-to-r from-navy to-brand px-4 py-3 text-white lg:hidden">
        <Logo light />
        <Link href="/notifications" aria-label="Notifications" className="relative rounded-xl p-2 hover:bg-white/10"><Bell className="h-5 w-5" />
          {unread > 0 && <span className="absolute -right-0.5 -top-0.5 grid h-4 min-w-4 place-items-center rounded-full bg-sev-high px-1 text-[10px] font-bold">{unread > 9 ? "9+" : unread}</span>}</Link>
      </header>

      <main className={cx(fullBleed ? "" : "mx-auto max-w-7xl p-4 pb-28 sm:p-6 lg:pb-8")}>{children}</main>

      <nav className="safe-bottom fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-slate-200 bg-white/95 backdrop-blur lg:hidden" aria-label="Mobile">
        {mobileItems.map((it) => (
          <Link key={it.href} href={it.href} className={cx("flex flex-col items-center gap-0.5 py-2 text-[11px] font-semibold", active(it) ? "text-brand" : "text-slate-500")}>
            {it.icon}{it.label.replace(" Pothole", "")}
          </Link>
        ))}
        <button onClick={() => setMore(true)} className="flex flex-col items-center gap-0.5 py-2 text-[11px] font-semibold text-slate-500"><Menu className="h-5 w-5" />More</button>
      </nav>
      <Modal open={more} onClose={() => setMore(false)} title="Menu">
        <div className="space-y-1">{items.map((it) => link(it, () => setMore(false)))}
          <button onClick={logout} className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold text-sev-high"><LogOut className="h-5 w-5" />Sign out</button></div>
      </Modal>
    </div>
  );

  if (staff) return body;
  return (
    <AlertsProvider defaults={{ radiusM: user.alertRadiusM, sound: user.alertSound }}>
      <AlertBanner />
      {body}
    </AlertsProvider>
  );
}

