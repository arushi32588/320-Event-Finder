import { EVENT_COLUMNS, type EventRow } from '@/lib/event-columns';
import { requireAdmin } from '@/lib/admin';
import { readJsonObject } from '@/lib/auth';
import { toEvent } from '@/lib/events';
import { MAX_IMPORT_BATCH, importEvents } from '@/lib/event-import';
import { serverError } from '@/lib/session';

export const dynamic = 'force-dynamic';

type ImportedEventRow = EventRow & {
  source: string;
  external_source_name: string | null;
  external_source_url: string | null;
  approval_status: 'pending' | 'approved' | 'rejected';
};

// GET lists imported events; POST imports a batch of normalized event data.
export async function GET(_request: Request) {
  const session = await requireAdmin(_request);
  if (session instanceof Response) return session;

  try {
    const { data, error } = await session.supabase
      .from('events')
      .select(`${EVENT_COLUMNS}, source, external_source_name, approval_status`)
      .eq('source', 'scraped')
      .order('start_time', { ascending: true })
      .order('id', { ascending: true });

    if (error) throw new Error(`Failed to load imported events: ${error.message}`);
    const rows = (data as unknown as ImportedEventRow[] | null) ?? [];
    return Response.json({
      events: rows.map((row) => ({
        ...toEvent(row),
        sourceName: row.external_source_name,
        sourceUrl: row.external_source_url,
        status: row.approval_status,
      })),
    });
  } catch (error) {
    console.error(error);
    return serverError('Could not load imported events. Please try again.');
  }
}

// POST /api/admin/events/import with { events: [...] } -> 200 { created, duplicates, invalid }
export async function POST(request: Request) {
  const session = await requireAdmin(request);
  if (session instanceof Response) return session;

  const body = await readJsonObject(request);
  const events = body?.events;
  if (!Array.isArray(events) || events.length === 0) {
    return Response.json({ error: 'Send { "events": [...] } with at least one event.' }, { status: 400 });
  }
  if (events.length > MAX_IMPORT_BATCH) {
    return Response.json({ error: `Import at most ${MAX_IMPORT_BATCH} events at a time.` }, { status: 400 });
  }

  try {
    return Response.json(await importEvents(session.supabase, events, new Date()));
  } catch (error) {
    console.error(error);
    return serverError('Could not import these events. Please try again.');
  }
}
