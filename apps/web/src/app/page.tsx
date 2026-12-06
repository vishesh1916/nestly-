import Link from "next/link";
import {
  APP_NAME,
  DISCLAIMER,
  DISCOVERY_RADIUS_METERS,
  LAUNCH_CITIES,
  LAUNCH_MARKET,
} from "@nestly/shared";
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
    body: "Nobody appears in a deck until their email address is confirmed. A profile photo is optional, and it shows on the card if you add one.",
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

const NAV_LINK =
  "hidden text-[11px] font-bold uppercase tracking-[0.18em] text-ink/60 hover:text-ink sm:block";

export default function LandingPage(): JSX.Element {
  const radiusKm = Math.round(DISCOVERY_RADIUS_METERS / 1000);
  const facts = [
    [`${radiusKm} km`, "search radius"],
    ["8", "living habits"],
    ["0", "protected traits"],
  ];

  return (
    <div className="min-h-screen">
      <IntroFilm />
      <ScrollProgress />

      <header className="sticky top-0 z-40 border-b-2 border-ink/10 bg-paper/85 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-5 py-3 sm:px-6 md:px-8">
          <Brand size="md" />
          <nav className="flex items-center gap-3 sm:gap-6">
            <Link href="#how" className={NAV_LINK}>
              How it works
            </Link>
            <Link href="#rules" className={NAV_LINK}>
              House rules
            </Link>
            <ButtonLink href="/auth" size="sm">
              Create profile
            </ButtonLink>
          </nav>
        </div>
      </header>

      <main id="main">
        <section className="mx-auto max-w-6xl px-5 pb-10 pt-8 sm:px-6 sm:pt-12 md:px-8 lg:pb-16 lg:pt-16">
          <div className="grid items-center gap-10 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)] lg:gap-16">
            <Reveal>
              <p className="label-caps text-forest-700">Flatmate finder · {LAUNCH_MARKET}</p>
              <h1 className="mt-3 font-display text-[2.65rem] leading-[0.98] text-ink sm:text-6xl lg:text-7xl">
                find a flatmate
                <br />
                <span className="text-bloom-500">who fits</span> how
                <br />
                you live
              </h1>
              <p className="mt-5 max-w-md text-[15px] leading-relaxed text-ink/70 lg:max-w-lg lg:text-base">
                You see people whose budget, move-in date and area already line up with
                yours, ranked on how you actually keep a flat: cleaning, sleep, guests,
                noise. A chat opens when you both swipe right.
              </p>
              <div className="mt-6 flex flex-wrap items-center gap-3">
                <ButtonLink href="/auth" size="lg">
                  Create your profile
                </ButtonLink>
                <ButtonLink href="#how" variant="secondary" size="lg">
                  How it works
                </ButtonLink>
              </div>
            </Reveal>

            <Reveal variant="tilt" className="lg:pl-4">
              <div className="paper-card mx-auto max-w-sm rotate-[-1.2deg] p-6 sm:max-w-md">
                <div className="flex items-start gap-4">
                  <StickerBadge className="h-20 w-20 shrink-0" />
                  <p className="pt-1 text-[11px] font-semibold uppercase leading-relaxed tracking-[0.12em] text-ink/55">
                    Living preferences only. No personality quiz, no protected
                    characteristics, ever.
                  </p>
                </div>
                <dl className="mt-5 grid grid-cols-3 gap-2 border-t-2 border-ink/10 pt-4 text-center">
                  {facts.map(([value, label]) => (
                    <div key={label}>
                      <dt className="font-display text-2xl leading-none text-forest-700">
                        {value}
                      </dt>
                      <dd className="mt-1 text-[10px] font-bold uppercase tracking-[0.1em] text-ink/45">
                        {label}
                      </dd>
                    </div>
                  ))}
                </dl>
              </div>
            </Reveal>
          </div>
        </section>

        <section className="border-y-2 border-ink/10 bg-paperDeep/40">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-5 gap-y-2 px-5 py-3 sm:px-6 md:px-8">
            <p className="label-caps text-ink/40">Matching in</p>
            {LAUNCH_CITIES.map((city) => (
              <span
                key={city}
                className="text-[11px] font-bold uppercase tracking-[0.14em] text-ink/60"
              >
                {city}
              </span>
            ))}
          </div>
        </section>

        <section id="how" className="mx-auto max-w-6xl scroll-mt-24 px-5 py-8 sm:px-6 md:px-8 lg:py-12">
          <Reveal variant="tilt">
            <LandingExplainer />
          </Reveal>
        </section>

        <section
          id="rules"
          className="mx-auto max-w-6xl scroll-mt-24 px-5 pb-14 pt-2 sm:px-6 md:px-8 lg:grid lg:grid-cols-[minmax(0,16rem)_minmax(0,1fr)] lg:gap-14"
        >
          <Reveal>
            <h2 className="font-display text-3xl leading-none text-ink lg:text-4xl">
              house rules
            </h2>
            <p className="mt-3 max-w-xs text-[13px] leading-relaxed text-ink/55">
              What is built and running today, not what is planned.
            </p>
          </Reveal>
          <Reveal>
            <ol className="mt-6 border-t-2 border-ink/15 lg:mt-0">
              {RULES.map((rule, index) => (
                <li key={rule.title} className="flex gap-4 border-b border-ink/10 py-4">
                  <span className="w-6 shrink-0 pt-0.5 font-display text-lg leading-none text-bloom-500">
                    {String(index + 1).padStart(2, "0")}
                  </span>
                  <div className="min-w-0">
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

      <footer className="border-t-2 border-ink/10 bg-paperDeep/30">
        <div className="mx-auto flex max-w-6xl flex-col gap-6 px-5 py-8 sm:px-6 md:flex-row md:items-end md:justify-between md:px-8">
          <div className="max-w-xl">
            <Brand size="sm" />
            <p className="mt-3 text-[11px] font-semibold uppercase leading-relaxed tracking-[0.1em] text-ink/45">
              {DISCLAIMER} {APP_NAME} is a matching platform, not a landlord or letting
              agent. Always meet in a public place and never transfer money before viewing
              a room.
            </p>
          </div>
          <div className="flex flex-wrap gap-4 text-[11px] font-bold uppercase tracking-[0.14em] text-ink/45 md:justify-end">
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
