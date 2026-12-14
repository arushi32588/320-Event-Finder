import { EVENT_COLUMNS, type EventRow } from '@/lib/event-columns';
import { requireAdmin } from '@/lib/admin';
import { toEvent } from '@/lib/events';
import { importUmassEvents, UmassImportError } from '@/lib/umass-import';
import { serverError } from '@/lib/session';

export const dynamic = 'force-dynamic';

type ImportedEventRow = EventRow & {
  source: string;
  external_source_name: string | null;
  external_source_url: string | null;
  approval_status: 'pending' | 'approved' | 'rejected';
  is_published: boolean;
};

// GET lists imported events; POST fetches UMass Amherst's public events API.
export async function GET(_request: Request) {
  const session = await requireAdmin(_request);
  if (session instanceof Response) return session;

  try {
    const { data, error } = await session.supabase
      .from('events')
      .select(`${EVENT_COLUMNS}, source, external_source_name, approval_status, is_published`)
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
        isPublished: row.is_published,
      })),
    });
  } catch (error) {
    console.error(error);
    return serverError('Could not load imported events. Please try again.');
  }
}

// POST /api/admin/events/import -> 200 { created, duplicates, invalid, sourceName, scanned }
export async function POST(request: Request) {
  const session = await requireAdmin(request);
  if (session instanceof Response) return session;

  try {
    return Response.json(await importUmassEvents(session.supabase));
  } catch (error) {
    if (error instanceof UmassImportError) {
      return Response.json({ error: error.message }, { status: error.status });
    }
    console.error(error);
    return serverError('Could not import these events. Please try again.');
  }
}
