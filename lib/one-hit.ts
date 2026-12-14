import { createHash } from "node:crypto";
import { REWIND_CATALOG, type RewindEntry } from "./rewind-catalog";
import {
  ONE_HIT_YEARS,
  REWIND_LANGUAGES,
  REWIND_MIN_PANEL,
  REWIND_PANEL_SIZE,
  type RewindAvailability,
  type RewindLanguage,
} from "./community-music";
import { isMusicGenre, type MusicGenre } from "./genres";

export type RewindFilters = { lang?: RewindLanguage; genres?: readonly MusicGenre[] };

function entryKey(lang: RewindLanguage, year: number, [title, artist]: RewindEntry) {
  // English keys keep their original shape so votes cast before filters existed stay valid.
  const seed = lang === "en" ? [year, title, artist] : [lang, year, title, artist];
  return createHash("sha256").update(JSON.stringify(seed)).digest("hex");
}

export function getOneHitPanel(year: number, filters: RewindFilters = {}) {
  const lang = filters.lang ?? "en";
  const genres = filters.genres ?? [];
  const pool = (REWIND_CATALOG[lang]?.[year] ?? []).filter((entry) =>
    genres.length === 0
      ? entry[4] !== 1
      : entry[3] !== null && genres.includes(entry[3]),
  );
  // A shared seeded draw keeps a year's ballot stable across devices and restarts.
  const panel = pool
    .map((entry) => ({
      key: entryKey(lang, year, entry),
      title: entry[0],
      artist: entry[1],
      deezerId: entry[2],
      genre: entry[3],
    }))
    .sort((a, b) => a.key.localeCompare(b.key))
    .slice(0, REWIND_PANEL_SIZE);
  return panel.length >= REWIND_MIN_PANEL ? panel : [];
}

/** Normalizes filters coming from the client; returns null when they are invalid. */
export function parseRewindFilters(lang: unknown, genres: unknown) {
  const language = lang ?? "en";
  if (!REWIND_LANGUAGES.some((item) => item.value === language)) return null;
  const list = genres ?? [];
  if (!Array.isArray(list) || list.length > 14 || !list.every(isMusicGenre)) return null;
  return {
    lang: language as RewindLanguage,
    genres: [...new Set(list as MusicGenre[])].sort(),
  };
}

export function getRewindAvailability(): RewindAvailability {
  const availability = {} as RewindAvailability;
  for (const { value: lang } of REWIND_LANGUAGES) {
    availability[lang] = {};
    for (const year of ONE_HIT_YEARS) {
      const counts: Partial<Record<MusicGenre | "_", number>> = {};
      for (const [, , , genre, extendedOnly] of REWIND_CATALOG[lang]?.[year] ?? []) {
        if (extendedOnly !== 1) counts._ = (counts._ ?? 0) + 1;
        if (genre) counts[genre] = (counts[genre] ?? 0) + 1;
      }
      availability[lang][year] = counts;
    }
  }
  return availability;
}
