-- Run after 20261104_connect_app_flows.sql. Lets organizers attach a
-- registration or payment link (Eventbrite, a Google Form, a payment page) to
-- an event. Event Finder only stores and shows the link; it never takes payments.

-- external_source_* are in schema.sql but missing from databases set up before
-- they were added, hence IF NOT EXISTS. The API reads external_source_url as the
-- registration link for imported events.
ALTER TABLE public.events
  ADD COLUMN IF NOT EXISTS registration_url VARCHAR(2048)
    CONSTRAINT events_registration_url_web CHECK (registration_url ~ '^https?://'),
  ADD COLUMN IF NOT EXISTS external_source_name VARCHAR(255),
  ADD COLUMN IF NOT EXISTS external_source_url TEXT;

-- Submitters can't update their events directly (only admins can), so changing
-- the link afterwards goes through this function, which checks ownership itself.
-- Errors use the custom codes the API maps to 404 and 403.
CREATE OR REPLACE FUNCTION public.set_event_registration_url(p_event_id BIGINT, p_url TEXT)
RETURNS VOID
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  submitter UUID;
BEGIN
  SELECT e.submitted_by_user_id INTO submitter FROM public.events e WHERE e.id = p_event_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Event not found' USING ERRCODE = 'EF404';
  END IF;
  IF submitter IS DISTINCT FROM (SELECT auth.uid()) THEN
    RAISE EXCEPTION 'Only the person who submitted this event can change its registration link' USING ERRCODE = 'EF403';
  END IF;
  UPDATE public.events SET registration_url = NULLIF(btrim(p_url), '') WHERE id = p_event_id;
END;
$$;

REVOKE ALL ON FUNCTION public.set_event_registration_url(BIGINT, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.set_event_registration_url(BIGINT, TEXT) TO authenticated;
