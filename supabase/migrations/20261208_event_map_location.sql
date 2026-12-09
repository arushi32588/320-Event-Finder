-- Optional map coordinates for an event. The address stays in location.
-- Both coordinates are stored together, or neither is. Out-of-range values
-- are rejected so Event Details can treat a missing pair as "no map".

ALTER TABLE public.events
  ADD COLUMN IF NOT EXISTS latitude DOUBLE PRECISION,
  ADD COLUMN IF NOT EXISTS longitude DOUBLE PRECISION;

ALTER TABLE public.events
  DROP CONSTRAINT IF EXISTS events_map_coordinates_check;

ALTER TABLE public.events
  ADD CONSTRAINT events_map_coordinates_check CHECK (
    (latitude IS NULL AND longitude IS NULL)
    OR (
      latitude BETWEEN -90 AND 90
      AND longitude BETWEEN -180 AND 180
    )
  );
