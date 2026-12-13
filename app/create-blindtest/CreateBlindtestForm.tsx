"use client";

import { MAX_BRACKET_TRACKS } from "@/lib/bracket";
import { useState, useTransition } from "react";
import TrackPicker from "@/components/TrackPicker";
import GenrePicker from "@/components/GenrePicker";
import {
  BLINDTEST_LISTEN_OPTIONS,
  BLINDTEST_REVEAL_OPTIONS,
  BLINDTEST_HINT_OPTIONS,
  DEFAULT_BLINDTEST_SETTINGS,
} from "@/lib/blindtest-settings";
import { FLASH_TRACKS_PER_SESSION } from "@/lib/blindtest-flash";
import { createBlindtest, type BlindtestTrackInput } from "./actions";
import Input from "@/components/ui/Input";
import type { MusicGenre } from "@/lib/genres";

export default function CreateBlindtestForm({
  mode,
  variant = "classic",
}: {
  mode: "solo" | "multi";
  variant?: "classic" | "flash";
}) {
  const [title, setTitle] = useState("");
  const [genre, setGenre] = useState<MusicGenre | null>(null);
  const [visibility, setVisibility] = useState<"private" | "public" | "none">("private");
  const [tracks, setTracks] = useState<BlindtestTrackInput[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const [settings, setSettings] = useState(DEFAULT_BLINDTEST_SETTINGS);
  const isFlash = variant === "flash";
  const minimumTracks = isFlash ? FLASH_TRACKS_PER_SESSION : 3;
  const maximumTracks = MAX_BRACKET_TRACKS;

  const onSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (tracks.length < minimumTracks) {
      setError(`Il faut au moins ${minimumTracks} morceaux.`);
      return;
    }
    startTransition(async () => {
      const res = await createBlindtest({
        title,
        genre,
        visibility,
        tracks,
        mode,
        variant,
        settings,
      });
      if (res?.error) setError(res.error);
    });
  };

  const visHint =
    mode === "multi"
      ? "En multijoueur, le blindtest doit rester publié (la room en dépend)."
      : visibility === "public"
        ? "Visible dans Explorer. Accessible à tous par lien."
        : visibility === "private"
          ? "Non visible dans Explorer. Accessible par lien direct ou depuis ta bibliothèque."
          : "Éphémère : le blindtest sera supprimé définitivement après la partie.";

  return (
    <form onSubmit={onSubmit} className="space-y-6">
      {/* Ligne 1 — Titre */}
      <div>
        <label className="text-sm font-medium">Titre</label>
        <Input
          required
          className="mt-1 max-w-md"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Ex. Rap FR années 2010"
        />
      </div>

      {/* Ligne 2 — Genre musical */}
      <GenrePicker value={genre} onChange={setGenre} />

      {/* Ligne 3 — Publication */}
      <div>
        <label className="text-sm font-medium">Publication</label>
        <div className="mt-1 flex flex-wrap gap-2">
          {(["private", "public", "none"] as const).map((v) => (
            <button
              key={v}
              type="button"
              disabled={mode === "multi" && v === "none"}
              onClick={() => setVisibility(v)}
              className="btn-chip disabled:opacity-40 disabled:cursor-not-allowed"
              data-active={visibility === v}
            >
              {v === "private"
                ? "Publié — Privé"
                : v === "public"
                  ? "Publié — Public"
                  : "Non publié"}
            </button>
          ))}
        </div>
        <p className="mt-2 text-xs text-[color:var(--muted)]">{visHint}</p>
      </div>

      {!isFlash && (
        <fieldset className="card grid gap-4 p-4 sm:grid-cols-2">
          <legend className="px-2 text-sm font-bold">Réglages de la partie</legend>
          <label className="grid gap-1 text-sm font-medium">
            Durée d’écoute
            <select
              className="input"
              value={settings.listenSeconds}
              onChange={(e) => setSettings({ ...settings, listenSeconds: Number(e.target.value) })}
            >
              {BLINDTEST_LISTEN_OPTIONS.map((seconds) => (
                <option key={seconds} value={seconds}>
                  {seconds} s
                </option>
              ))}
            </select>
          </label>
          <label className="grid gap-1 text-sm font-medium">
            Affichage de la réponse
            <select
              className="input"
              value={settings.revealSeconds}
              onChange={(e) => setSettings({ ...settings, revealSeconds: Number(e.target.value) })}
            >
              {BLINDTEST_REVEAL_OPTIONS.map((seconds) => (
                <option key={seconds} value={seconds}>
                  {seconds ? `${seconds} s après la fin de l’écoute` : "Manuel"}
                </option>
              ))}
            </select>
          </label>
          <label className="grid gap-1 text-sm font-medium">
            Enchaînement auto
            <select
              className="input"
              value={String(settings.autoAdvance)}
              onChange={(e) => setSettings({ ...settings, autoAdvance: e.target.value === "true" })}
            >
              <option value="false">Non</option>
              <option value="true">Oui · 3 s après la réponse</option>
            </select>
          </label>
          <label className="grid gap-1 text-sm font-medium">
            Indice
            <select
              className="input"
              value={settings.hint}
              onChange={(e) =>
                setSettings({
                  ...settings,
                  hint: BLINDTEST_HINT_OPTIONS.find((hint) => hint === e.target.value) ?? "none",
                })
              }
            >
              <option value="none">Aucun</option>
              <option value="cover">Pochette floutée</option>
              <option value="artist">Nom de l’artiste</option>
            </select>
          </label>
        </fieldset>
      )}

      {/* Picker */}
      <TrackPicker
        size={maximumTracks}
        selected={tracks}
        onChange={setTracks}
        unlimited
        genre={genre}
      />

      {error ? (
        <div className="rounded-xl border border-red-900/40 bg-red-950/20 px-4 py-3 text-sm text-red-400">
          {error}
        </div>
      ) : null}

      {/* Footer */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-t border-[color:var(--border)] pt-4">
        <p className="text-sm text-[color:var(--muted)]">
          {isFlash
            ? `${tracks.length} morceaux sélectionnés · min. ${FLASH_TRACKS_PER_SESSION} ; 5 tirés par partie`
            : `${tracks.length} morceau${tracks.length > 1 ? "x" : ""} sélectionné${tracks.length > 1 ? "s" : ""} · min. ${minimumTracks}`}
        </p>
        <button
          type="submit"
          disabled={pending || tracks.length < minimumTracks}
          className="btn-primary disabled:opacity-50"
        >
          {pending
            ? "Création…"
            : mode === "multi"
              ? "Créer et lancer la room"
              : isFlash
                ? "Lancer le Blindtest éclair"
                : "Créer le blindtest"}
        </button>
      </div>
    </form>
  );
}
