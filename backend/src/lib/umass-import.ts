import type { SupabaseClient } from '@supabase/supabase-js';
import { importEvents, MAX_IMPORT_BATCH, type ImportResult } from '@/lib/event-import';

const API_URL = 'https://events.umass.edu/api/2/events.json';
const PAGE_SIZE = 100;
const MAX_API_PAGES = 25;
const MAX_PAGE_BYTES = 5 * 1024 * 1024;
const FETCH_TIMEOUT_MS = 25_000;
const SOURCE_NAME = 'UMass Amherst';

type LocalistPage = { events: unknown[]; totalPages: number };
type LocalistImportResult = ImportResult & {
  sourceName: string;
  scanned: number;
};

export class UmassImportError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = 'UmassImportError';
  }
}

function record(value: unknown): Record<string, unknown> | null {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
    ? value as Record<string, unknown>
    : null;
}

function text(value: unknown): string | null {
  if (typeof value === 'string') return value.trim() || null;
  if (typeof value === 'number' && Number.isFinite(value)) return String(value);
  return null;
}

function safeWebUrl(value: unknown): string | null {
  const raw = text(value);
  if (!raw) return null;
  try {
    const url = new URL(raw);
    if ((url.protocol === 'https:' || url.protocol === 'http:') && !url.username && !url.password) {
      return url.toString();
    }
  } catch {
    return null;
  }
  return null;
}

function eventUrl(event: Record<string, unknown>, instance: Record<string, unknown>): string | null {
  const slug = text(event.urlname);
  const id = text(event.id);
  const baseUrl = safeWebUrl(event.localist_url)
    ?? safeWebUrl(event.url)
    ?? (slug ? `https://events.umass.edu/event/${encodeURIComponent(slug)}` : null)
    ?? (id ? `https://events.umass.edu/event/${encodeURIComponent(id)}` : null);
  if (!baseUrl) return null;

  const url = new URL(baseUrl);
  const instanceId = text(instance.id) ?? text(instance.start) ?? id;
  if (instanceId) url.searchParams.set('instance_id', instanceId);
  return url.toString();
}

function eventPrice(event: Record<string, unknown>): string | null {
  if (event.free === true) return 'Free';
  const ticketCost = text(event.ticket_cost);
  if (!ticketCost) return null;
  if (/\bfree\b|\bno cost\b/i.test(ticketCost)) return 'Free';
  const amount = ticketCost.match(/\$?\s*\d{1,5}(?:\.\d{1,2})?/);
  return amount?.[0].replace(/\s/g, '') ?? null;
}

function isUpcoming(value: unknown, now: Date): boolean {
  if (typeof value !== 'string') return false;
  const start = new Date(value);
  return Number.isFinite(start.getTime()) && start > now;
}

export function normalizeUmassEvents(events: unknown[], now: Date): unknown[] {
  const items: unknown[] = [];

  for (const entry of events) {
    const event = record(record(entry)?.event);
    if (!event) {
      items.push(null);
      continue;
    }
    if (
      event.status !== 'live' ||
      event.private === true ||
      event.rejected === true ||
      event.show_in_listings === false
    ) {
      continue;
    }

    const instances = Array.isArray(event.event_instances) ? event.event_instances : [];
    if (instances.length === 0) {
      items.push({
        title: text(event.title),
        sourceUrl: eventUrl(event, {}),
        sourceName: SOURCE_NAME,
      });
      continue;
    }

    for (const wrappedInstance of instances) {
      const instance = record(record(wrappedInstance)?.event_instance);
      if (!instance) {
        items.push(null);
        continue;
      }

      const startsAt = text(instance.start);
      if (isUpcoming(startsAt, now) === false && startsAt && Number.isFinite(new Date(startsAt).getTime())) {
        continue;
      }
      if (startsAt && !Number.isFinite(new Date(startsAt).getTime())) {
        items.push({
          title: text(event.title),
          startsAt,
          sourceUrl: eventUrl(event, instance),
          sourceName: SOURCE_NAME,
        });
        continue;
      }

      const ticketUrl = safeWebUrl(event.ticket_url);
      items.push({
        title: text(event.title),
        description: text(event.description_text),
        location: text(event.location_name) ?? text(event.location) ?? text(event.address),
        startsAt,
        endsAt: text(instance.end),
        price: eventPrice(event),
        organizerName: SOURCE_NAME,
        imageUrl: safeWebUrl(event.photo_url),
        registrationUrl: ticketUrl,
        sourceUrl: eventUrl(event, instance),
        sourceName: SOURCE_NAME,
      });
    }
  }

  return items;
}

async function readJsonBody(response: Response): Promise<unknown> {
  const contentLength = Number(response.headers.get('content-length'));
  if (Number.isFinite(contentLength) && contentLength > MAX_PAGE_BYTES) {
    throw new UmassImportError('The UMass events response is larger than 5 MB.', 502);
  }
  if (!response.body) throw new UmassImportError('The UMass events response was empty.', 502);

  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let totalBytes = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    totalBytes += value.byteLength;
    if (totalBytes > MAX_PAGE_BYTES) {
      await reader.cancel();
      throw new UmassImportError('The UMass events response is larger than 5 MB.', 502);
    }
    chunks.push(value);
  }

  try {
    const body = new TextDecoder('utf-8', { fatal: true }).decode(Buffer.concat(chunks));
    return JSON.parse(body);
  } catch {
    throw new UmassImportError('The UMass events API returned invalid JSON.', 502);
  } finally {
    reader.releaseLock();
  }
}

function parsePage(payload: unknown): LocalistPage {
  const data = record(payload);
  const page = record(data?.page);
  if (!Array.isArray(data?.events) || !page) {
    throw new UmassImportError('The UMass events API response had an unexpected format.', 502);
  }

  const totalPages = Number(page.total);
  if (!Number.isInteger(totalPages) || totalPages < 0 || totalPages > MAX_API_PAGES) {
    throw new UmassImportError(`The UMass events API returned an unsupported page count.`, 502);
  }
  return { events: data.events, totalPages };
}

async function fetchPage(page: number, fetchFeed: typeof fetch): Promise<LocalistPage> {
  const url = new URL(API_URL);
  url.searchParams.set('days', '365');
  url.searchParams.set('pp', String(PAGE_SIZE));
  url.searchParams.set('page', String(page));

  let response: Response;
  try {
    response = await fetchFeed(url, {
      headers: { Accept: 'application/json' },
      redirect: 'error',
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    });
  } catch (error) {
    if (error instanceof Error && error.name === 'TimeoutError') {
      throw new UmassImportError('The UMass events API timed out.', 504);
    }
    throw new UmassImportError('Could not reach the UMass events API.', 502);
  }

  if (!response.ok) {
    throw new UmassImportError(`The UMass events API returned HTTP ${response.status}.`, 502);
  }
  return parsePage(await readJsonBody(response));
}

export async function importUmassEvents(
  supabase: SupabaseClient,
  now = new Date(),
  fetchFeed: typeof fetch = fetch,
): Promise<LocalistImportResult> {
  const firstPage = await fetchPage(1, fetchFeed);
  const pages = [firstPage];
  for (let page = 2; page <= firstPage.totalPages; page += 1) {
    pages.push(await fetchPage(page, fetchFeed));
  }

  const items = normalizeUmassEvents(pages.flatMap((page) => page.events), now);
  const result: ImportResult = { created: 0, duplicates: [], invalid: [] };
  for (let offset = 0; offset < items.length; offset += MAX_IMPORT_BATCH) {
    const batch = await importEvents(supabase, items.slice(offset, offset + MAX_IMPORT_BATCH), now);
    result.created += batch.created;
    result.duplicates.push(...batch.duplicates.map((item) => ({ ...item, index: item.index + offset })));
    result.invalid.push(...batch.invalid.map((item) => ({ ...item, index: item.index + offset })));
  }

  return { ...result, sourceName: SOURCE_NAME, scanned: items.length };
}
