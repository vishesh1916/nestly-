import Link from "next/link";
import { APP_NAME, DISCLAIMER, LAUNCH_MARKET } from "@nestly/shared";
import { Brand } from "@/components/brand";
import { IntroFilm } from "@/components/landing/intro-film";
import { LandingExplainer } from "@/components/landing/landing-explainer";
import { ButtonLink } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Reveal } from "@/components/ui/reveal";
import { StickerBadge } from "@/components/ui/sticker";

export default function LandingPage(): JSX.Element {
  return (
    <div className="min-h-screen">
      <IntroFilm />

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
            Get started
          </ButtonLink>
        </nav>
      </header>

      <main id="main">
        <section className="mx-auto max-w-5xl px-5 pb-10 pt-4 sm:pt-8">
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
                Nestly matches on the things that actually decide whether sharing a flat
                works: budget, dates, distance and daily habits. Verified people. Mutual
                likes only.
              </p>
              <div className="mt-6 flex flex-wrap items-center gap-3">
                <ButtonLink href="/auth" size="lg">
                  Create your profile
                </ButtonLink>
                <ButtonLink href="#how" variant="secondary" size="lg">
                  How it works
                </ButtonLink>
              </div>
              <div className="mt-6 flex items-center gap-3">
                <StickerBadge className="h-14 w-14" />
                <p className="max-w-xs text-[11px] font-semibold uppercase leading-relaxed tracking-[0.12em] text-ink/50">
                  Living preferences only. No personality quiz, no protected
                  characteristics, ever.
                </p>
              </div>
            </Reveal>
          </div>
        </section>

        <section id="how" className="mx-auto max-w-5xl scroll-mt-20 px-5 py-10">
          <Reveal>
            <LandingExplainer />
          </Reveal>
        </section>

        <section className="mx-auto max-w-5xl px-5 pb-14 pt-4">
          <div className="grid gap-4 sm:grid-cols-3">
            {[
              {
                title: "Verified people",
                body: "Email verification is required before you appear in a deck. ID verification unlocks a verified badge.",
              },
              {
                title: "Report & block",
                body: "Reporting reaches our safety review, and either block or removal from the deck is immediate — three open reports pause an account.",
              },
              {
                title: "Honest privacy copy",
                body: "Chats are encrypted in transit and at rest. We do not claim end-to-end encryption until it ships.",
              },
            ].map((item, index) => (
              <Reveal key={item.title} delay={index * 90}>
                <Card className="h-full p-4">
                  <h3 className="text-sm font-bold uppercase tracking-[0.08em]">
                    {item.title}
                  </h3>
                  <p className="mt-1.5 text-[13px] leading-relaxed text-ink/65">
                    {item.body}
                  </p>
                </Card>
              </Reveal>
            ))}
          </div>
        </section>
      </main>

      <footer className="border-t-2 border-ink/10">
        <div className="mx-auto max-w-5xl px-5 py-8">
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
            <Link href="/discovery" className="hover:text-ink">
              Deck
            </Link>
            <Link href="/matches" className="hover:text-ink">
              Matches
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
