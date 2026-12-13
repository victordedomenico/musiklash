import Link from "next/link";
import { ArrowRight, Disc, Headphones } from "lucide-react";
import type { Metadata } from "next";
import { FIRST_ONE_HIT_YEAR, LAST_ONE_HIT_YEAR } from "@/lib/community-music";
import { getI18n } from "@/lib/i18n";
import CreateHub from "@/components/CreateHub";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return {
    title: `${t.nav.create} — MusiKlash`,
    description: t.nav.createPageSubtitle,
  };
}

export default async function CreatePage() {
  const { t, locale } = await getI18n();
  const n = t.nav;
  const french = locale === "fr";

  return (
    <div className="page-shell py-6 md:py-10">
      <section
        className="relative overflow-hidden rounded-[36px] border px-6 py-10 text-center md:px-12 md:py-14"
        style={{
          borderColor: "var(--border-strong)",
          background: "var(--surface)",
        }}
      >
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              "radial-gradient(720px 380px at 50% 0%, rgba(239,68,68,0.18) 0%, rgba(255,59,116,0.08) 42%, transparent 70%)",
          }}
        />
        <div className="relative">
          <h1
            className="font-black tracking-[-0.04em]"
            style={{ fontSize: "clamp(2.5rem, 7vw, 4.5rem)", color: "var(--foreground)" }}
          >
            {n.create}
          </h1>
          <p
            className="mx-auto mt-4 max-w-xl text-lg leading-relaxed md:text-2xl"
            style={{ color: "var(--muted-strong)" }}
          >
            {n.createPageSubtitle}
          </p>
        </div>
      </section>

      <div className="mx-auto mt-8 w-full max-w-5xl">
        <section
          className="mb-6 grid gap-3 sm:grid-cols-2"
          aria-label={french ? "Jeux communautaires" : "Community games"}
        >
          <Link
            href="/moodtrack"
            className="card group flex items-center gap-4 p-4 hover:border-[#ff755d]"
          >
            <Headphones className="shrink-0 text-[#e96f57]" size={28} />
            <span className="flex-1">
              <strong className="block text-lg">Moodtrack</strong>
              <span className="text-sm text-[color:var(--muted)]">
                {french
                  ? "Choisis une bande-son et découvre le top 5."
                  : "Pick a soundtrack and see the top five."}
              </span>
            </span>
            <ArrowRight size={17} className="shrink-0" />
          </Link>
          <Link
            href="/rewind"
            className="card group flex items-center gap-4 p-4 hover:border-[#f5c413]"
          >
            <Disc className="shrink-0 text-[#b58a05]" size={28} />
            <span className="flex-1">
              <strong className="block text-lg">Rewind</strong>
              <span className="text-sm text-[color:var(--muted)]">
                {french
                  ? `Garde un tube par année, de ${FIRST_ONE_HIT_YEAR} à ${LAST_ONE_HIT_YEAR}.`
                  : `Save one hit per year from ${FIRST_ONE_HIT_YEAR} to ${LAST_ONE_HIT_YEAR}.`}
              </span>
            </span>
            <ArrowRight size={17} className="shrink-0" />
          </Link>
        </section>
        <CreateHub
          labels={{
            chooseMode: n.chooseMode,
            back: n.back,
            bracket: n.createBracket,
            bracketDesc: n.createBracketDesc,
            tierlist: n.createTierlist,
            tierlistDesc: n.createTierlistDesc,
            blindtest: n.createBlindtest,
            blindtestDesc: n.createBlindtestDesc,
            flashBlindtest: n.flashBlindtest,
            flashBlindtestDesc: n.flashBlindtestDesc,
            streamClash: n.createStreamClash,
            streamClashDesc: n.createStreamClashDesc,
            smashPass: n.createSmashPass,
            smashPassDesc: n.createSmashPassDesc,
            battleFeat: n.battleFeat,
            battleFeatDesc: n.createBattleFeatDesc,
            modeSolo: n.modeSolo,
            modeSoloDesc: n.modeSoloDesc,
            modeSoloAi: n.modeSoloAi,
            modeSoloAiDesc: n.modeSoloAiDesc,
            modeMulti: n.modeMulti,
            modeMultiDesc: n.modeMultiDesc,
          }}
        />
      </div>
    </div>
  );
}
