"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  BookOpen,
  ClipboardCheck,
  FileText,
  FolderKanban,
  GraduationCap,
  LayoutDashboard,
  Loader2,
  LogOut,
  Menu,
  Settings,
  ShieldCheck,
  Sparkles,
  X,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface DashboardShellProps {
  userEmail: string;
  userName: string | null;
  schoolName: string | null;
  children: React.ReactNode;
}

const ACTIVE_NAV_ITEMS = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/projects", label: "Proyek Saya", icon: FolderKanban },
  { href: "/curriculum", label: "Curriculum Hub", icon: BookOpen },
  { href: "/modules", label: "Module Builder", icon: FileText },
  { href: "/learning-designer", label: "Learning Designer", icon: Sparkles },
  { href: "/assessment-lab", label: "Assessment Lab", icon: ClipboardCheck },
  { href: "/settings", label: "Pengaturan", icon: Settings },
] as const;

const UPCOMING_MODULES = [
  { label: "Module Auditor", icon: ShieldCheck },
] as const;

export function DashboardShell({
  userEmail,
  userName,
  schoolName,
  children,
}: DashboardShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [logoutError, setLogoutError] = useState<string | null>(null);

  async function handleLogout() {
    setLoggingOut(true);
    setLogoutError(null);
    try {
      const response = await fetch("/api/auth/logout", { method: "POST" });
      if (!response.ok) {
        setLogoutError("Gagal keluar. Silakan coba lagi.");
        return;
      }
      router.push("/login");
      router.refresh();
    } catch {
      setLogoutError("Koneksi terputus saat keluar. Coba lagi.");
    } finally {
      setLoggingOut(false);
    }
  }

  const sidebarContent = (
    <div className="flex h-full flex-col">
      <div className="flex h-16 items-center justify-between border-b border-border px-5">
        <Link
          href="/dashboard"
          className="inline-flex items-center gap-2.5 font-semibold text-foreground"
          onClick={() => setMobileOpen(false)}
        >
          <span className="flex size-8 items-center justify-center rounded-md bg-primary text-primary-foreground">
            <GraduationCap className="size-4" aria-hidden="true" />
          </span>
          <span>Teaching OS</span>
        </Link>
        <Button
          variant="ghost"
          size="icon"
          className="lg:hidden"
          onClick={() => setMobileOpen(false)}
          aria-label="Tutup menu navigasi"
        >
          <X className="size-5" aria-hidden="true" />
        </Button>
      </div>

      <nav className="flex-1 space-y-6 overflow-y-auto px-3 py-5" aria-label="Navigasi utama">
        <div className="space-y-1">
          <p className="px-3 pb-1 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Workspace
          </p>
          {ACTIVE_NAV_ITEMS.map(({ href, label, icon: Icon }) => {
            const isActive =
              pathname === href ||
              (href !== "/dashboard" && pathname.startsWith(`${href}/`));
            return (
              <Link
                key={href}
                href={href}
                onClick={() => setMobileOpen(false)}
                className={cn(
                  "flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors",
                  isActive
                    ? "bg-primary/10 text-primary"
                    : "text-foreground/80 hover:bg-muted hover:text-foreground"
                )}
              >
                <Icon className="size-4 shrink-0" aria-hidden="true" />
                <span>{label}</span>
              </Link>
            );
          })}
        </div>

        <div className="space-y-1">
          <p className="px-3 pb-1 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Modul Pembelajaran
          </p>
          {UPCOMING_MODULES.map(({ label, icon: Icon }) => (
            <div
              key={label}
              aria-disabled="true"
              className="flex items-center justify-between gap-2 rounded-md px-3 py-2 text-sm text-muted-foreground"
            >
              <span className="inline-flex items-center gap-3">
                <Icon className="size-4 shrink-0 opacity-70" aria-hidden="true" />
                <span>{label}</span>
              </span>
              <Badge variant="muted" className="text-[10px]">
                Segera hadir
              </Badge>
            </div>
          ))}
        </div>
      </nav>

      <div className="border-t border-border p-4">
        <div className="mb-3 rounded-md bg-muted/60 px-3 py-2.5">
          <p className="truncate text-sm font-medium text-foreground">
            {userName || "Guru Informatika"}
          </p>
          <p className="truncate text-xs text-muted-foreground">
            {schoolName || userEmail}
          </p>
        </div>

        {logoutError ? (
          <p role="alert" className="mb-2 text-xs text-destructive">
            {logoutError}
          </p>
        ) : null}

        <Button
          variant="outline"
          className="w-full justify-start"
          onClick={handleLogout}
          disabled={loggingOut}
        >
          {loggingOut ? (
            <Loader2 className="animate-spin" aria-hidden="true" />
          ) : (
            <LogOut aria-hidden="true" />
          )}
          <span>{loggingOut ? "Keluar..." : "Keluar"}</span>
        </Button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-background">
      {/* Desktop Sidebar */}
      <aside className="hidden w-68 shrink-0 border-r border-border bg-card lg:block">
        <div className="sticky top-0 h-screen">{sidebarContent}</div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen ? (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-foreground/40"
            onClick={() => setMobileOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-72 max-w-[85vw] bg-card shadow-lg">
            {sidebarContent}
          </aside>
        </div>
      ) : null}

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-border bg-card/95 px-4 backdrop-blur-xs lg:hidden">
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setMobileOpen(true)}
            aria-label="Buka menu navigasi"
          >
            <Menu className="size-5" aria-hidden="true" />
          </Button>
          <Link
            href="/dashboard"
            className="inline-flex items-center gap-2 font-semibold text-foreground"
          >
            <GraduationCap className="size-5 text-primary" aria-hidden="true" />
            <span>Teaching OS</span>
          </Link>
          <div className="size-10" aria-hidden="true" />
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          {children}
        </main>
      </div>
    </div>
  );
}
