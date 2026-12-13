ALTER TABLE public.blindtests ADD COLUMN IF NOT EXISTS settings JSONB;
ALTER TABLE public.blindtest_rooms ADD COLUMN IF NOT EXISTS revealed_at TIMESTAMPTZ;

CREATE TABLE IF NOT EXISTS public.community_music_votes (
  round_key TEXT NOT NULL,
  player_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  track_key TEXT NOT NULL,
  title TEXT NOT NULL,
  artist TEXT NOT NULL,
  cover_url TEXT,
  PRIMARY KEY (round_key, player_id)
);

CREATE INDEX IF NOT EXISTS community_music_votes_round_key_track_key_idx
  ON public.community_music_votes (round_key, track_key);

CREATE INDEX IF NOT EXISTS community_music_votes_player_id_idx
  ON public.community_music_votes (player_id);

ALTER TABLE public.community_music_votes ENABLE ROW LEVEL SECURITY;
