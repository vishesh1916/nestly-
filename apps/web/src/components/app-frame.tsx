import { cn } from "@/lib/cn";
import { Brand } from "@/components/brand";
import { NotificationBell } from "@/components/chat/notification-bell";
import { Disclaimer } from "@/components/disclaimer";
import { BottomNav, type NavSection } from "@/components/ui/bottom-nav";
import { StickerBadge } from "@/components/ui/sticker";

export function AppFrame({
  children,
  active,
  wide = false,
  showNav = true,
  showSeal = true,
}: {
  children: React.ReactNode;
  active?: NavSection;
  wide?: boolean;
  showNav?: boolean;
  showSeal?: boolean;
}): JSX.Element {
  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-30 border-b-2 border-ink/10 bg-paper/90 backdrop-blur">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-5 py-3">
          <Brand size="sm" />
          <div className="flex items-center gap-2">
            <NotificationBell />
            {showSeal ? <StickerBadge className="h-12 w-12" /> : null}
          </div>
        </div>
      </header>

      <main id="main" className="flex-1">
        <div
          className={cn(
            "mx-auto w-full px-4 pt-5 sm:px-5 sm:pt-8",
            showNav ? "pb-32" : "pb-10",
            wide ? "max-w-5xl" : "max-w-xl",
          )}
        >
          {children}
        </div>
      </main>

      {showNav ? (
        <BottomNav active={active} />
      ) : (
        <footer className="border-t-2 border-ink/10">
          <div className="mx-auto max-w-5xl px-5 py-5">
            <Disclaimer />
          </div>
        </footer>
      )}
    </div>
  );
}
