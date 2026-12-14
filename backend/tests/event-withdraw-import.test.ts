import type { SupabaseClient, User } from '@supabase/supabase-js';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { GET as listImportedRoute, POST as importRoute } from '@/app/api/admin/events/import/route';
import { DELETE as deleteRoute } from '@/app/api/me/events/[id]/route';
import { importEvents, normalizeSourceUrl } from '@/lib/event-import';
import { MAX_IMAGE_BYTES, readEventImage, storagePathFromUrl } from '@/lib/event-images';
import { withdrawEvent } from '@/lib/event-submissions';
import { requireUser } from '@/lib/session';

vi.mock('@/lib/session', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/session')>()),
  requireUser: vi.fn(),
}));

type Result = { data: unknown; error: { message: string; code?: string } | null };
const ok = (data: unknown): Result => ({ data, error: null });

// Each query on the client takes the next queued result. Calls are recorded.
function queued(results: Result[]) {
  const calls: Array<[string, unknown[]]> = [];
  const from = (table: string) => {
    const result = results.shift() ?? ok(null);
    calls.push(['from', [table]]);
    const builder: object = new Proxy({}, {
      get(_t, prop) {
        if (prop === 'then') return (res: (r: Result) => unknown) => Promise.resolve(result).then(res);
        return (...args: unknown[]) => {
          calls.push([String(prop), args]);
          return builder;
        };
      },
    });
    return builder;
  };
  const removed: string[][] = [];
  const storage = { from: () => ({ remove: async (paths: string[]) => (removed.push(paths), { error: null }) }) };
  return { client: { from, storage } as unknown as SupabaseClient, calls, removed };
}

const user = { id: 'user-1', email: 'a@umass.edu', user_metadata: {} } as unknown as User;
const asUser = (client: SupabaseClient) =>
  vi.mocked(requireUser).mockResolvedValue({ user, supabase: client, accessToken: 't' });

const del = (id: string) =>
  deleteRoute(new Request(`http://localhost/api/me/events/${id}`, { method: 'DELETE' }), { params: Promise.resolve({ id }) });

const BASE_URL = 'https://demo.supabase.co/storage/v1/object/public/event-images/';
const mine = (status: string, extra: Record<string, unknown> = {}) =>
  ok({ id: 5, submitted_by_user_id: 'user-1', source: 'user_submission', approval_status: status, image_url: null, ...extra });

describe('withdrawing an event', () => {
  beforeEach(() => vi.resetAllMocks());

  it('deletes your own pending event', async () => {
    const { client, calls } = queued([mine('pending'), ok([]), ok({ id: 5 })]);
    asUser(client);
    const res = await del('5');
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ withdrawn: true });
    expect(calls).toContainEqual(['eq', ['submitted_by_user_id', 'user-1']]);
    expect(calls).toContainEqual(['eq', ['source', 'user_submission']]);
  });

  it('removes the cover photo and gallery photos from storage', async () => {
    const { client, removed } = queued([
      mine('pending', { image_url: `${BASE_URL}5/cover.png` }),
      ok([{ image_path: '5/gallery/a.jpg' }, { image_path: '5/gallery/b.png' }]),
      ok({ id: 5 }),
    ]);
    expect(await withdrawEvent(client, 'user-1', '5')).toEqual({ ok: true });
    expect(removed).toEqual([['5/cover.png', '5/gallery/a.jpg', '5/gallery/b.png']]);
  });

  it('hides events that belong to someone else', async () => {
    const { client, calls, removed } = queued([mine('pending', { submitted_by_user_id: 'someone-else' })]);
    asUser(client);
    expect((await del('5')).status).toBe(404);
    expect(calls.some(([m]) => m === 'delete')).toBe(false);
    expect(removed).toEqual([]);
  });

  it('deletes your own approved event and its photos', async () => {
    const { client, calls, removed } = queued([
      mine('approved', { image_url: `${BASE_URL}5/cover.png` }),
      ok([]),
      ok({ id: 5 }),
    ]);
    asUser(client);
    expect((await del('5')).status).toBe(200);
    expect(calls.some(([m]) => m === 'delete')).toBe(true);
    expect(calls.some(([m]) => m === 'in')).toBe(false);
    expect(removed).toEqual([['5/cover.png']]);
  });

  it('returns 404 if the event is gone by the time it is deleted', async () => {
    const { client } = queued([mine('approved'), ok([]), ok(null)]);
    asUser(client);
    expect((await del('5')).status).toBe(404);
  });

  it('rejects invalid event ids without touching the database', async () => {
    const { client, calls } = queued([]);
    asUser(client);
    for (const id of ['abc', '0', '-1', '1.5', '12345678901234567890']) {
      expect((await del(id)).status).toBe(400);
    }
    expect(calls).toEqual([]);
  });

});

describe('image upload edge cases', () => {
  const file = (bytes: number[], type: string, size?: number) =>
    new File([size ? new Uint8Array(size).map((_, i) => bytes[i] ?? 0) : new Uint8Array(bytes)], 'p', { type });
  const form = (value?: File | string) => {
    const f = new FormData();
    if (value !== undefined) f.set('image', value);
    return new Request('http://localhost/x', { method: 'PUT', body: f });
  };
  const PNG = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0];

  it('accepts a file of exactly 5 MB and rejects one byte more', async () => {
    expect(await readEventImage(form(file(PNG, 'image/png', MAX_IMAGE_BYTES)))).toHaveProperty('image');
    expect(await readEventImage(form(file(PNG, 'image/png', MAX_IMAGE_BYTES + 1)))).toHaveProperty('error');
  });

  it('rejects an empty file', async () => {
    expect(await readEventImage(form(file([], 'image/png')))).toEqual({ error: 'Choose a photo.' });
  });

  it('uses the real format, not the claimed one, for the file extension', async () => {
    const result = await readEventImage(form(file(PNG, 'image/jpeg')));
    expect(result).toMatchObject({ image: { contentType: 'image/png', extension: 'png' } });
  });

  it('ignores a storage link with broken percent-encoding instead of throwing', () => {
    expect(storagePathFromUrl(`${BASE_URL}5/%E0%A4%A.png`)).toBeNull();
  });
});

const NOW = new Date('2026-11-21T12:00:00Z');
const good = (n = 1, extra: Record<string, unknown> = {}) => ({
  title: `Event ${n}`,
  startsAt: '2026-12-01T19:00:00-05:00',
  sourceUrl: `https://events.example/e/${n}`,
  sourceName: 'Example',
  ...extra,
});

describe('importing events', () => {
  it('creates new events as pending and scraped', async () => {
    const { client, calls } = queued([ok([]), ok(null)]);
    const result = await importEvents(client, [good()], NOW);
    expect(result).toEqual({ created: 1, duplicates: [], invalid: [] });
    const insert = calls.find(([m]) => m === 'insert')![1][0] as Record<string, unknown>;
    expect(insert).toMatchObject({ source: 'scraped', approval_status: 'pending', external_source_url: 'https://events.example/e/1' });
  });

  it('skips an event already in the database', async () => {
    const { client, calls } = queued([ok([{ id: 3 }])]);
    const result = await importEvents(client, [good()], NOW);
    expect(result.created).toBe(0);
    expect(result.duplicates).toHaveLength(1);
    expect(calls.some(([m]) => m === 'insert')).toBe(false);
  });

  it('skips repeats inside one batch, even with a different #fragment', async () => {
    const { client } = queued([ok([]), ok(null)]);
    const result = await importEvents(client, [good(1), good(1, { sourceUrl: 'https://events.example/e/1#top' })], NOW);
    expect(result.created).toBe(1);
    expect(result.duplicates).toEqual([{ index: 1, sourceUrl: 'https://events.example/e/1' }]);
  });

  it('reports malformed events without stopping the rest', async () => {
    const { client } = queued([ok([]), ok(null)]);
    const result = await importEvents(
      client,
      [null, 'text', [], { title: 5 }, good(1, { sourceUrl: 'ftp://x' }), good(2, { startsAt: 'tomorrow' }), good(3)],
      NOW,
    );
    expect(result.created).toBe(1);
    expect(result.invalid.map((i) => i.index)).toEqual([0, 1, 2, 3, 4, 5]);
    expect(result.invalid[3].fields).toMatchObject({ title: expect.any(String), startsAt: expect.any(String), sourceUrl: expect.any(String) });
    expect(result.invalid[4].fields).toHaveProperty('sourceUrl');
    expect(result.invalid[5].fields).toHaveProperty('startsAt');
  });

});

describe('import route', () => {
  beforeEach(() => vi.resetAllMocks());
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });
  const post = () => importRoute(new Request('http://localhost/api/admin/events/import', { method: 'POST' }));
  const getImported = () =>
    listImportedRoute(new Request('http://localhost/api/admin/events/import'));
  const asRole = (role: string, results: Result[] = [ok([]), ok(null)]) => {
    const database = queued([ok({ name: 'A', email: 'a@umass.edu', role, date_of_birth: null }), ...results]);
    asUser(database.client);
    return database;
  };
  const umassEvent = (id: number, title: string) => ({
    event: {
      id,
      title,
      status: 'live',
      private: false,
      rejected: false,
      show_in_listings: true,
      free: true,
      ticket_cost: 'Free',
      location_name: 'Town Common',
      description_text: 'Live music',
      localist_url: `https://events.umass.edu/event/${id}`,
      event_instances: [{
        event_instance: {
          id: id + 100,
          start: '2027-06-15T19:00:00-04:00',
          end: '2027-06-15T21:00:00-04:00',
        },
      }],
    },
  });
  const umassPage = (events: unknown[], totalPages = 1) => ({
    events,
    page: { current: 1, next_page: null, previous_page: null, size: events.length, total: totalPages, total_items: events.length },
  });

  it('lists imported events with source and approval status for admins', async () => {
    const imported = {
      id: 5,
      title: 'Town Concert',
      description: 'Live music',
      location: 'Town Common',
      start_time: '2027-06-15T23:00:00Z',
      end_time: null,
      price_cents: 0,
      ages: null,
      accessibility: null,
      transportation: null,
      image_url: null,
      external_organizer_name: 'Town Events',
      registration_url: null,
      external_source_url: 'https://example.org/events/5',
      external_source_name: 'Town Calendar',
      source: 'scraped',
      approval_status: 'pending',
      organizer_profiles: null,
    };
    const { client, calls } = queued([
      ok({ name: 'A', email: 'a@umass.edu', role: 'admin', date_of_birth: null }),
      ok([imported]),
    ]);
    asUser(client);

    const response = await getImported();
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      events: [
        {
          id: '5',
          title: 'Town Concert',
          description: 'Live music',
          location: 'Town Common',
          latitude: null,
          longitude: null,
          startsAt: '2027-06-15T23:00:00Z',
          endsAt: null,
          organizer: 'Town Events',
          verified: false,
          price: 'Free',
          ages: null,
          accessibility: null,
          transportation: null,
          imageUrl: null,
          registrationUrl: 'https://example.org/events/5',
          sourceName: 'Town Calendar',
          sourceUrl: 'https://example.org/events/5',
          status: 'pending',
        },
      ],
    });
    expect(calls).toContainEqual(['eq', ['source', 'scraped']]);
  });

  it('turns away non-admins', async () => {
    asRole('organizer');
    expect((await post()).status).toBe(403);
    asRole('organizer');
    expect((await getImported()).status).toBe(403);
  });

  it('fetches and imports UMass events for admins', async () => {
    asRole('admin');
    const fetchFeed = vi.fn(async (_input: string | URL | Request, _options?: RequestInit) =>
      new Response(JSON.stringify(umassPage([umassEvent(5, 'Town Concert')])), {
        headers: { 'content-type': 'application/json' },
      }));
    vi.stubGlobal('fetch', fetchFeed);

    const response = await post();
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({
      created: 1,
      duplicates: [],
      invalid: [],
      sourceName: 'UMass Amherst',
      scanned: 1,
    });
    const [url, options] = fetchFeed.mock.calls[0];
    expect(String(url)).toBe('https://events.umass.edu/api/2/events.json?days=365&pp=100&page=1');
    expect(options).toMatchObject({ redirect: 'error' });
  });

  it('fetches all pages of the UMass calendar', async () => {
    asRole('admin', [ok([]), ok(null), ok([]), ok(null)]);
    const fetchFeed = vi.fn(async (input: string | URL | Request) => {
      const page = new URL(String(input)).searchParams.get('page');
      return new Response(JSON.stringify(
        page === '1'
          ? umassPage([umassEvent(5, 'Town Concert')], 2)
          : umassPage([umassEvent(6, 'Campus Concert')], 2),
      ));
    });
    vi.stubGlobal('fetch', fetchFeed);

    const response = await post();
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ created: 2, scanned: 2 });
    expect(fetchFeed).toHaveBeenCalledTimes(2);
  });

});
