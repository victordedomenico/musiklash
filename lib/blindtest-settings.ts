import { TIMER_SECONDS } from "./blindtest-utils";

export const BLINDTEST_LISTEN_OPTIONS = [5, 10, 15, 20, 25] as const;
export const BLINDTEST_REVEAL_OPTIONS = [0, 5, 7, 10, 15] as const;
export const BLINDTEST_HINT_OPTIONS = ["none", "cover", "artist"] as const;
export const BLINDTEST_AUTO_ADVANCE_MS = 3000;

export type BlindtestSettings = {
  listenSeconds: number;
  revealSeconds: number;
  autoAdvance: boolean;
  hint: (typeof BLINDTEST_HINT_OPTIONS)[number];
};

export const DEFAULT_BLINDTEST_SETTINGS: BlindtestSettings = {
  listenSeconds: 15,
  revealSeconds: 0,
  autoAdvance: false,
  hint: "none",
};

export const LEGACY_BLINDTEST_SETTINGS: BlindtestSettings = {
  ...DEFAULT_BLINDTEST_SETTINGS,
  listenSeconds: TIMER_SECONDS,
  hint: "cover",
};

export function readBlindtestSettings(value: unknown): BlindtestSettings {
  if (!value || typeof value !== "object") return LEGACY_BLINDTEST_SETTINGS;
  const settings = value as Partial<BlindtestSettings>;
  return {
    listenSeconds:
      BLINDTEST_LISTEN_OPTIONS.find((seconds) => seconds === settings.listenSeconds) ??
      LEGACY_BLINDTEST_SETTINGS.listenSeconds,
    revealSeconds:
      BLINDTEST_REVEAL_OPTIONS.find((seconds) => seconds === settings.revealSeconds) ?? 0,
    autoAdvance: settings.autoAdvance === true,
    hint: BLINDTEST_HINT_OPTIONS.find((hint) => hint === settings.hint) ?? "cover",
  };
}

export function needsManualBlindtestReveal(settings: BlindtestSettings) {
  return settings.listenSeconds !== TIMER_SECONDS && settings.revealSeconds === 0;
}
