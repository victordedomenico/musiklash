import { notFound } from "next/navigation";
import type { Metadata } from "next";
import prisma from "@/lib/prisma";
import TierlistPlayer from "./TierlistPlayer";
import type { TierItem } from "@/components/TierlistBoard";
import ModeHero from "@/components/ui/ModeHero";
import { getI18n } from "@/lib/i18n";
import { createClient } from "@/lib/supabase/server";
import { getGuestIdentityFromCookies } from "@/lib/guest";
import { buildPageMetadata } from "@/lib/seo";
import FormatPicker from "@/components/tierlist-formats/FormatPicker";
import { getTierlistFormat, isFormatSavePayload, parseTierlistFormat } from "@/lib/tierlist-formats";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const tl = await prisma.tierlist.findUnique({
    where: { id },
    select: { title: true, theme: true, visibility: true, coverUrl: true },
  });
  if (!tl) return { title: "Tierlist introuvable" };

  const description = tl.theme
    ? `Classez les morceaux de « ${tl.title} » (${tl.theme}) sur MusiKlash.`
    : `Classez les morceaux de « ${tl.title} » sur MusiKlash.`;

  return buildPageMetadata({
    title: tl.title,
    description,
    path: `/tierlist/${id}`,
    noIndex: tl.visibility !== "public",
    image: tl.coverUrl,
  });
}

export default async function TierlistPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ transient?: string; format?: string }>;
}) {
  const { id } = await params;
  const { transient, format: rawFormat } = await searchParams;
  const format = parseTierlistFormat(rawFormat);
  const { t } = await getI18n();

  const tl = await prisma.tierlist.findUnique({
    where: { id },
    select: {
      id: true,
      title: true,
      theme: true,
      visibility: true,
      ownerId: true,
      _count: { select: { rooms: true } },
      tracks: {
        where: { archived: false },
        orderBy: { position: "asc" },
        select: {
          position: true,
          deezerTrackId: true,
          title: true,
          artist: true,
          coverUrl: true,
        },
      },
    },
  });

  if (!tl) notFound();

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const guest = user ? null : await getGuestIdentityFromCookies();
  const canEdit = tl.ownerId === (user?.id ?? guest?.id) && tl._count.rooms === 0;

  // Only the classic board resumes from the last saved session; other formats
  // keep their in-progress state on the device.
  const latestSession = canEdit && format === "tierlist"
    ? await prisma.tierlistSession.findFirst({
        where: { tierlistId: tl.id, playerId: tl.ownerId },
        orderBy: { createdAt: "desc" },
        select: { placements: true },
      })
    : null;

  const tracks: TierItem[] = tl.tracks.map((t) => ({
    position: t.position,
    deezerTrackId: Number(t.deezerTrackId),
    title: t.title,
    artist: t.artist,
    coverUrl: t.coverUrl,
  }));

  return (
    <div className="page-shell max-w-5xl py-10">
      <ModeHero
        mode="tierlist"
        title={tl.title}
        subtitle={tl.theme ?? undefined}
        meta={[`${tracks.length} titres`]}
      >
        <p className="mt-3 text-xs text-[color:var(--muted)]">
          {format === "tierlist" ? t.tierlistPage.helper : getTierlistFormat(format).description}
        </p>
      </ModeHero>

      <div className="mt-6">
        <FormatPicker
          current={format}
          basePath={`/tierlist/${tl.id}`}
          extraParams={transient === "1" ? { transient: "1" } : {}}
        />
      </div>

      <TierlistPlayer
        tierlistId={tl.id}
        tracks={tracks}
        canEdit={canEdit}
        format={format}
        savedDraft={
          latestSession && !isFormatSavePayload(latestSession.placements)
            ? latestSession.placements
            : null
        }
        boardTexts={t.tierlistBoard}
        playerTexts={t.tierlistPlayer}
        transient={transient === "1"}
      />
    </div>
  );
}
