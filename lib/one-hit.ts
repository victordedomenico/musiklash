import { createHash } from "node:crypto";
import { ONE_HIT_CATALOG } from "./one-hit-catalog";

export function getOneHitPanel(year: number) {
  const pool = ONE_HIT_CATALOG[year] ?? [];
  // A shared seeded draw keeps a year's ballot stable across devices and restarts.
  return pool
    .map(([title, artist]) => {
      const key = createHash("sha256")
        .update(JSON.stringify([year, title, artist]))
        .digest("hex");
      return { key, title, artist };
    })
    .sort((a, b) => a.key.localeCompare(b.key))
    .slice(0, 10);
}
