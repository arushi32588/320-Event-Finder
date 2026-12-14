import type { SupabaseClient } from '@supabase/supabase-js';
import { forbidden, requireAdmin } from '@/lib/admin';
import { EVENT_ID_PATTERN } from '@/lib/event-columns';
import { requireUser, serverError } from '@/lib/session';

export type ReportStatus = 'pending' | 'resolved' | 'dismissed';
export type ReportDecision = 'resolved' | 'dismissed';

export const REPORT_CATEGORIES = ['spam', 'inappropriate', 'misinformation', 'other'] as const;
export const MAX_REPORT_DETAILS_LENGTH = 1000;
const STATUS_FILTERS = ['pending', 'resolved', 'dismissed', 'all'] as const;

const ERROR_STATUS: Record<string, number> = { EF400: 400, EF403: 403, EF404: 404, EF409: 409 };

export type EventReport = {
  id: string;
  category: string;
  details: string | null;
  status: ReportStatus;
  submittedAt: string;
  reviewedAt: string | null;
  event: { id: string; title: string; isPublished: boolean };
  reporter: { id: string; name: string | null; email: string | null };
};

type ReportRow = {
  id: number;
  category: string;
  details: string | null;
  status: ReportStatus;
  created_at: string;
  reviewed_at: string | null;
  event_id: number;
  event_title: string;
  event_is_published: boolean;
  reporter_id: string;
  reporter_name: string | null;
  reporter_email: string | null;
};

export const isValidReportId = (id: string) => /^[1-9]\d{0,17}$/.test(id);

export function parseReportStatus(params: URLSearchParams): { status: ReportStatus | null } | { error: string } {
  const value = (params.get('status') ?? 'pending').trim().toLowerCase();
  if (!(STATUS_FILTERS as readonly string[]).includes(value)) {
    return { error: `Unknown status: ${value}. Use ${STATUS_FILTERS.join(', ')}.` };
  }
  return { status: value === 'all' ? null : (value as ReportStatus) };
}

// Reads { eventId, category, details? } from the request body.
export async function readReportBody(
  request: Request,
): Promise<{ eventId: string; category: string; details: string | null } | { error: string }> {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return { error: 'Request body must be a JSON object.' };
  }
  if (!body || typeof body !== 'object' || Array.isArray(body)) return { error: 'Request body must be a JSON object.' };

  const { eventId, category, details } = body as { eventId?: unknown; category?: unknown; details?: unknown };
  const id = typeof eventId === 'number' ? String(eventId) : eventId;
  if (typeof id !== 'string' || !EVENT_ID_PATTERN.test(id)) return { error: 'Event id must be a positive whole number.' };
  if (typeof category !== 'string' || !(REPORT_CATEGORIES as readonly string[]).includes(category)) {
    return { error: `Category must be one of: ${REPORT_CATEGORIES.join(', ')}.` };
  }
  if (details !== undefined && details !== null && typeof details !== 'string') return { error: 'Details must be text.' };
  const trimmed = typeof details === 'string' ? details.trim() : '';
  if (trimmed.length > MAX_REPORT_DETAILS_LENGTH) {
    return { error: `Details must be ${MAX_REPORT_DETAILS_LENGTH} characters or fewer.` };
  }
  return { eventId: id, category, details: trimmed || null };
}

export function toEventReport(row: ReportRow): EventReport {
  return {
    id: String(row.id),
    category: row.category,
    details: row.details,
    status: row.status,
    submittedAt: row.created_at,
    reviewedAt: row.reviewed_at,
    event: { id: String(row.event_id), title: row.event_title, isPublished: row.event_is_published },
    reporter: { id: row.reporter_id, name: row.reporter_name, email: row.reporter_email },
  };
}

// Turns the database's custom error codes into an HTTP response; anything else is a real failure.
function expectedFailure(error: { code?: string; message: string }): Response | null {
  const status = error.code ? ERROR_STATUS[error.code] : undefined;
  return status ? Response.json({ error: error.message }, { status }) : null;
}

export async function handleSubmitReport(request: Request): Promise<Response> {
  const session = await requireUser(request);
  if (session instanceof Response) return session;

  const parsed = await readReportBody(request);
  if ('error' in parsed) return Response.json({ error: parsed.error }, { status: 400 });

  const { data, error } = await session.supabase
    .rpc('submit_event_report', { p_event_id: parsed.eventId, p_category: parsed.category, p_details: parsed.details })
    .single();
  if (error) {
    const response = expectedFailure(error);
    if (response) return response;
    console.error(error);
    return serverError('Could not submit your report. Please try again.');
  }
  const row = data as { id: number; event_id: number; category: string; status: ReportStatus; created_at: string };
  return Response.json(
    {
      report: {
        id: String(row.id),
        eventId: String(row.event_id),
        category: row.category,
        status: row.status,
        submittedAt: row.created_at,
      },
    },
    { status: 201 },
  );
}

export async function handleListReports(request: Request): Promise<Response> {
  const session = await requireAdmin(request);
  if (session instanceof Response) return session;

  const parsed = parseReportStatus(new URL(request.url).searchParams);
  if ('error' in parsed) return Response.json({ error: parsed.error }, { status: 400 });

  const { data, error } = await (session.supabase as SupabaseClient).rpc('list_event_reports', { p_status: parsed.status });
  if (error) {
    if (error.code === 'EF403') return forbidden();
    console.error(error);
    return serverError('Could not load reports. Please try again.');
  }
  return Response.json({ reports: (data as ReportRow[]).map(toEventReport) });
}

export async function handleReviewReport(request: Request, id: string, decision: ReportDecision): Promise<Response> {
  const session = await requireAdmin(request);
  if (session instanceof Response) return session;

  if (!isValidReportId(id)) return Response.json({ error: 'Report id must be a positive whole number.' }, { status: 400 });

  const { data, error } = await session.supabase
    .rpc('review_event_report', { p_report_id: id, p_decision: decision })
    .single();
  if (error) {
    const response = expectedFailure(error);
    if (response) return response;
    console.error(error);
    return serverError('Could not save this review. Please try again.');
  }
  const row = data as { id: number; status: ReportStatus; reviewed_at: string };
  return Response.json({ report: { id: String(row.id), status: row.status, reviewedAt: row.reviewed_at } });
}
