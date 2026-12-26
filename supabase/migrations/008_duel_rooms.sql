-- ============================================================================
-- Migration 008: غرف المبارزة الثنائية 1 ضد 1 (Supabase Realtime)
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.duel_rooms (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  room_code text NOT NULL UNIQUE CHECK (char_length(trim(room_code)) BETWEEN 4 AND 16),
  subject text NOT NULL DEFAULT 'islamic' CHECK (subject IN ('islamic', 'history_geo')),
  mode text NOT NULL DEFAULT 'private' CHECK (mode IN ('private', 'random')),
  status text NOT NULL DEFAULT 'waiting' CHECK (status IN ('waiting', 'active', 'finished', 'cancelled')),
  question_ids jsonb NOT NULL DEFAULT '[]'::jsonb,
  host_id text NOT NULL,
  host_name text NOT NULL CHECK (char_length(trim(host_name)) > 0),
  host_score integer NOT NULL DEFAULT 0 CHECK (host_score >= 0),
  host_progress integer NOT NULL DEFAULT 0 CHECK (host_progress >= 0),
  host_time_ms integer NOT NULL DEFAULT 0 CHECK (host_time_ms >= 0),
  host_finished boolean NOT NULL DEFAULT false,
  guest_id text,
  guest_name text,
  guest_score integer NOT NULL DEFAULT 0 CHECK (guest_score >= 0),
  guest_progress integer NOT NULL DEFAULT 0 CHECK (guest_progress >= 0),
  guest_time_ms integer NOT NULL DEFAULT 0 CHECK (guest_time_ms >= 0),
  guest_finished boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  started_at timestamptz,
  finished_at timestamptz
);

CREATE INDEX IF NOT EXISTS idx_duel_rooms_matchmaking
  ON public.duel_rooms (status, mode, subject, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_duel_rooms_room_code
  ON public.duel_rooms (room_code);

-- تفعيل Supabase Realtime لجدول غرف المبارزة بشكل آمن
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime'
      AND schemaname = 'public'
      AND tablename = 'duel_rooms'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.duel_rooms;
  END IF;
END $$;

-- سياسات الأمان (RLS) للسماح بإنشاء الغرف والانضمام ومزامنة التقدم الفوري فقط
ALTER TABLE public.duel_rooms ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "duel_rooms_public_select" ON public.duel_rooms;
CREATE POLICY "duel_rooms_public_select" ON public.duel_rooms
  FOR SELECT TO anon, authenticated
  USING (status IN ('waiting', 'active', 'finished'));

DROP POLICY IF EXISTS "duel_rooms_public_insert" ON public.duel_rooms;
CREATE POLICY "duel_rooms_public_insert" ON public.duel_rooms
  FOR INSERT TO anon, authenticated
  WITH CHECK (
    char_length(trim(room_code)) BETWEEN 4 AND 16
    AND char_length(trim(host_name)) > 0
    AND subject IN ('islamic', 'history_geo')
    AND mode IN ('private', 'random')
  );

DROP POLICY IF EXISTS "duel_rooms_public_update" ON public.duel_rooms;
CREATE POLICY "duel_rooms_public_update" ON public.duel_rooms
  FOR UPDATE TO anon, authenticated
  USING (status IN ('waiting', 'active'))
  WITH CHECK (status IN ('waiting', 'active', 'finished', 'cancelled'));

DROP POLICY IF EXISTS "duel_rooms_admin_delete" ON public.duel_rooms;
CREATE POLICY "duel_rooms_admin_delete" ON public.duel_rooms
  FOR DELETE USING (public.is_platform_admin());
