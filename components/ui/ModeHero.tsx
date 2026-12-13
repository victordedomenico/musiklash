import type { CSSProperties, ReactNode } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ChartColumnIncreasing,
  Heart,
  ListOrdered,
  Mic,
  Music,
  Swords,
  Zap,
  type LucideIcon,
} from "lucide-react";
import styles from "./ModeHero.module.css";

export type GameModeKey =
  | "bracket"
  | "tierlist"
  | "blindtest"
  | "flash"
  | "streamclash"
  | "smashpass"
  | "battlefeat";

/** Visual identity of each game mode, aligned with the colors of the create hub. */
export const GAME_MODES: Record<GameModeKey, { label: string; color: string; icon: LucideIcon }> = {
  bracket: { label: "Bracket", color: "#f59e0b", icon: Swords },
  tierlist: { label: "Tierlist", color: "#3b82f6", icon: ListOrdered },
  blindtest: { label: "Blindtest", color: "#ef4444", icon: Music },
  flash: { label: "Blindtest éclair", color: "#20df70", icon: Zap },
  streamclash: { label: "Stream Clash", color: "#8b5cf6", icon: ChartColumnIncreasing },
  smashpass: { label: "Smash or Pass", color: "#ec4899", icon: Heart },
  battlefeat: { label: "BattleFeat", color: "#ff3b74", icon: Mic },
};

export default function ModeHero({
  mode,
  title,
  subtitle,
  kicker,
  meta = [],
  back,
  size = "md",
  children,
}: {
  mode: GameModeKey;
  title: string;
  subtitle?: ReactNode;
  /** Replaces the mode name in the small label above the title. */
  kicker?: string;
  /** Short facts shown as chips (track count, difficulty, multiplayer…). */
  meta?: (string | false | null | undefined)[];
  back?: { href: string; label: string };
  /** `lg` for creation pages, `md` for play, results and room pages. */
  size?: "md" | "lg";
  children?: ReactNode;
}) {
  const { label, color, icon: Icon } = GAME_MODES[mode];
  const chips = meta.filter((item): item is string => Boolean(item));
  return (
    <div className={styles.wrap} style={{ "--mode-color": color } as CSSProperties}>
      {back && (
        <Link href={back.href} className={styles.back}>
          <ArrowLeft size={15} /> {back.label}
        </Link>
      )}
      <header className={styles.hero} data-size={size}>
        <Icon className={styles.motif} aria-hidden strokeWidth={1.25} />
        <p className={styles.kicker}>
          <Icon size={15} aria-hidden /> {kicker ?? label}
        </p>
        <h1 className={styles.title}>{title}</h1>
        {subtitle ? <p className={styles.subtitle}>{subtitle}</p> : null}
        {chips.length > 0 && (
          <ul className={styles.meta}>
            {chips.map((chip) => (
              <li key={chip}>{chip}</li>
            ))}
          </ul>
        )}
        {children}
      </header>
    </div>
  );
}
