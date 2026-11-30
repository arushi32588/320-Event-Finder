import { readJsonObject } from '@/lib/auth';
import { signedInForEvent, type EventRouteContext as Context } from '@/lib/event-route';
import { parseRegistrationUrl, setRegistrationUrl } from '@/lib/registration-link';
import { serverError } from '@/lib/session';

export const dynamic = 'force-dynamic';

async function save(session: Exclude<Awaited<ReturnType<typeof signedInForEvent>>, Response>, url: string | null) {
  try {
    const result = await setRegistrationUrl(session.supabase, session.eventId, url);
    if ('status' in result) return Response.json({ error: result.error }, { status: result.status });
    return Response.json(result);
  } catch (error) {
    console.error(error);
    return serverError('Could not save the registration link. Please try again.');
  }
}

// PUT /api/me/events/:id/registration-link with { url } -> { registrationUrl }
// Only the person who submitted the event can change it. A blank url removes it.
export async function PUT(request: Request, context: Context) {
  const session = await signedInForEvent(request, context);
  if (session instanceof Response) return session;

  const body = await readJsonObject(request);
  if (!body) return Response.json({ error: 'Request body must be a JSON object.' }, { status: 400 });
  if (!('url' in body)) return Response.json({ error: 'Send { "url": "https://..." }.' }, { status: 400 });

  const parsed = parseRegistrationUrl(body.url);
  if ('error' in parsed) {
    return Response.json({ error: 'Please fix the highlighted fields.', fields: { registrationUrl: parsed.error } }, { status: 400 });
  }
  return save(session, parsed.url);
}

// DELETE /api/me/events/:id/registration-link -> { registrationUrl: null }
export async function DELETE(request: Request, context: Context) {
  const session = await signedInForEvent(request, context);
  if (session instanceof Response) return session;
  return save(session, null);
}
