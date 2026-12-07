import { EVENT_ID_PATTERN } from '@/lib/event-columns';
import { signedInForEvent, type EventRouteContext as Context } from '@/lib/event-route';
import { addReview, listReviews, validateReview } from '@/lib/event-reviews';
import { isApprovedEvent } from '@/lib/saved-events';
import { serverError } from '@/lib/session';
import { getSupabase } from '@/lib/supabase';

export const dynamic = 'force-dynamic';

export async function GET(_request: Request, { params }: Context) {
  const { id } = await params;
  if (!EVENT_ID_PATTERN.test(id)) {
    return Response.json({ error: 'Event id must be a positive whole number.' }, { status: 400 });
  }

  const supabase = getSupabase();
  if (!supabase) return Response.json({ error: 'Feedback is not available right now.' }, { status: 503 });

  try {
    if (!(await isApprovedEvent(supabase, id))) {
      return Response.json({ error: 'Event not found' }, { status: 404 });
    }
    return Response.json({ reviews: await listReviews(supabase, id) });
  } catch (error) {
    console.error(error);
    return serverError('Could not load feedback. Please try again.');
  }
}

export async function POST(request: Request, context: Context) {
  const session = await signedInForEvent(request, context);
  if (session instanceof Response) return session;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: 'Request body must be a JSON object.' }, { status: 400 });
  }

  const parsed = validateReview(body);
  if ('error' in parsed) return Response.json(parsed, { status: 400 });

  try {
    const result = await addReview(session.supabase, session.eventId, parsed.rating, parsed.comment);
    if ('status' in result) return Response.json({ error: result.error }, { status: result.status });
    return Response.json({ review: result.review }, { status: 201 });
  } catch (error) {
    console.error(error);
    return serverError('Could not save your feedback. Please try again.');
  }
}
