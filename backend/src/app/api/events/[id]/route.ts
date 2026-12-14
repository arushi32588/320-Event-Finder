import { getEvent, getSampleEvent } from '@/lib/events';
import { EVENT_ID_PATTERN } from '@/lib/event-columns';
import { unpublishEvent } from '@/lib/event-submissions';
import { getSupabase } from '@/lib/supabase';
import { requireUser, serverError } from '@/lib/session';

export const dynamic = 'force-dynamic';

// GET /api/events/:id -> { event }, 400 for a non-numeric id, 404 if there is
// no approved event with that id.
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[1-9]\d{0,17}$/.test(id)) {
    return Response.json({ error: 'Event id must be a positive whole number.' }, { status: 400 });
  }

  const supabase = getSupabase();
  try {
    const event = supabase ? await getEvent(supabase, id) : getSampleEvent(id);
    if (!event) return Response.json({ error: 'Event not found' }, { status: 404 });
    return Response.json({ event });
  } catch (error) {
    console.error(error);
    return Response.json({ error: 'Could not load this event. Please try again.' }, { status: 500 });
  }
}

// DELETE /api/events/:id unpublishes an approved event for its organizer or an admin.
export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!EVENT_ID_PATTERN.test(id)) {
    return Response.json({ error: 'Event id must be a positive whole number.' }, { status: 400 });
  }
  const session = await requireUser(request);
  if (session instanceof Response) return session;

  try {
    const result = await unpublishEvent(session.supabase, id);
    if ('status' in result) return Response.json({ error: result.error }, { status: result.status });
    return Response.json({ unpublished: true });
  } catch (error) {
    console.error(error);
    return serverError('Could not unpublish this event. Please try again.');
  }
}
