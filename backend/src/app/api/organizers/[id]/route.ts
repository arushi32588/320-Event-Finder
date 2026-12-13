import { getPublicOrganizer, ORGANIZER_ID_PATTERN } from '@/lib/public-organizer';
import { getSupabase } from '@/lib/supabase';

export const dynamic = 'force-dynamic';

// GET /api/organizers/:id -> { organizer, events } for a verified organization,
// where :id is its organizer profile id. Public: no login needed. 400 for a
// non-numeric id, 404 if there is no approved organizer with that id.
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!ORGANIZER_ID_PATTERN.test(id)) {
    return Response.json({ error: 'Organizer id must be a positive whole number.' }, { status: 400 });
  }

  const supabase = getSupabase();
  if (!supabase) {
    return Response.json({ error: 'Organization pages are not available yet: Supabase is not configured.' }, { status: 503 });
  }

  try {
    const page = await getPublicOrganizer(supabase, id);
    if (!page) return Response.json({ error: 'Organization not found' }, { status: 404 });
    return Response.json(page);
  } catch (error) {
    console.error(error);
    return Response.json({ error: 'Could not load this organization. Please try again.' }, { status: 500 });
  }
}
