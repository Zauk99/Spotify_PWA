"use client";

import { Home, Library, Search, type LucideIcon } from "lucide-react";
import { switchTab, useRootTab, type NavTab } from "@/lib/navigation";
import ClientLink from "./ClientLink";

interface NavItem {
  tab: NavTab;
  href: "/" | "/search" | "/library";
  label: string;
  Icon: LucideIcon;
}

const NAV_ITEMS: NavItem[] = [
  { tab: "home", href: "/", label: "Inicio", Icon: Home },
  { tab: "search", href: "/search", label: "Buscar", Icon: Search },
  { tab: "library", href: "/library", label: "Biblioteca", Icon: Library },
];

export default function BottomNav() {
  const rootTab = useRootTab();

  return (
    <nav
      aria-label="Navegación principal"
      className="h-auto w-full border-t border-border-subtle pt-1.5 pb-[max(0.5rem,calc(env(safe-area-inset-bottom)-12px))] backdrop-blur-md"
      style={{
        backgroundColor: "color-mix(in srgb, var(--bg-base) 88%, transparent)",
      }}
    >
      <ul className="flex items-stretch justify-around">
        {NAV_ITEMS.map(({ tab, href, label, Icon }) => {
          const active = rootTab === tab;

          return (
            <li key={href} className="flex-1">
              <ClientLink
                href={href}
                onClick={(e) => {
                  if (
                    e.metaKey ||
                    e.ctrlKey ||
                    e.shiftKey ||
                    e.altKey ||
                    e.button !== 0
                  ) {
                    return;
                  }
                  e.preventDefault();
                  switchTab(tab);
                }}
                aria-current={active ? "page" : undefined}
                className={`flex h-12 min-h-[44px] min-w-[44px] flex-col items-center justify-center gap-0.5 text-[10px] font-medium transition-colors ${
                  active ? "text-primary" : "text-muted"
                }`}
              >
                <Icon
                  size={24}
                  strokeWidth={active ? 2.5 : 2}
                  className={active ? "text-accent" : undefined}
                  aria-hidden="true"
                />
                <span>{label}</span>
              </ClientLink>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
