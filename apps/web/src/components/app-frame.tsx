import { cn } from "@/lib/cn";
import { Brand } from "@/components/brand";
import { NotificationBell } from "@/components/chat/notification-bell";
import { Disclaimer } from "@/components/disclaimer";
import { BottomNav, DesktopNav, type NavSection } from "@/components/ui/bottom-nav";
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
        <div className="mx-auto flex w-full max-w-6xl items-center justify-between gap-4 px-4 py-3 sm:px-6 md:px-8">
          <Brand size="sm" />
          <div className="flex items-center gap-2">
            {showNav ? <DesktopNav active={active} /> : null}
            <NotificationBell />
            {showSeal ? <StickerBadge className="hidden h-12 w-12 sm:block" /> : null}
          </div>
        </div>
      </header>

      <main id="main" className="flex-1">
        <div
          className={cn(
            "mx-auto w-full px-4 pt-5 sm:px-6 sm:pt-8 md:pt-10",
            showNav ? "pb-28 md:pb-16" : "pb-10",
            wide ? "max-w-6xl" : "max-w-xl md:max-w-2xl",
          )}
        >
          {children}
        </div>
      </main>

      {showNav ? <BottomNav active={active} /> : null}

      <footer className={cn("border-t-2 border-ink/10", showNav && "hidden md:block")}>
        <div
          className={cn(
            "mx-auto px-4 py-5 sm:px-6 md:px-8",
            wide ? "max-w-6xl" : "max-w-xl md:max-w-2xl",
          )}
        >
          <Disclaimer />
        </div>
      </footer>
    </div>
  );
}
