"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense, useState } from "react";
import {
  BarChart3,
  Boxes,
  ClipboardList,
  LayoutDashboard,
  Menu,
  Package,
  PackageOpen,
  X,
} from "lucide-react";

const navigation = [
  { label: "Dashboard", href: "/", icon: LayoutDashboard },
  { label: "Products", href: "/products", icon: Package },
  { label: "Daily Stock", href: "/daily-stock", icon: Boxes },
  { label: "Daily Sales", href: "/daily-sales", icon: ClipboardList },
  { label: "Remaining Stock", href: "/remaining-stock", icon: PackageOpen },
  { label: "Reports", href: "/reports", icon: BarChart3 },
];

function Sidebar({ onNavigate, pathname }: { onNavigate?: () => void; pathname: string }) {
  return (
    <div className="flex h-full flex-col bg-stone-950 text-stone-300">
      <div className="flex h-[84px] items-center gap-3 border-b border-white/10 px-6">
        <div className="flex size-10 items-center justify-center rounded-xl bg-orange-500 text-white shadow-lg shadow-orange-950/30">
          <Package aria-hidden="true" className="size-5" />
        </div>
        <div>
          <p className="font-semibold tracking-tight text-white">Nandana Bakery</p>
          <p className="mt-0.5 text-xs text-stone-500">Stock &amp; sales</p>
        </div>
      </div>

      <nav aria-label="Main navigation" className="flex-1 space-y-1 px-3 py-6">
        <p className="mb-3 px-3 text-[10px] font-semibold uppercase tracking-[0.18em] text-stone-600">Workspace</p>
        {navigation.map(({ label, href, icon: Icon }) => {
          const active = href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);
          return (
            <Link
              key={label}
              href={href}
              onClick={onNavigate}
              aria-current={active ? "page" : undefined}
              className={`group flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors ${
                active
                  ? "bg-orange-500 text-white shadow-md shadow-orange-950/20"
                  : "text-stone-400 hover:bg-white/5 hover:text-white"
              }`}
            >
              <Icon aria-hidden="true" className={`size-[18px] ${active ? "text-white" : "text-stone-500 group-hover:text-stone-300"}`} />
              {label}
            </Link>
          );
        })}
      </nav>

      <div className="border-t border-white/10 p-4">
        <div className="rounded-xl bg-white/[0.04] p-3.5">
          <div className="flex items-center gap-2">
            <span className="size-2 rounded-full bg-emerald-400" />
            <span className="text-xs font-medium text-stone-300">Your daily workspace</span>
          </div>
          <p className="mt-2 text-xs leading-5 text-stone-500">A simple place to keep your bakery day on track.</p>
        </div>
      </div>
    </div>
  );
}

function CurrentSidebar({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();
  return <Sidebar onNavigate={onNavigate} pathname={pathname} />;
}

function SidebarSlot({ onNavigate }: { onNavigate?: () => void }) {
  return (
    <Suspense fallback={<Sidebar onNavigate={onNavigate} pathname="/" />}>
      <CurrentSidebar onNavigate={onNavigate} />
    </Suspense>
  );
}

export function DashboardShell({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = useState(false);

  return (
    <div className="min-h-screen bg-[#faf9f6] lg:flex">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-[260px] lg:block">
        <SidebarSlot />
      </aside>

      <header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b border-stone-200/80 bg-[#faf9f6]/95 px-4 backdrop-blur lg:hidden">
        <div className="flex items-center gap-2.5">
          <div className="flex size-9 items-center justify-center rounded-lg bg-orange-500 text-white">
            <Package aria-hidden="true" className="size-[18px]" />
          </div>
          <span className="text-sm font-semibold text-stone-900">Nandana Bakery</span>
        </div>
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label="Open navigation menu"
          aria-expanded={open}
          className="inline-flex size-10 items-center justify-center rounded-xl border border-stone-200 bg-white text-stone-700 shadow-sm"
        >
          <Menu aria-hidden="true" className="size-5" />
        </button>
      </header>

      {open && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <button
            type="button"
            aria-label="Close navigation menu"
            onClick={() => setOpen(false)}
            className="absolute inset-0 bg-stone-950/45"
          />
          <aside className="absolute inset-y-0 left-0 w-[min(84vw,300px)] shadow-2xl">
            <button
              type="button"
              aria-label="Close navigation menu"
              onClick={() => setOpen(false)}
              className="absolute right-3 top-5 z-10 inline-flex size-9 items-center justify-center rounded-lg text-stone-400 hover:bg-white/10 hover:text-white"
            >
              <X aria-hidden="true" className="size-5" />
            </button>
            <SidebarSlot onNavigate={() => setOpen(false)} />
          </aside>
        </div>
      )}

      <main className="min-w-0 flex-1 lg:ml-[260px]">{children}</main>
    </div>
  );
}
