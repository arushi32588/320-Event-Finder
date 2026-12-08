import { EVENT_ID_PATTERN } from '@/lib/event-columns';
import { getEvent, getSampleEvent } from '@/lib/events';
import { registrationQrSvg } from '@/lib/registration-link';
import { getSupabase } from '@/lib/supabase';

export const dynamic = 'force-dynamic';

// GET /api/events/:id/registration-qr -> an SVG QR code for the event's
// registration link. 404 if the event isn't published or has no link.
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!EVENT_ID_PATTERN.test(id)) {
    return Response.json({ error: 'Event id must be a positive whole number.' }, { status: 400 });
  }

  const supabase = getSupabase();
  try {
    const event = supabase ? await getEvent(supabase, id) : getSampleEvent(id);
    if (!event) return Response.json({ error: 'Event not found' }, { status: 404 });
    if (!event.registrationUrl) return Response.json({ error: 'This event has no registration link.' }, { status: 404 });

    return new Response(await registrationQrSvg(event.registrationUrl), {
      headers: {
        'content-type': 'image/svg+xml; charset=utf-8',
        'cache-control': 'no-cache',
        // The SVG is only shapes; this keeps it inert even if opened directly.
        'content-security-policy': "default-src 'none'; style-src 'unsafe-inline'",
        'x-content-type-options': 'nosniff',
      },
    });
  } catch (error) {
    console.error(error);
    return Response.json({ error: 'Could not make a QR code for this event. Please try again.' }, { status: 500 });
  }
}
