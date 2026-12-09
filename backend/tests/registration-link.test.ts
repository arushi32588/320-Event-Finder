import type { SupabaseClient, User } from '@supabase/supabase-js';
import QRCode from 'qrcode';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { GET as getQr } from '@/app/api/events/[id]/registration-qr/route';
import { POST as submitRoute } from '@/app/api/me/events/route';
import { DELETE as removeLink, PUT as putLink } from '@/app/api/me/events/[id]/registration-link/route';
import { validateEventSubmission } from '@/lib/event-submissions';
import { toEvent } from '@/lib/events';
import { MAX_REGISTRATION_URL_LENGTH, parseRegistrationUrl, registrationQrSvg } from '@/lib/registration-link';
import { requireUser } from '@/lib/session';
import { getSupabase } from '@/lib/supabase';
import { fakeSupabase, request } from './helpers/fake-supabase';

vi.mock('@/lib/session', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/session')>()),
  requireUser: vi.fn(),
}));
vi.mock('@/lib/supabase', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/supabase')>()),
  getSupabase: vi.fn(),
}));

type QueryResult = { data: unknown; error: { message: string; code?: string } | null };

const LINK = 'https://www.eventbrite.com/e/hack-night-tickets-123';
const user = { id: 'user-1', email: 'sam@example.org', user_metadata: {} } as unknown as User;
const ok = (data: unknown = null): QueryResult => ({ data, error: null });
const failed = (message: string, code?: string): QueryResult => ({ data: null, error: { message, code } });

const eventRow = {
  latitude: null, longitude: null,
  id: 7, title: 'Hack Night', description: null, location: null, start_time: '2026-12-10T23:00:00Z', end_time: null,
  price_cents: 500, ages: null, accessibility: null, transportation: null, image_url: null,
  external_organizer_name: 'Hack Club', organizer_profiles: null, registration_url: LINK as string | null,
  external_source_url: null as string | null,
};

const context = (id: string) => ({ params: Promise.resolve({ id }) });
const linkRequest = (id: string, body?: unknown, raw?: string) =>
  new Request(`http://localhost/api/me/events/${id}/registration-link`, {
    method: 'PUT',
    headers: { 'content-type': 'application/json' },
    body: raw ?? JSON.stringify(body),
  });
const put = (body: unknown, id = '7', raw?: string) => putLink(linkRequest(id, body, raw), context(id));
const del = (id = '7') => removeLink(new Request(`http://localhost/api/me/events/${id}/registration-link`, { method: 'DELETE' }), context(id));
const qr = (id = '7') => getQr(new Request(`http://localhost/api/events/${id}/registration-qr`), context(id));

// The signed-in client: every rpc call resolves to `rpcResult`, and each table
// answers with its queued results in order.
function signIn(rpcResult: QueryResult = ok(), tables: Record<string, QueryResult[]> = {}) {
  const calls: Record<string, Array<[string, unknown[]]>> = {};
  const from = (table: string) => {
    const next = tables[table]?.shift();
    if (!next) throw new Error(`Unexpected query on ${table}`);
    const fake = fakeSupabase(next);
    calls[table] = fake.calls;
    return fake.client.from(table);
  };
  const rpc = vi.fn(async () => rpcResult);
  vi.mocked(requireUser).mockResolvedValue({ user, supabase: { from, rpc } as unknown as SupabaseClient, accessToken: 'token' });
  return { rpc, calls };
}

const signedOut = () => vi.mocked(requireUser).mockResolvedValue(Response.json({ error: 'Please log in to continue.' }, { status: 401 }));

const publicEvents = (result: QueryResult) => {
  const fake = fakeSupabase(result);
  vi.mocked(getSupabase).mockReturnValue(fake.client);
  return fake.calls;
};

beforeEach(() => {
  vi.resetAllMocks();
  vi.useFakeTimers({ now: new Date('2026-11-30T12:00:00Z'), toFake: ['Date'] });
  vi.spyOn(console, 'error').mockImplementation(() => {});
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('parseRegistrationUrl', () => {
  it.each([
    [LINK, LINK],
    ['  https://forms.gle/abc123  ', 'https://forms.gle/abc123'],
    ['http://example.org', 'http://example.org/'],
    ['https://pay.example.org/checkout?event=7&ref=ef#top', 'https://pay.example.org/checkout?event=7&ref=ef#top'],
  ])('accepts %j', (input, expected) => {
    expect(parseRegistrationUrl(input)).toEqual({ url: expected });
  });

  it.each([undefined, null, '', '   '])('treats %j as no link', (input) => {
    expect(parseRegistrationUrl(input)).toEqual({ url: null });
  });

  it.each([
    'javascript:alert(1)',
    'data:text/html,<script>alert(1)</script>',
    'ftp://example.org/form',
    'mailto:organizer@example.org',
    'www.eventbrite.com/e/123',
    'eventbrite',
    'https://',
    42,
    ['https://example.org'],
    { url: 'https://example.org' },
  ])('rejects %j', (input) => {
    expect(parseRegistrationUrl(input)).toHaveProperty('error');
  });

  it('rejects links that hide a username or password', () => {
    const result = parseRegistrationUrl('https://www.eventbrite.com@evil.example/pay');
    expect(result).toEqual({ error: 'Registration / payment link must not contain a username or password.' });
  });

  it(`allows up to ${MAX_REGISTRATION_URL_LENGTH} characters`, () => {
    const base = 'https://example.org/';
    expect(parseRegistrationUrl(base + 'a'.repeat(MAX_REGISTRATION_URL_LENGTH - base.length))).toHaveProperty('url');
    expect(parseRegistrationUrl(base + 'a'.repeat(MAX_REGISTRATION_URL_LENGTH - base.length + 1))).toHaveProperty('error');
  });
});

describe('submitting an event with a registration link', () => {
  const form = { title: 'Hack Night', startsAt: '2026-12-10T18:00:00-05:00' };

  it('keeps a valid link', () => {
    const result = validateEventSubmission({ ...form, registrationUrl: ` ${LINK} ` }, new Date());
    expect(result).toHaveProperty('value.registrationUrl', LINK);
  });

  it('is optional', () => {
    expect(validateEventSubmission(form, new Date())).toHaveProperty('value.registrationUrl', null);
  });

  it('reports a bad link on its own field', () => {
    const result = validateEventSubmission({ ...form, registrationUrl: 'javascript:alert(1)' }, new Date());
    expect(result).toEqual({ errors: { registrationUrl: expect.stringContaining('http://') } });
  });

  it('saves the link with the event and returns it', async () => {
    const { calls } = signIn(ok(), { organizer_profiles: [ok(null)], events: [ok({ ...eventRow, approval_status: 'pending' })] });
    const res = await submitRoute(request('http://localhost/api/me/events', { ...form, registrationUrl: LINK }));
    expect(res.status).toBe(201);
    expect((await res.json()).event.registrationUrl).toBe(LINK);
    expect(calls.events).toContainEqual(['insert', [expect.objectContaining({ registration_url: LINK })]]);
  });

  it('returns 400 and saves nothing for a bad link', async () => {
    signIn(); // any table query would throw
    const res = await submitRoute(request('http://localhost/api/me/events', { ...form, registrationUrl: 'ftp://x.org' }));
    expect(res.status).toBe(400);
    expect((await res.json()).fields).toHaveProperty('registrationUrl');
  });
});

describe('the registration link on an event', () => {
  it("is the organizer's link", () => {
    expect(toEvent(eventRow).registrationUrl).toBe(LINK);
  });

  it("falls back to an imported event's source page", () => {
    const imported = { ...eventRow, registration_url: null, external_source_url: 'https://town.example.org/events/42' };
    expect(toEvent(imported).registrationUrl).toBe('https://town.example.org/events/42');
  });

  it("prefers the organizer's link over the source page", () => {
    expect(toEvent({ ...eventRow, external_source_url: 'https://town.example.org/events/42' }).registrationUrl).toBe(LINK);
  });

  it('is null when there is neither', () => {
    expect(toEvent({ ...eventRow, registration_url: null }).registrationUrl).toBeNull();
  });
});

describe('PUT /api/me/events/:id/registration-link', () => {
  it('sets the link through the ownership-checking database function', async () => {
    const { rpc } = signIn();
    const res = await put({ url: LINK });
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ registrationUrl: LINK });
    expect(rpc).toHaveBeenCalledWith('set_event_registration_url', { p_event_id: '7', p_url: LINK });
  });

  it('removes the link when the url is blank', async () => {
    const { rpc } = signIn();
    expect(await (await put({ url: '  ' })).json()).toEqual({ registrationUrl: null });
    expect(rpc).toHaveBeenCalledWith('set_event_registration_url', { p_event_id: '7', p_url: null });
  });

  it("returns 403 for someone else's event", async () => {
    signIn(failed('Only the person who submitted this event can change its registration link', 'EF403'));
    const res = await put({ url: LINK });
    expect(res.status).toBe(403);
    expect((await res.json()).error).toContain('Only the person who submitted');
  });

  it('returns 404 for an unknown event', async () => {
    signIn(failed('Event not found', 'EF404'));
    expect((await put({ url: LINK }, '999')).status).toBe(404);
  });

  it('returns 401 when not logged in', async () => {
    signedOut();
    expect((await put({ url: LINK })).status).toBe(401);
  });

  it.each([
    ['a bad link', { url: 'javascript:alert(1)' }, undefined],
    ['a missing url', { link: LINK }, undefined],
    ['a non-object body', [LINK], undefined],
    ['malformed JSON', undefined, '{"url":'],
  ])('returns 400 and changes nothing for %s', async (_label, body, raw) => {
    const { rpc } = signIn();
    expect((await put(body, '7', raw)).status).toBe(400);
    expect(rpc).not.toHaveBeenCalled();
  });

  it.each(['0', 'abc', '7; drop table events', '-1'])('returns 400 for the event id %j', async (id) => {
    const { rpc } = signIn();
    expect((await put({ url: LINK }, id)).status).toBe(400);
    expect(rpc).not.toHaveBeenCalled();
  });

  it('returns 500 without the database message when saving fails', async () => {
    signIn(failed('connection reset secret detail'));
    const res = await put({ url: LINK });
    expect(res.status).toBe(500);
    expect(JSON.stringify(await res.json())).not.toContain('secret');
  });
});

describe('DELETE /api/me/events/:id/registration-link', () => {
  it('removes the link', async () => {
    const { rpc } = signIn();
    expect(await (await del()).json()).toEqual({ registrationUrl: null });
    expect(rpc).toHaveBeenCalledWith('set_event_registration_url', { p_event_id: '7', p_url: null });
  });

  it("returns 403 for someone else's event", async () => {
    signIn(failed('Only the person who submitted this event can change its registration link', 'EF403'));
    expect((await del()).status).toBe(403);
  });

  it('returns 401 when not logged in', async () => {
    signedOut();
    expect((await del()).status).toBe(401);
  });
});

describe('GET /api/events/:id/registration-qr', () => {
  it('returns an SVG QR code of the link', async () => {
    const calls = publicEvents(ok(eventRow));
    const res = await qr();
    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toBe('image/svg+xml; charset=utf-8');
    expect(res.headers.get('x-content-type-options')).toBe('nosniff');
    const svg = await res.text();
    expect(svg).toMatch(/^<svg[^>]*xmlns="http:\/\/www.w3.org\/2000\/svg"/);
    expect(svg).toBe(await registrationQrSvg(LINK));
    // Only published events get a QR code.
    expect(calls).toContainEqual(['eq', ['approval_status', 'approved']]);
  });

  it('encodes the link itself, so a different link gives a different code', async () => {
    const svg = await registrationQrSvg(LINK);
    expect(svg).not.toBe(await registrationQrSvg('https://forms.gle/abc123'));
    // The modules (dark squares) match a QR code built directly from the link.
    const size = QRCode.create(LINK, { errorCorrectionLevel: 'M' }).modules.size;
    expect(svg).toContain(`viewBox="0 0 ${size + 2} ${size + 2}"`);
  });

  it("uses an imported event's source page", async () => {
    publicEvents(ok({ ...eventRow, registration_url: null, external_source_url: 'https://town.example.org/events/42' }));
    expect(await (await qr()).text()).toBe(await registrationQrSvg('https://town.example.org/events/42'));
  });

  it('returns 404 when the event has no link', async () => {
    publicEvents(ok({ ...eventRow, registration_url: null }));
    const res = await qr();
    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({ error: 'This event has no registration link.' });
  });

  it('returns 404 for an unknown or unpublished event', async () => {
    publicEvents(ok(null));
    expect((await qr('999')).status).toBe(404);
  });

  it('returns 400 for a bad event id', async () => {
    expect((await qr('abc')).status).toBe(400);
  });

  it('returns 404 for the sample events, which have no links', async () => {
    vi.mocked(getSupabase).mockReturnValue(null);
    expect((await qr('1')).status).toBe(404);
  });

  it('returns 500 when the database fails', async () => {
    publicEvents(failed('db down'));
    const res = await qr();
    expect(res.status).toBe(500);
    expect(JSON.stringify(await res.json())).not.toContain('db down');
  });
});
