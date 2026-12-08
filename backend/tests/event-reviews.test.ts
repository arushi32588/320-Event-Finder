import type { SupabaseClient, User } from '@supabase/supabase-js';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { GET as listRoute, POST as postRoute } from '@/app/api/events/[id]/reviews/route';
import { requireUser } from '@/lib/session';
import { getSupabase } from '@/lib/supabase';
import { fakeSupabase } from './helpers/fake-supabase';

vi.mock('@/lib/session', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/session')>()),
  requireUser: vi.fn(),
}));

vi.mock('@/lib/supabase', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/supabase')>()),
  getSupabase: vi.fn(),
}));

type QueryResult = { data: unknown; error: { message: string; code?: string } | null };

const ok = (data: unknown): QueryResult => ({ data, error: null });
const failed = (message: string, code?: string): QueryResult => ({ data: null, error: { message, code } });

const user = { id: 'u1', email: 'sam@umass.edu', user_metadata: {} } as unknown as User;

const rows = [
  { id: 12, author_name: 'Jordan Park', rating: 5, comment: 'Great turnout', created_at: '2026-12-05T20:00:00+00:00' },
  { id: 9, author_name: 'Sam Lee', rating: 3, comment: null, created_at: '2026-12-04T18:00:00+00:00' },
];

function client(eventResult: QueryResult, rpcResult: QueryResult = ok([])) {
  const events = fakeSupabase(eventResult);
  const rpc = vi.fn(() => fakeSupabase(rpcResult).client.from('rpc'));
  return { supabase: { from: events.client.from, rpc } as unknown as SupabaseClient, rpc };
}

function publicClient(eventResult: QueryResult, rpcResult?: QueryResult) {
  const db = client(eventResult, rpcResult);
  vi.mocked(getSupabase).mockReturnValue(db.supabase);
  return db;
}

function signIn(rpcResult: QueryResult = ok(rows[0])) {
  const db = client(ok({ id: 7 }), rpcResult);
  vi.mocked(requireUser).mockResolvedValue({ user, supabase: db.supabase, accessToken: 'token' });
  return db;
}

const params = (id: string) => ({ params: Promise.resolve({ id }) });
const list = (id = '7') => listRoute(new Request(`http://localhost/api/events/${id}/reviews`), params(id));
const post = (body: unknown, id = '7') =>
  postRoute(
    new Request(`http://localhost/api/events/${id}/reviews`, {
      method: 'POST',
      headers: { authorization: 'Bearer token', 'content-type': 'application/json' },
      body: typeof body === 'string' ? body : JSON.stringify(body),
    }),
    params(id),
  );

beforeEach(() => {
  vi.resetAllMocks();
  vi.spyOn(console, 'error').mockImplementation(() => {});
});

afterEach(() => vi.restoreAllMocks());

describe('GET /api/events/:id/reviews', () => {
  it('returns the reviews newest first in the shape the page uses', async () => {
    const { rpc } = publicClient(ok({ id: 7 }), ok(rows));
    const res = await list();
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({
      reviews: [
        { id: '12', authorName: 'Jordan Park', rating: 5, comment: 'Great turnout', createdAt: '2026-12-05T20:00:00+00:00' },
        { id: '9', authorName: 'Sam Lee', rating: 3, comment: '', createdAt: '2026-12-04T18:00:00+00:00' },
      ],
    });
    expect(rpc).toHaveBeenCalledWith('list_event_reviews', { p_event_id: '7' });
  });

  it('returns an empty list when nobody has left feedback', async () => {
    publicClient(ok({ id: 7 }), ok([]));
    expect(await (await list()).json()).toEqual({ reviews: [] });
  });

  it('returns 400 for a bad id and 404 for an unknown event', async () => {
    const { rpc } = publicClient(ok(null));
    expect((await list('abc')).status).toBe(400);
    expect((await list('999')).status).toBe(404);
    expect(rpc).not.toHaveBeenCalled();
  });
});

describe('POST /api/events/:id/reviews', () => {
  it('saves a review and returns it', async () => {
    const { rpc } = signIn();
    const res = await post({ rating: 5, comment: '  Great turnout  ' });
    expect(res.status).toBe(201);
    expect((await res.json()).review).toMatchObject({ id: '12', authorName: 'Jordan Park', rating: 5 });
    expect(rpc).toHaveBeenCalledWith('add_event_review', { p_event_id: '7', p_rating: 5, p_comment: 'Great turnout' });
  });

  it('allows a rating with no comment', async () => {
    const { rpc } = signIn(ok(rows[1]));
    expect((await post({ rating: 3, comment: '' })).status).toBe(201);
    expect(rpc).toHaveBeenCalledWith('add_event_review', { p_event_id: '7', p_rating: 3, p_comment: null });
  });

  it('returns 401 for users who are not logged in', async () => {
    vi.mocked(requireUser).mockResolvedValue(Response.json({ error: 'Please log in to continue.' }, { status: 401 }));
    expect((await post({ rating: 4 })).status).toBe(401);
  });

  it('rejects bad ratings and comments that are too long', async () => {
    const { rpc } = signIn();
    for (const body of [{ rating: 0 }, { rating: 6 }, { rating: 4.5 }, { rating: '5' }, {}]) {
      const res = await post(body);
      expect(res.status).toBe(400);
      expect((await res.json()).fields).toHaveProperty('rating');
    }
    const long = await post({ rating: 4, comment: 'x'.repeat(501) });
    expect((await long.json()).fields).toHaveProperty('comment');
    expect((await post('not json')).status).toBe(400);
    expect(rpc).not.toHaveBeenCalled();
  });

  it('returns 400 for a bad event id and 404 for an unknown event', async () => {
    signIn(failed('Event not found', 'EF404'));
    expect((await post({ rating: 4 }, 'abc')).status).toBe(400);
    expect((await post({ rating: 4 }, '999')).status).toBe(404);
  });

  it('returns 409 when the user already left feedback', async () => {
    signIn(failed('You already left feedback for this event.', 'EF409'));
    const res = await post({ rating: 4 });
    expect(res.status).toBe(409);
    expect(await res.json()).toEqual({ error: 'You already left feedback for this event.' });
  });

  it('returns a friendly 500 when the database fails', async () => {
    signIn(failed('db down'));
    const res = await post({ rating: 4 });
    expect(res.status).toBe(500);
    expect(await res.json()).toEqual({ error: 'Could not save your feedback. Please try again.' });
  });
});
