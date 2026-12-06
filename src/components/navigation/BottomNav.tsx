"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Home, Library, Search, type LucideIcon } from "lucide-react";

interface NavItem {
  href: string;
  label: string;
  Icon: LucideIcon;
}

const NAV_ITEMS: NavItem[] = [
  { href: "/", label: "Inicio", Icon: Home },
  { href: "/search", label: "Buscar", Icon: Search },
  { href: "/library", label: "Biblioteca", Icon: Library },
];

export default function BottomNav() {
  const pathname = usePathname();

  return (
    <nav
      aria-label="Navegación principal"
      className="h-auto w-full border-t border-border-subtle pt-1.5 pb-[max(0.5rem,calc(env(safe-area-inset-bottom)-12px))] backdrop-blur-md"
      style={{
        backgroundColor: "color-mix(in srgb, var(--bg-base) 88%, transparent)",
      }}
    >
      <ul className="flex items-stretch justify-around">
        {NAV_ITEMS.map(({ href, label, Icon }) => {
          const active = href === "/" ? pathname === "/" : pathname.startsWith(href);
          return (
            <li key={href} className="flex-1">
              <Link
                href={href}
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
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
