"use client";

import { useEffect, useRef, useState, type CSSProperties, type FormEvent } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Clapperboard,
  Languages,
  Pause,
  Play,
  Rewind,
  Search,
  Shuffle,
  Tags,
  Trophy,
} from "lucide-react";
import { loadCommunityRound, loadOneHitAudio, voteCommunityRound } from "@/app/moodtrack/actions";
import {
  LAST_ONE_HIT_YEAR,
  REWIND_LANGUAGES,
  SITUATION_SETS,
  getRewindYears,
  type RewindAvailability,
  type RewindLanguage,
  type CommunityResult,
  type CommunityRound,
  type CommunityTrack,
} from "@/lib/community-music";
import { useMusicPreview } from "@/lib/use-music-preview";
import type { BracketPreviewSource } from "@/lib/bracket-preview-source";
import { fetchTrackPreview } from "@/lib/deezer-preview-client";
import MusicSourceAttribution from "@/components/MusicSourceAttribution";
import { MUSIC_GENRES, type MusicGenre } from "@/lib/genres";
import PreviewSourceSwitch from "@/components/PreviewSourceSwitch";
import TrackPreviewBar from "@/components/TrackPreviewBar";
import styles from "./CommunityMusicGame.module.css";

type SearchTrack = {
  id: number;
  title: string;
  artist: { name: string };
  album: { title?: string; cover_medium?: string };
};

function CommunityTracklist({
  tracks,
  result,
  selected,
  onSelect,
  onPlay,
  isPlaying,
  pendingAudio,
  showRank = true,
}: {
  showRank?: boolean;
  tracks: CommunityTrack[];
  result: CommunityResult | null;
  selected: string;
  onSelect: (key: string) => void;
  onPlay: (track: CommunityTrack) => void;
  isPlaying: (key: string) => boolean;
  pendingAudio: string;
}) {
  const votes = new Map(result?.tracks.map((track) => [track.key, track.votes]));
  if (result) votes.set(result.ownKey, result.ownTrack.votes);
  return (
    <ol
      className={styles.tracklist}
      data-voting={!result}
      aria-label={result ? "Résultats des votes" : "Titres à choisir"}
    >
      {tracks.map((track, index) => {
        const chosen = (result?.ownKey ?? selected) === track.key;
        const count = votes.get(track.key) ?? 0;
        const share = result?.total ? Math.round((count / result.total) * 100) : 0;
        const leader = Boolean(result) && index === 0 && count > 0 && showRank;
        return (
          <li
            key={track.key}
            className={styles.track}
            data-selected={chosen}
            data-result={Boolean(result)}
            data-leader={leader}
            style={{ "--share": `${share}%` } as CSSProperties}
          >
            {showRank && (
              <span className={styles.rank} aria-hidden>
                {leader ? <Trophy size={15} /> : String(index + 1).padStart(2, "0")}
              </span>
            )}
            <button
              type="button"
              className={styles.play}
              aria-label={`${isPlaying(track.key) ? "Mettre en pause" : "Écouter"} ${track.title}`}
              aria-busy={pendingAudio === track.key}
              data-playing={isPlaying(track.key)}
              onClick={() => onPlay(track)}
            >
              {track.coverUrl && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={track.coverUrl} loading="lazy" alt="" className={styles.cover} />
              )}
              <span className={styles.playIcon}>
                {isPlaying(track.key) ? <Pause size={17} /> : <Play size={17} />}
              </span>
            </button>
            <div className={styles.trackText}>
              <strong>{track.title}</strong>
              <span>
                {track.artist}
                {chosen && result ? <em className={styles.mine}>Ton choix</em> : null}
              </span>
            </div>
            {result ? (
              <span className={styles.count}>
                {share} %{" "}
                <small>
                  {count} vote{count === 1 ? "" : "s"}
                </small>
              </span>
            ) : (
              <button
                type="button"
                className={styles.choose}
                aria-label={`Choisir ${track.title}`}
                aria-pressed={chosen}
                onClick={() => onSelect(track.key)}
              >
                {chosen ? (
                  <>
                    <Check size={16} /> Gardé
                  </>
                ) : (
                  "Choisir"
                )}
              </button>
            )}
          </li>
        );
      })}
    </ol>
  );
}

function RoundBallot({ round }: { round: CommunityRound }) {
  const [tracks, setTracks] = useState<CommunityTrack[]>([]);
  const [result, setResult] = useState<CommunityResult | null>(null);
  const [selected, setSelected] = useState("");
  const [selection, setSelection] = useState<CommunityTrack | null>(null);
  const [loading, setLoading] = useState(true);
  const [searching, setSearching] = useState(false);
  const [voting, setVoting] = useState(false);
  const [error, setError] = useState("");
  const [audioError, setAudioError] = useState<{
    source: BracketPreviewSource;
    message: string;
  } | null>(null);
  const [pendingAudio, setPendingAudio] = useState<{
    source: BracketPreviewSource;
    key: string;
  } | null>(null);
  const [searched, setSearched] = useState(false);
  const [query, setQuery] = useState("");
  const [loadVersion, setLoadVersion] = useState(0);
  const searchRequest = useRef<AbortController | null>(null);
  const audioRequest = useRef(0);
  const voteLock = useRef(false);
  const {
    source,
    setSource,
    stop,
    toggle,
    playDeezerUrl,
    playYoutubeTrack,
    isPlayingKey,
    isPlaying,
    nowPlayingKey,
    nowPlayingTitle,
    nowPlayingDeezerId,
    youtubeNow,
    youtubePlaying,
  } = useMusicPreview();
  const isOneHit = round.mode === "one-hit";

  useEffect(() => {
    let active = true;
    void loadCommunityRound(round)
      .then((response) => {
        if (!active) return;
        setTracks(response.tracks ?? []);
        setResult(response.result ?? null);
        setError(response.error ?? "");
        setLoading(false);
      })
      .catch(() => {
        if (!active) return;
        setError("Impossible de charger la manche.");
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [round, loadVersion]);

  useEffect(
    () => () => {
      searchRequest.current?.abort();
      audioRequest.current += 1;
    },
    [],
  );

  useEffect(
    () => () => {
      audioRequest.current += 1;
    },
    [source],
  );

  function stopPreview() {
    audioRequest.current += 1;
    setPendingAudio(null);
    setAudioError(null);
    stop();
  }

  function changePreviewSource(next: BracketPreviewSource) {
    if (source === next) return;
    stopPreview();
    setSource(next);
  }

  async function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const q = query.trim();
    if (q.length < 2) return;
    searchRequest.current?.abort();
    const controller = new AbortController();
    searchRequest.current = controller;
    setSearching(true);
    setError("");
    try {
      const response = await fetch(`/api/deezer/search?q=${encodeURIComponent(q)}`, {
        signal: controller.signal,
      });
      if (!response.ok) throw new Error("Recherche indisponible");
      const data = (await response.json()) as { data: SearchTrack[] };
      if (controller.signal.aborted) return;
      const found = data.data.map((track) => ({
        key: String(track.id),
        title: track.title,
        artist: track.artist.name,
        coverUrl: track.album.cover_medium,
        album: track.album.title,
      }));
      setTracks(found);
      setSearched(true);
    } catch {
      if (!controller.signal.aborted) setError("La recherche est indisponible. Réessaie.");
    } finally {
      if (!controller.signal.aborted) setSearching(false);
    }
  }

  async function play(track: CommunityTrack) {
    if (nowPlayingKey === track.key) {
      toggle();
      return;
    }
    const request = ++audioRequest.current;
    stop();
    setPendingAudio({ source, key: track.key });
    setAudioError(null);
    try {
      if (source === "youtube") {
        const found = await playYoutubeTrack(track.key, track.title, track.artist, track.album);
        if (!found && request === audioRequest.current) {
          setAudioError({
            source,
            message: `Extrait YouTube Music indisponible pour « ${track.title} ».`,
          });
        }
        return;
      }
      const audio =
        round.mode === "one-hit"
          ? await loadOneHitAudio(round, track.key)
          : { id: Number(track.key), preview: await fetchTrackPreview(Number(track.key)) };
      if (request !== audioRequest.current) return;
      if (audio?.preview) playDeezerUrl(track.key, track.title, audio.preview, audio.id);
      else
        setAudioError({ source, message: `Extrait Deezer indisponible pour « ${track.title} ».` });
    } catch {
      if (request === audioRequest.current)
        setAudioError({ source, message: "Impossible de lire cet extrait." });
    } finally {
      if (request === audioRequest.current) setPendingAudio(null);
    }
  }

  async function vote() {
    if (!selected || voteLock.current) return;
    voteLock.current = true;
    setVoting(true);
    setError("");
    try {
      const response = await voteCommunityRound(round, selected);
      if (response.result) {
        setResult(response.result);
        stopPreview();
      } else setError(response.error ?? "Impossible d’enregistrer le vote.");
    } catch {
      setError("Impossible d’enregistrer le vote. Réessaie.");
    } finally {
      voteLock.current = false;
      setVoting(false);
    }
  }

  if (loading)
    return (
      <p className={styles.notice} role="status">
        Chargement de la manche…
      </p>
    );

  const counts = new Map(result?.tracks.map((track) => [track.key, track.votes]));
  const rankedTracks =
    isOneHit && result
      ? [...tracks].sort((a, b) => (counts.get(b.key) ?? 0) - (counts.get(a.key) ?? 0))
      : (result?.tracks.slice(0, 5) ?? tracks);
  const displayedTracks =
    selection && !result && !tracks.some(({ key }) => key === selection.key)
      ? [selection, ...rankedTracks]
      : rankedTracks;
  const ownInTop = result ? rankedTracks.some(({ key }) => key === result.ownKey) : false;

  return (
    <section className={styles.ballot}>
      <div className={styles.ballotHeader}>
        <ol className={styles.steps} aria-label="Étapes">
          <li data-done={Boolean(selected) || Boolean(result)}>Écoute</li>
          <li data-active={!result} data-done={Boolean(result)}>
            {isOneHit ? "Garde un titre" : "Choisis"}
          </li>
          <li data-active={Boolean(result)}>Compare</li>
        </ol>
        <h2>
          {result
            ? isOneHit
              ? "Les votes de l’année"
              : "Le top 5 des joueurs"
            : isOneHit
              ? "Écoute, puis garde un titre"
              : "Choisis la bande-son"}
        </h2>
        {result && (
          <p>
            {result.total} vote{result.total === 1 ? "" : "s"} · Ton titre est n°{result.ownRank}
          </p>
        )}
      </div>
      <PreviewSourceSwitch
        source={source}
        onChange={changePreviewSource}
        className="justify-self-start"
      />
      {nowPlayingTitle && (
        <div className={styles.preview}>
          <TrackPreviewBar
            key={nowPlayingKey}
            title={nowPlayingTitle}
            deezerTrackId={nowPlayingDeezerId}
            isPlaying={isPlaying}
            onToggle={toggle}
            source={source}
            youtubeVideoId={youtubeNow?.videoId ?? null}
            youtubeActive={youtubePlaying}
            compactYoutubeLink={false}
          />
        </div>
      )}
      {!isOneHit && !result && (
        <form className={styles.search} onSubmit={search}>
          <div>
            <Search size={18} aria-hidden />
            <input
              className="input"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              aria-label="Titre ou artiste"
              placeholder="Cherche un titre ou un artiste"
              maxLength={100}
              required
            />
          </div>
          <button
            type="submit"
            className="btn-primary"
            disabled={query.trim().length < 2 || searching}
          >
            {searching ? "Recherche…" : "Rechercher"}
          </button>
        </form>
      )}
      <p className={styles.audioNotice} role="status">
        {audioError?.source === source ? audioError.message : null}
      </p>
      {!result && !isOneHit && searched && tracks.length === 0 && !searching && (
        <p className={styles.notice}>
          Aucun titre trouvé. Essaie un autre titre ou le nom de l’artiste.
        </p>
      )}
      {displayedTracks.length > 0 && (
        <CommunityTracklist
          tracks={displayedTracks}
          result={result}
          selected={selected}
          onSelect={(key) => {
            if (voting) return;
            setSelected(key);
            setSelection(displayedTracks.find((track) => track.key === key) ?? null);
          }}
          onPlay={(track) => void play(track)}
          isPlaying={isPlayingKey}
          pendingAudio={pendingAudio?.source === source ? pendingAudio.key : ""}
        />
      )}
      {result && !ownInTop && !isOneHit && (
        <div className={styles.ownResult}>
          <h3>Ton choix · n°{result.ownRank}</h3>
          <CommunityTracklist
            tracks={[result.ownTrack]}
            result={result}
            showRank={false}
            selected=""
            onSelect={() => {}}
            onPlay={(track) => void play(track)}
            isPlaying={isPlayingKey}
            pendingAudio={pendingAudio?.source === source ? pendingAudio.key : ""}
          />
        </div>
      )}
      {!result && displayedTracks.length > 0 && (
        <div className={styles.voteBar}>
          <p>
            {selection ? (
              <>
                Ton choix : <strong>{selection.title}</strong> · {selection.artist}
              </>
            ) : (
              "Sélectionne un titre pour voter."
            )}
          </p>
          <button
            type="button"
            className={`btn-primary ${styles.vote}`}
            disabled={!selected || voting}
            onClick={() => void vote()}
          >
            {voting ? "Enregistrement…" : "Valider mon vote"} <ArrowRight size={17} />
          </button>
        </div>
      )}
      {error && (
        <div className={styles.error}>
          <p role="alert">{error}</p>
          <button
            type="button"
            className="btn-ghost"
            onClick={() => {
              setLoading(true);
              setLoadVersion((version) => version + 1);
            }}
          >
            Recharger la manche
          </button>
        </div>
      )}
      {(isOneHit || tracks.length > 0 || result) && (
        <div className="flex flex-wrap gap-3">
          {!nowPlayingTitle && <MusicSourceAttribution source={source} compact />}
          {!isOneHit && source === "youtube" && <MusicSourceAttribution source="deezer" compact />}
        </div>
      )}
    </section>
  );
}

function nearestYear(years: readonly number[], target: number) {
  return years.reduce(
    (best, year) => (Math.abs(year - target) < Math.abs(best - target) ? year : best),
    years[0],
  );
}

export function RewindGame({
  availability,
  initialYear = LAST_ONE_HIT_YEAR,
}: {
  availability: RewindAvailability;
  initialYear?: number;
}) {
  const [lang, setLang] = useState<RewindLanguage>("en");
  const [genres, setGenres] = useState<MusicGenre[]>([]);
  const [requestedYear, setRequestedYear] = useState(initialYear);

  const years = getRewindYears(availability, lang, genres);
  const year = years.length > 0 ? nearestYear(years, requestedYear) : null;
  const yearIndex = year === null ? -1 : years.indexOf(year);
  const decades = Array.from(new Set(years.map((item) => Math.floor(item / 10) * 10))).sort(
    (a, b) => a - b,
  );
  const decade = year === null ? null : Math.floor(year / 10) * 10;
  // Styles worth offering: those that fill a ballot on their own for a few years.
  const genreOptions = MUSIC_GENRES.filter(
    ({ value }) => getRewindYears(availability, lang, [value]).length >= 3,
  );
  const languageInfo = REWIND_LANGUAGES.find((item) => item.value === lang);

  function toggleGenre(genre: MusicGenre) {
    setGenres((current) =>
      current.includes(genre)
        ? current.filter((item) => item !== genre)
        : [...current, genre].sort(),
    );
  }
  function chooseLanguage(next: RewindLanguage) {
    setLang(next);
    setGenres([]);
  }

  return (
    <div className={`page-shell ${styles.shell} ${styles.rewind}`}>
      <Link href="/create" className={styles.back}>
        <ArrowLeft size={16} /> Tous les modes
      </Link>
      <header className={styles.hero}>
        <div className={styles.heroText}>
          <p className={styles.kicker}>
            <Rewind size={18} /> Rewind
          </p>
          <h1>Un seul tube par année.</h1>
          <p>
            Jusqu’à dix hits sortis la même année. Écoute-les, garde ton préféré, puis découvre les
            votes.
          </p>
        </div>
        <div className={styles.yearControl}>
          <label htmlFor="rewind-year">Année</label>
          <div className={styles.yearDial}>
            <button
              type="button"
              aria-label="Année précédente"
              disabled={yearIndex < 0 || yearIndex >= years.length - 1}
              onClick={() => setRequestedYear(years[yearIndex + 1])}
            >
              <ArrowLeft size={20} />
            </button>
            <select
              id="rewind-year"
              value={year ?? ""}
              disabled={year === null}
              onChange={(event) => setRequestedYear(Number(event.target.value))}
            >
              {years.map((option) => (
                <option key={option}>{option}</option>
              ))}
            </select>
            <button
              type="button"
              aria-label="Année suivante"
              disabled={yearIndex <= 0}
              onClick={() => setRequestedYear(years[yearIndex - 1])}
            >
              <ArrowRight size={20} />
            </button>
          </div>
          <button
            type="button"
            className={styles.shuffle}
            disabled={years.length === 0}
            onClick={() => setRequestedYear(years[Math.floor(Math.random() * years.length)])}
          >
            <Shuffle size={15} /> Année au hasard
          </button>
        </div>
      </header>

      <section className={styles.filters} aria-label="Personnaliser Rewind">
        <div className={styles.filterRow}>
          <span className={styles.filterLabel}>
            <Languages size={15} /> Langue
          </span>
          <div className={styles.segmented} role="group" aria-label="Langue des morceaux">
            {REWIND_LANGUAGES.map((item) => (
              <button
                key={item.value}
                type="button"
                aria-pressed={lang === item.value}
                onClick={() => chooseLanguage(item.value)}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>
        <div className={styles.filterRow}>
          <span className={styles.filterLabel}>
            <Tags size={15} /> Styles
          </span>
          <div className={styles.chips} role="group" aria-label="Styles de musique">
            <button type="button" aria-pressed={genres.length === 0} onClick={() => setGenres([])}>
              Tous
            </button>
            {genreOptions.map(({ value, fr }) => (
              <button
                key={value}
                type="button"
                aria-pressed={genres.includes(value)}
                onClick={() => toggleGenre(value)}
              >
                {fr}
              </button>
            ))}
          </div>
        </div>
        <p className={styles.filterNote}>
          {years.length > 0
            ? `${years.length} année${years.length > 1 ? "s" : ""} disponible${years.length > 1 ? "s" : ""}`
            : "Aucune année n’a assez de titres pour ces styles."}
          {languageInfo ? ` · Source : ${languageInfo.source}` : ""}
        </p>
      </section>

      {decades.length > 1 && (
        <nav className={styles.chips} aria-label="Choisir une décennie">
          {decades.map((item) => (
            <button
              key={item}
              type="button"
              aria-pressed={decade === item}
              onClick={() =>
                setRequestedYear(
                  nearestYear(
                    years.filter((option) => Math.floor(option / 10) * 10 === item),
                    item + ((year ?? item) % 10),
                  ),
                )
              }
            >
              {String(item).slice(2)}s
            </button>
          ))}
        </nav>
      )}
      {year !== null ? (
        <RoundBallot
          key={`${lang}:${genres.join("+")}:${year}`}
          round={{ mode: "one-hit", year, lang, genres }}
        />
      ) : (
        <p className={styles.emptyFilters}>
          Essaie un autre style, ou plusieurs à la fois, pour trouver assez de tubes.
        </p>
      )}
    </div>
  );
}

export function MoodtrackGame({
  initialSetIndex = 0,
  initialPromptIndex = 0,
}: {
  initialSetIndex?: number;
  initialPromptIndex?: number;
}) {
  const [setIndex, setSetIndex] = useState(initialSetIndex);
  const [promptIndex, setPromptIndex] = useState(initialPromptIndex);
  const set = SITUATION_SETS[setIndex];
  const prompt = set.prompts[promptIndex];
  const [round, setRound] = useState<CommunityRound>({
    mode: "situations",
    situation: prompt.id,
  });
  function choosePrompt(nextSet: number, nextPrompt: number) {
    setSetIndex(nextSet);
    setPromptIndex(nextPrompt);
    setRound({ mode: "situations", situation: SITUATION_SETS[nextSet].prompts[nextPrompt].id });
  }
  function nextPrompt() {
    const lastPrompt = promptIndex + 1 === set.prompts.length;
    choosePrompt(
      lastPrompt ? (setIndex + 1) % SITUATION_SETS.length : setIndex,
      lastPrompt ? 0 : promptIndex + 1,
    );
  }

  return (
    <div className={`page-shell ${styles.shell} ${styles.moodtrack}`}>
      <Link href="/create" className={styles.back}>
        <ArrowLeft size={16} /> Tous les modes
      </Link>
      <nav className={styles.chips} aria-label="Choisir un thème">
        {SITUATION_SETS.map((item, index) => (
          <button
            key={item.id}
            type="button"
            aria-pressed={setIndex === index}
            onClick={() => choosePrompt(index, 0)}
          >
            {item.name}
          </button>
        ))}
      </nav>
      <header className={styles.hero}>
        <div className={styles.heroText}>
          <p className={styles.kicker}>
            <Clapperboard size={18} /> Moodtrack · Scène {promptIndex + 1}/{set.prompts.length}
          </p>
          <h1>{prompt.text}</h1>
          <p>Quel morceau passe en fond sur cette scène ?</p>
        </div>
        <div className={styles.sceneActions}>
          <label htmlFor="moodtrack-prompt" className="sr-only">
            Situation
          </label>
          <select
            id="moodtrack-prompt"
            className="input"
            value={promptIndex}
            onChange={(event) => choosePrompt(setIndex, Number(event.target.value))}
          >
            {set.prompts.map((item, index) => (
              <option key={item.id} value={index}>
                {index + 1}. {item.text}
              </option>
            ))}
          </select>
          <button type="button" className="btn-primary" onClick={nextPrompt}>
            Scène suivante <ArrowRight size={16} />
          </button>
        </div>
        <div className={styles.sceneDots} aria-hidden>
          {set.prompts.map((item, index) => (
            <span key={item.id} data-active={index === promptIndex} />
          ))}
        </div>
      </header>
      <RoundBallot key={prompt.id} round={round} />
    </div>
  );
}
