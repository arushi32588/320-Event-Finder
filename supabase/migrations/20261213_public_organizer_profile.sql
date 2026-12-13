-- Public organization pages (GET /api/organizers/:id).
-- Anyone can already read approved organizer_profiles rows, but the
-- organization's details live on its verification request, which only the
-- owner and admins can read. This exposes just the public fields of an
-- approved organizer's latest approved request: never the proof document,
-- rejection reasons or anything about pending or rejected applications.

CREATE OR REPLACE FUNCTION public.get_public_organizer(p_profile_id BIGINT)
RETURNS TABLE (
  id BIGINT,
  organization_name TEXT,
  description TEXT,
  address TEXT,
  website TEXT,
  contact_email TEXT,
  verified_at TIMESTAMPTZ
)
LANGUAGE sql
STABLE
SECURITY DEFINER SET search_path = ''
AS $$
  SELECT
    p.id,
    COALESCE(p.organization_name, r.organization_name)::TEXT,
    COALESCE(r.organization_description, r.description),
    COALESCE(r.organization_address, r.address)::TEXT,
    COALESCE(r.website_or_social_media, r.website)::TEXT,
    r.contact_email::TEXT,
    COALESCE(r.reviewed_at, p.created_at)
  FROM public.organizer_profiles p
  LEFT JOIN LATERAL (
    SELECT *
    FROM public.organizer_verification_requests vr
    WHERE vr.organizer_profile_id = p.id AND vr.status = 'approved'
    ORDER BY vr.created_at DESC, vr.id DESC
    LIMIT 1
  ) r ON true
  WHERE p.id = p_profile_id AND p.verification_status = 'approved';
$$;

REVOKE EXECUTE ON FUNCTION public.get_public_organizer(BIGINT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_public_organizer(BIGINT) TO anon, authenticated;
