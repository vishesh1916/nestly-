import Link from "next/link";
import { APP_NAME, DISCLAIMER, LAUNCH_MARKET } from "@nestly/shared";
import { Brand } from "@/components/brand";
import { IntroFilm } from "@/components/landing/intro-film";
import { LandingExplainer } from "@/components/landing/landing-explainer";
import { ButtonLink } from "@/components/ui/button";
import { Reveal } from "@/components/ui/reveal";
import { ScrollProgress } from "@/components/ui/scroll-progress";
import { StickerBadge } from "@/components/ui/sticker";

const RULES = [
  {
    title: "email verified first",
    body: "Nobody appears in a deck until their address is confirmed. Photo and ID checks are optional and show as a badge on the card.",
  },
  {
    title: "blocking is instant",
    body: "A report from the chat goes to safety review with the reason you picked. Blocking removes that person from your deck in both directions straight away, and three open reports pause an account until a person has read them.",
  },
  {
    title: "the chat stays private",
    body: "Messages are encrypted in transit and at rest. We do not claim end-to-end encryption until it ships, and your bio is plain text that never gets parsed into filters.",
  },
];

export default function LandingPage(): JSX.Element {
  return (
    <div className="min-h-screen">
      <IntroFilm />
      <ScrollProgress />

      <header className="mx-auto flex max-w-5xl items-center justify-between px-5 py-4">
        <Brand size="md" />
        <nav className="flex items-center gap-3">
          <Link
            href="#how"
            className="hidden text-[11px] font-bold uppercase tracking-[0.18em] text-ink/60 hover:text-ink sm:block"
          >
            How it works
          </Link>
          <ButtonLink href="/auth" size="sm">
            Create profile
          </ButtonLink>
        </nav>
      </header>

      <main id="main">
        <section className="mx-auto max-w-5xl px-5 pb-5 pt-2 sm:pt-5">
          <div className="max-w-2xl">
            <Reveal>
              <p className="label-caps text-forest-700">
                Flatmate finder · {LAUNCH_MARKET}
              </p>
              <h1 className="mt-3 font-display text-[2.65rem] leading-[0.98] text-ink sm:text-6xl">
                find a flatmate
                <br />
                <span className="text-bloom-500">who fits</span> how
                <br />
                you live
              </h1>
              <p className="mt-5 max-w-md text-[15px] leading-relaxed text-ink/70">
                You see people whose budget, move-in date and area already line up with
                yours, ranked on how you actually keep a flat: cleaning, sleep, guests,
                noise. A chat opens when you both swipe right.
              </p>
              <div className="mt-5 flex flex-wrap items-center gap-3">
                <ButtonLink href="/auth" size="lg">
                  Create your profile
                </ButtonLink>
                <ButtonLink href="#how" variant="secondary" size="lg">
                  How it works
                </ButtonLink>
              </div>
              <div className="mt-4 flex items-center gap-3">
                <StickerBadge className="h-14 w-14" />
                <p className="max-w-xs text-[11px] font-semibold uppercase leading-relaxed tracking-[0.12em] text-ink/50">
                  Living preferences only. No personality quiz, no protected
                  characteristics, ever.
                </p>
              </div>
            </Reveal>
          </div>
        </section>

        <section id="how" className="mx-auto max-w-5xl scroll-mt-16 px-5 py-5">
          <Reveal variant="tilt">
            <LandingExplainer />
          </Reveal>
        </section>

        <section className="mx-auto max-w-5xl px-5 pb-10 pt-4">
          <Reveal>
            <h2 className="font-display text-3xl leading-none text-ink">house rules</h2>
            <ol className="mt-3 border-t-2 border-ink/15">
              {RULES.map((rule, index) => (
                <li
                  key={rule.title}
                  className="grid gap-1 border-b border-ink/10 py-4 sm:grid-cols-[2.5rem_1fr] sm:gap-4"
                >
                  <span className="font-display text-lg leading-none text-bloom-500">
                    {String(index + 1).padStart(2, "0")}
                  </span>
                  <div>
                    <h3 className="text-sm font-bold uppercase tracking-[0.08em]">
                      {rule.title}
                    </h3>
                    <p className="mt-1 max-w-2xl text-[13px] leading-relaxed text-ink/65">
                      {rule.body}
                    </p>
                  </div>
                </li>
              ))}
            </ol>
          </Reveal>
        </section>
      </main>

      <footer className="border-t-2 border-ink/10">
        <div className="mx-auto max-w-5xl px-5 py-7">
          <Brand size="sm" />
          <p className="mt-3 max-w-2xl text-[11px] font-semibold uppercase leading-relaxed tracking-[0.1em] text-ink/45">
            {DISCLAIMER} {APP_NAME} is a matching platform, not a landlord or letting
            agent. Always meet in a public place and never transfer money before viewing
            a room.
          </p>
          <div className="mt-5 flex flex-wrap gap-4 text-[11px] font-bold uppercase tracking-[0.14em] text-ink/45">
            <Link href="/auth" className="hover:text-ink">
              Sign in
            </Link>
            <span>
              © {new Date().getFullYear()} {APP_NAME}
            </span>
          </div>
        </div>
      </footer>
    </div>
  );
}
