"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { signOutAction } from "@/app/auth/actions";
import {
  getAllowedNavPaths,
  ROLE_META,
  type AppNavPath,
  type CanonicalRoleCode
} from "@/lib/auth/roles";
import {
  BellIcon,
  BriefcaseIcon,
  ClipboardCheckIcon,
  DashboardIcon,
  FileTextIcon,
  LogOutIcon,
  ShieldCheckIcon,
  UserIcon,
  UsersIcon,
  WifiIcon,
  WifiOffIcon
} from "./ui/icons";
import { ThemeToggle } from "./ui/theme-toggle";

type AppTopbarProps = {
  subtitle: string;
  activePath: AppNavPath;
  canManageIdentity?: boolean;
  activeRoles?: CanonicalRoleCode[];
};

const ALL_NAV_ITEMS: Array<{
  href: AppNavPath;
  label: string;
  mobileLabel: string;
  icon: ReactNode;
}> = [
  {
    href: "/dashboard",
    label: "Dashboard",
    mobileLabel: "Beranda",
    icon: <DashboardIcon size={16} />
  },
  {
    href: "/workspace",
    label: "Workspace",
    mobileLabel: "Proyek",
    icon: <BriefcaseIcon size={16} />
  },
  {
    href: "/inspections",
    label: "Inspeksi",
    mobileLabel: "Inspeksi",
    icon: <ClipboardCheckIcon size={16} />
  },
  {
    href: "/operations",
    label: "Dokumen & Laporan",
    mobileLabel: "Dokumen",
    icon: <FileTextIcon size={16} />
  },
  {
    href: "/notifications",
    label: "Notifikasi",
    mobileLabel: "Notifikasi",
    icon: <BellIcon size={16} />
  },
  {
    href: "/admin/accounts",
    label: "Kelola Akun",
    mobileLabel: "Akun Admin",
    icon: <UsersIcon size={16} />
  }
];

export function AppTopbar({
  subtitle,
  activePath,
  canManageIdentity = false,
  activeRoles
}: AppTopbarProps) {
  const [online, setOnline] = useState(true);

  useEffect(() => {
    const update = () => setOnline(typeof navigator === "undefined" ? true : navigator.onLine);
    update();
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    return () => {
      window.removeEventListener("online", update);
      window.removeEventListener("offline", update);
    };
  }, []);

  const allowedSet = activeRoles ? new Set<AppNavPath>(getAllowedNavPaths(activeRoles)) : null;

  const navItems = ALL_NAV_ITEMS.filter((item) => {
    if (allowedSet) {
      if (item.href === "/admin/accounts" && !canManageIdentity && !allowedSet.has(item.href)) {
        return false;
      }
      return allowedSet.has(item.href);
    }
    if (item.href === "/admin/accounts") return canManageIdentity;
    return true;
  });

  const roleBadgeLabel =
    activeRoles && activeRoles.length > 0
      ? activeRoles.length === 1
        ? ROLE_META[activeRoles[0]].shortLabel
        : `Multi-Peran (${activeRoles.length})`
      : null;

  return (
    <>
      <header className="app-header">
        <div className="app-header-inner">
          <Link className="brand" href="/dashboard" aria-label="Dit. SD Inspection dashboard">
            <span className="brand-mark">
              <ShieldCheckIcon size={20} />
            </span>
            <span>
              <strong>Dit. SD Inspection</strong>
              <small>{subtitle}</small>
            </span>
          </Link>

          <nav className="topbar-nav desktop-nav-links" aria-label="Navigasi operasional">
            {navItems.map((item) => (
              <Link
                key={item.href}
                className={`nav-pill ${activePath === item.href ? "nav-pill-active" : ""}`}
                href={item.href}
              >
                {item.icon}
                <span>{item.label}</span>
              </Link>
            ))}
          </nav>

          <div className="topbar-utilities">
            {roleBadgeLabel ? (
              <span className="status-badge status-badge-info">{roleBadgeLabel}</span>
            ) : null}
            <span
              className={`status-badge ${online ? "status-badge-approved" : "status-badge-pending"}`}
              title={
                online
                  ? "Terhubung ke server"
                  : "Mode offline — perubahan disimpan ke antrean lokal"
              }
            >
              <span className="status-badge-icon" aria-hidden="true">
                {online ? <WifiIcon size={12} /> : <WifiOffIcon size={12} />}
              </span>
              <span>{online ? "Online" : "Offline"}</span>
            </span>
            <ThemeToggle />
            <Link className="nav-pill" href="/auth/pending" title="Status Akun">
              <UserIcon size={15} />
              <span>Akun</span>
            </Link>
            <form action={signOutAction}>
              <button
                className="auth-button auth-button-secondary admin-btn-sm"
                type="submit"
                title="Keluar dari sesi"
              >
                <LogOutIcon size={15} />
                <span>Keluar</span>
              </button>
            </form>
          </div>
        </div>
      </header>

      <nav className="mobile-bottom-nav" aria-label="Navigasi cepat seluler">
        {navItems.slice(0, 5).map((item) => (
          <Link
            key={item.href}
            href={item.href}
            className={`mobile-bottom-nav-item ${
              activePath === item.href ? "mobile-bottom-nav-active" : ""
            }`}
          >
            {item.icon}
            <span>{item.mobileLabel}</span>
          </Link>
        ))}
      </nav>
    </>
  );
}
