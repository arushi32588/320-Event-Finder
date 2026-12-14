ALTER TABLE public.events
  ADD COLUMN IF NOT EXISTS is_published BOOLEAN NOT NULL DEFAULT TRUE;

DROP POLICY IF EXISTS events_read_approved ON public.events;
CREATE POLICY events_read_approved ON public.events
  FOR SELECT TO anon, authenticated
  USING (approval_status = 'approved' AND is_published);

CREATE OR REPLACE FUNCTION public.unpublish_event(p_event_id BIGINT)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
  v_submitter UUID;
  v_source TEXT;
  v_approval_status TEXT;
  v_is_published BOOLEAN;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Please log in to continue.' USING ERRCODE = 'EF403';
  END IF;

  SELECT e.submitted_by_user_id, e.source, e.approval_status::TEXT, e.is_published
    INTO v_submitter, v_source, v_approval_status, v_is_published
  FROM public.events e
  WHERE e.id = p_event_id
  FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Event not found' USING ERRCODE = 'EF404';
  END IF;

  IF NOT public.is_admin() THEN
    IF v_submitter IS DISTINCT FROM auth.uid()
      OR v_source <> 'user_submission'
      OR NOT EXISTS (
        SELECT 1 FROM public.users u
        WHERE u.id = auth.uid() AND u.role = 'organizer'
      )
    THEN
      RAISE EXCEPTION 'You can only unpublish your own events.' USING ERRCODE = 'EF403';
    END IF;
  END IF;

  IF v_approval_status <> 'approved' THEN
    RAISE EXCEPTION 'Only approved events can be unpublished.' USING ERRCODE = 'EF409';
  END IF;

  IF v_is_published THEN
    UPDATE public.events SET is_published = FALSE WHERE id = p_event_id;
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION public.unpublish_event(BIGINT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.unpublish_event(BIGINT) TO authenticated;

-- Keep reports visible to admins after an event is unpublished.
DROP FUNCTION IF EXISTS public.list_event_reports(public.report_status);
CREATE FUNCTION public.list_event_reports(p_status public.report_status DEFAULT NULL)
RETURNS TABLE (
  id BIGINT,
  category TEXT,
  details TEXT,
  status public.report_status,
  created_at TIMESTAMPTZ,
  reviewed_at TIMESTAMPTZ,
  event_id BIGINT,
  event_title TEXT,
  reporter_id UUID,
  reporter_name TEXT,
  reporter_email TEXT,
  event_is_published BOOLEAN
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER SET search_path = ''
AS $$
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Admins only' USING ERRCODE = 'EF403';
  END IF;

  RETURN QUERY
    SELECT r.id, r.category, r.details, r.status, r.created_at, r.reviewed_at,
           e.id, e.title::TEXT, u.id, u.name::TEXT, u.email::TEXT, e.is_published
    FROM public.event_reports r
    JOIN public.events e ON e.id = r.event_id
    JOIN public.users u ON u.id = r.reporter_user_id
    WHERE p_status IS NULL OR r.status = p_status
    ORDER BY r.created_at, r.id;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.list_event_reports(public.report_status) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.list_event_reports(public.report_status) TO authenticated;

CREATE OR REPLACE FUNCTION public.submit_event_report(p_event_id BIGINT, p_category TEXT, p_details TEXT DEFAULT NULL)
RETURNS TABLE (id BIGINT, event_id BIGINT, category TEXT, status public.report_status, created_at TIMESTAMPTZ)
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
  v_owner UUID;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Log in to report' USING ERRCODE = 'EF403';
  END IF;

  SELECT e.submitted_by_user_id INTO v_owner
  FROM public.events e
  WHERE e.id = p_event_id AND e.approval_status = 'approved' AND e.is_published;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Event not found' USING ERRCODE = 'EF404';
  END IF;
  IF v_owner = auth.uid() THEN
    RAISE EXCEPTION 'You cannot report your own event' USING ERRCODE = 'EF400';
  END IF;
  IF EXISTS (
    SELECT 1 FROM public.event_reports r
    WHERE r.event_id = p_event_id AND r.reporter_user_id = auth.uid() AND r.status = 'pending'
  ) THEN
    RAISE EXCEPTION 'You already have a pending report for this event' USING ERRCODE = 'EF409';
  END IF;

  RETURN QUERY
    INSERT INTO public.event_reports AS r (event_id, reporter_user_id, category, details)
    VALUES (p_event_id, auth.uid(), p_category, p_details)
    RETURNING r.id, r.event_id, r.category, r.status, r.created_at;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.submit_event_report(BIGINT, TEXT, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.submit_event_report(BIGINT, TEXT, TEXT) TO authenticated;

DROP POLICY IF EXISTS event_reviews_read_approved ON public.event_reviews;
CREATE POLICY event_reviews_read_approved ON public.event_reviews
  FOR SELECT TO anon, authenticated
  USING (EXISTS (
    SELECT 1 FROM public.events e
    WHERE e.id = event_reviews.event_id
      AND e.approval_status = 'approved'
      AND e.is_published
  ));

CREATE OR REPLACE FUNCTION public.list_event_reviews(p_event_id BIGINT)
RETURNS TABLE (
  id BIGINT,
  author_name TEXT,
  rating SMALLINT,
  comment TEXT,
  created_at TIMESTAMPTZ
)
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT
    r.id,
    COALESCE(NULLIF(btrim(u.name), ''), 'Event Finder user')::TEXT,
    r.rating,
    r.comment,
    r.created_at
  FROM public.event_reviews r
  JOIN public.events e ON e.id = r.event_id
  LEFT JOIN public.users u ON u.id = r.user_id
  WHERE r.event_id = p_event_id
    AND e.approval_status = 'approved'
    AND e.is_published
  ORDER BY r.created_at DESC, r.id DESC;
$$;

CREATE OR REPLACE FUNCTION public.add_event_review(p_event_id BIGINT, p_rating INTEGER, p_comment TEXT)
RETURNS TABLE (
  id BIGINT,
  author_name TEXT,
  rating SMALLINT,
  comment TEXT,
  created_at TIMESTAMPTZ
)
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = ''
AS $$
#variable_conflict use_column
DECLARE
  reviewer UUID := (SELECT auth.uid());
  cleaned TEXT := NULLIF(btrim(COALESCE(p_comment, '')), '');
BEGIN
  IF reviewer IS NULL THEN
    RAISE EXCEPTION 'Please log in to continue.' USING ERRCODE = 'EF401';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.events e
    WHERE e.id = p_event_id AND e.approval_status = 'approved' AND e.is_published
  ) THEN
    RAISE EXCEPTION 'Event not found' USING ERRCODE = 'EF404';
  END IF;
  IF p_rating IS NULL OR p_rating NOT BETWEEN 1 AND 5 THEN
    RAISE EXCEPTION 'Rating must be a whole number from 1 to 5.' USING ERRCODE = 'EF400';
  END IF;
  IF char_length(cleaned) > 500 THEN
    RAISE EXCEPTION 'Comment must be 500 characters or fewer.' USING ERRCODE = 'EF400';
  END IF;
  IF EXISTS (SELECT 1 FROM public.event_reviews r WHERE r.event_id = p_event_id AND r.user_id = reviewer) THEN
    RAISE EXCEPTION 'You already left feedback for this event.' USING ERRCODE = 'EF409';
  END IF;

  RETURN QUERY
  WITH inserted AS (
    INSERT INTO public.event_reviews (event_id, user_id, rating, comment)
    VALUES (p_event_id, reviewer, p_rating, cleaned)
    RETURNING event_reviews.id, event_reviews.user_id, event_reviews.rating, event_reviews.comment, event_reviews.created_at
  )
  SELECT
    i.id,
    COALESCE(NULLIF(btrim(u.name), ''), 'Event Finder user')::TEXT,
    i.rating,
    i.comment,
    i.created_at
  FROM inserted i
  LEFT JOIN public.users u ON u.id = i.user_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.is_event_chat_member(p_event_id BIGINT)
RETURNS BOOLEAN
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.events e
    LEFT JOIN public.organizer_profiles p ON p.id = e.organizer_profile_id
    WHERE e.id = p_event_id
      AND e.approval_status = 'approved'
      AND e.is_published
      AND (
        p.user_id = (SELECT auth.uid())
        OR EXISTS (
          SELECT 1 FROM public.rsvps r
          WHERE r.event_id = e.id AND r.user_id = (SELECT auth.uid()) AND r.status = 'going'
        )
      )
  );
$$;

CREATE OR REPLACE FUNCTION public.can_use_event_chat(p_event_id BIGINT)
RETURNS BOOLEAN
LANGUAGE plpgsql
STABLE
SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
  v_approved BOOLEAN;
  v_organizer UUID;
BEGIN
  IF auth.uid() IS NULL THEN
    RETURN FALSE;
  END IF;

  SELECT e.approval_status = 'approved' AND e.is_published, op.user_id
    INTO v_approved, v_organizer
  FROM public.events e
  LEFT JOIN public.organizer_profiles op ON op.id = e.organizer_profile_id
  WHERE e.id = p_event_id;

  IF NOT FOUND OR NOT v_approved THEN
    RETURN FALSE;
  END IF;

  IF v_organizer IS NOT DISTINCT FROM auth.uid() THEN
    RETURN TRUE;
  END IF;

  RETURN EXISTS (
    SELECT 1 FROM public.rsvps r
    WHERE r.event_id = p_event_id
      AND r.user_id = auth.uid()
      AND r.status = 'going'
  );
END;
$$;