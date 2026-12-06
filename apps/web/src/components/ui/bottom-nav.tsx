import Link from "next/link";
import { cn } from "@/lib/cn";

export type NavSection = "deck" | "matches" | "profile";

const ITEMS: Array<{ key: NavSection; href: string; label: string; icon: JSX.Element }> = [
  {
    key: "deck",
    href: "/discovery",
    label: "Deck",
    icon: (
      <svg viewBox="0 0 24 24" fill="none" strokeWidth="1.8" stroke="currentColor">
        <rect x="3" y="6" width="12" height="15" rx="2.5" />
        <path d="M8 3h9a2.5 2.5 0 0 1 2.5 2.5V17" />
      </svg>
    ),
  },
  {
    key: "matches",
    href: "/matches",
    label: "Matches",
    icon: (
      <svg viewBox="0 0 24 24" fill="none" strokeWidth="1.8" stroke="currentColor">
        <path d="M12 20s-7-4.6-7-9.3A3.9 3.9 0 0 1 12 7.6 3.9 3.9 0 0 1 19 10.7C19 15.4 12 20 12 20Z" />
      </svg>
    ),
  },
  {
    key: "profile",
    href: "/profile",
    label: "Profile",
    icon: (
      <svg viewBox="0 0 24 24" fill="none" strokeWidth="1.8" stroke="currentColor">
        <circle cx="12" cy="8.5" r="3.6" />
        <path d="M5 20c1.4-3.6 4-5.4 7-5.4S17.6 16.4 19 20" />
      </svg>
    ),
  },
];

/**
 * The same three destinations as the phone tab bar, laid out as inline links
 * for desktop, where a bar pinned to the bottom of a browser window reads as a
 * ported mobile app rather than a website.
 */
export function DesktopNav({ active }: { active?: NavSection }): JSX.Element {
  return (
    <nav aria-label="Main" className="hidden items-center gap-1 md:flex">
      {ITEMS.map((item) => {
        const isActive = item.key === active;
        return (
          <Link
            key={item.key}
            href={item.href}
            aria-current={isActive ? "page" : undefined}
            className={cn(
              "rounded-full px-3 py-1.5 text-[11px] font-bold uppercase tracking-[0.14em] transition-colors",
              isActive
                ? "bg-bloom-300 text-ink"
                : "text-ink/55 hover:bg-ink/5 hover:text-ink",
            )}
          >
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}

export function BottomNav({ active }: { active?: NavSection }): JSX.Element {
  return (
    <nav
      aria-label="Main"
      className="fixed inset-x-0 bottom-0 z-30 border-t-2 border-ink/10 bg-paper/95 backdrop-blur md:hidden"
    >
      <ul className="mx-auto flex max-w-md items-stretch justify-between px-4 pb-[env(safe-area-inset-bottom)]">
        {ITEMS.map((item) => {
          const isActive = item.key === active;
          return (
            <li key={item.key} className="flex-1">
              <Link
                href={item.href}
                aria-current={isActive ? "page" : undefined}
                className={cn(
                  "flex flex-col items-center gap-1 py-2.5 text-[11px] font-bold uppercase tracking-[0.12em] transition-colors",
                  isActive ? "text-bloom-600" : "text-ink/55 hover:text-ink",
                )}
              >
                <span
                  className={cn(
                    "grid h-9 w-9 place-items-center rounded-full border-2",
                    isActive
                      ? "border-ink bg-bloom-300 text-ink"
                      : "border-transparent text-ink/60",
                  )}
                >
                  <span className="h-5 w-5 [&>svg]:h-5 [&>svg]:w-5">{item.icon}</span>
                </span>
                {item.label}
                <span
                  className={cn(
                    "h-1 w-1 rounded-full",
                    isActive ? "bg-bloom-600" : "bg-transparent",
                  )}
                />
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
