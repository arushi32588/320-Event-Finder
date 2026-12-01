-- Strengthen registration and payment link validation.

ALTER TABLE public.events
  ADD CONSTRAINT valid_registration_url CHECK (
    registration_url IS NULL OR (
      char_length(registration_url) <= 2048
      AND registration_url ~ '^https?://[^/[:space:]?#]+[^[:space:]]*$'
    )
  ) NOT VALID;

-- Only authenticated event submitters can update registration links.

CREATE OR REPLACE FUNCTION public.set_event_registration_url(
  p_event_id BIGINT,
  p_url TEXT
)
RETURNS VOID
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  submitter UUID;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Login required' USING ERRCODE = 'EF403';
  END IF;

  SELECT e.submitted_by_user_id INTO submitter
  FROM public.events e
  WHERE e.id = p_event_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Event not found' USING ERRCODE = 'EF404';
  END IF;

  IF submitter IS DISTINCT FROM auth.uid() THEN
    RAISE EXCEPTION 'Only the event submitter can change the registration link'
      USING ERRCODE = 'EF403';
  END IF;

  UPDATE public.events
  SET registration_url = NULLIF(btrim(p_url), '')
  WHERE id = p_event_id;
END;
$$;

REVOKE ALL ON FUNCTION public.set_event_registration_url(BIGINT, TEXT)
FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.set_event_registration_url(BIGINT, TEXT)
TO authenticated;