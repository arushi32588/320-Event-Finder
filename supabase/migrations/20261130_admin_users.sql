CREATE OR REPLACE FUNCTION public.list_admin_users(p_role public.user_role DEFAULT NULL)
RETURNS TABLE (
  id UUID,
  name TEXT,
  email TEXT,
  role public.user_role,
  organizer_status TEXT,
  joined_at TIMESTAMPTZ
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
    SELECT
      u.id,
      u.name::TEXT,
      COALESCE(u.email, a.email)::TEXT,
      COALESCE(u.role, 'attendee'::public.user_role),
      COALESCE(p.verification_status::TEXT, 'none'),
      a.created_at
    FROM public.users u
    LEFT JOIN auth.users a ON a.id = u.id
    LEFT JOIN public.organizer_profiles p ON p.user_id = u.id
    WHERE p_role IS NULL OR COALESCE(u.role, 'attendee'::public.user_role) = p_role
    ORDER BY a.created_at DESC NULLS LAST, u.id;
END;
$$;

REVOKE ALL ON FUNCTION public.list_admin_users(public.user_role) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.list_admin_users(public.user_role) TO authenticated;
