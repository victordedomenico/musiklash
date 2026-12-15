import Link from "next/link";
import { TIERLIST_FORMATS, type TierlistFormatId } from "@/lib/tierlist-formats";

/** Format switcher: each format is a URL (?format=…), so it can be shared. */
export default function FormatPicker({
  current,
  basePath,
  extraParams = {},
}: {
  current: TierlistFormatId;
  basePath: string;
  extraParams?: Record<string, string>;
}) {
  return (
    <nav aria-label="Format de classement" className="mb-6">
      <p className="mb-2 text-xs font-bold uppercase tracking-wider text-[color:var(--muted)]">
        Format
      </p>
      <ul className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-2 sm:grid sm:grid-cols-[repeat(auto-fill,minmax(132px,1fr))] sm:overflow-visible">
        {TIERLIST_FORMATS.map((format) => {
          const params = new URLSearchParams(extraParams);
          if (format.id !== "tierlist") params.set("format", format.id);
          const query = params.toString();
          const active = format.id === current;
          return (
            <li key={format.id} className="shrink-0">
              <Link
                href={`${basePath}${query ? `?${query}` : ""}`}
                scroll={false}
                aria-current={active ? "page" : undefined}
                title={format.description}
                className={`flex h-full w-32 flex-col gap-1 rounded-xl border px-3 py-2 transition sm:w-auto ${
                  active
                    ? "border-[color:var(--accent)] bg-[color:var(--accent)]/10"
                    : "border-[color:var(--border)] bg-[color:var(--surface)] hover:border-[color:var(--accent)]/50"
                }`}
              >
                <span className="font-mono text-xs font-black tracking-tight text-[color:var(--accent)]">
                  {format.badge}
                </span>
                <span className="text-sm font-semibold leading-tight">{format.label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
