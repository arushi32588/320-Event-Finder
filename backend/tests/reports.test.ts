import type { SupabaseClient, User } from '@supabase/supabase-js';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { POST as dismissRoute } from '@/app/api/admin/user-reports/[id]/dismiss/route';
import { POST as resolveRoute } from '@/app/api/admin/user-reports/[id]/resolve/route';
import { GET as listRoute } from '@/app/api/admin/user-reports/route';
import { POST as submitRoute } from '@/app/api/reports/route';
import { requireUser } from '@/lib/session';
import { fakeSupabase } from './helpers/fake-supabase';

vi.mock('@/lib/session', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/session')>()),
  requireUser: vi.fn(),
}));

type Result = { data: unknown; error: { message: string; code?: string } | null };

const user = { id: 'user-1', email: 'u@umass.edu', user_metadata: {} } as unknown as User;
const ok = (data: unknown): Result => ({ data, error: null });
const failed = (message: string, code?: string): Result => ({ data: null, error: { message, code } });

const reportRow = {
  id: 3,
  category: 'spam',
  details: 'Fake giveaway',
  status: 'pending',
  created_at: '2026-11-30T12:00:00+00:00',
  reviewed_at: null,
  event_id: 9,
  event_title: 'Free Pizza',
  event_is_published: true,
  reporter_id: 'user-2',
  reporter_name: 'Sam',
  reporter_email: 'sam@umass.edu',
};

// Signs in with the given role; every rpc call resolves to `rpcResult`.
function signIn(role: string, rpcResult: Result = ok([])) {
  const users = fakeSupabase(ok({ name: 'Ada', email: 'a@umass.edu', role, date_of_birth: null }));
  const rpc = vi.fn(() => fakeSupabase(rpcResult).client.from('rpc'));
  const supabase = { from: users.client.from, rpc } as unknown as SupabaseClient;
  vi.mocked(requireUser).mockResolvedValue({ user, supabase, accessToken: 'token' });
  return { rpc };
}

const submit = (body: unknown) =>
  submitRoute(new Request('http://localhost/api/reports', { method: 'POST', body: JSON.stringify(body) }));
const list = (qs = '') => listRoute(new Request(`http://localhost/api/admin/user-reports${qs}`));
const review = (route: typeof resolveRoute, id: string) =>
  route(new Request('http://localhost/x', { method: 'POST' }), { params: Promise.resolve({ id }) });

beforeEach(() => {
  vi.resetAllMocks();
  vi.spyOn(console, 'error').mockImplementation(() => {});
});
afterEach(() => vi.restoreAllMocks());

describe('submitting a report', () => {
  it('creates a report for the signed-in user', async () => {
    const { rpc } = signIn('attendee', ok({ id: 3, event_id: 9, category: 'spam', status: 'pending', created_at: 'now' }));
    const res = await submit({ eventId: 9, category: 'spam', details: '  Fake giveaway ' });
    expect(res.status).toBe(201);
    expect(await res.json()).toEqual({
      report: { id: '3', eventId: '9', category: 'spam', status: 'pending', submittedAt: 'now' },
    });
    expect(rpc).toHaveBeenCalledWith('submit_event_report', { p_event_id: '9', p_category: 'spam', p_details: 'Fake giveaway' });
  });

  it('requires login', async () => {
    vi.mocked(requireUser).mockResolvedValue(Response.json({ error: 'Please log in to continue.' }, { status: 401 }));
    expect((await submit({ eventId: 9, category: 'spam' })).status).toBe(401);
  });

  it.each([
    [{ eventId: 'abc', category: 'spam' }],
    [{ eventId: 9, category: 'rude' }],
    [{ eventId: 9, category: 'spam', details: 'x'.repeat(1001) }],
    [{ eventId: 9, category: 'spam', details: 5 }],
  ])('rejects invalid input %j without calling the database', async (body) => {
    const { rpc } = signIn('attendee');
    expect((await submit(body)).status).toBe(400);
    expect(rpc).not.toHaveBeenCalled();
  });

  it.each([
    ['EF409', 409],
    ['EF404', 404],
    ['EF400', 400],
  ])('maps database error %s (duplicate, missing event, own event) to %i', async (code, status) => {
    signIn('attendee', failed('nope', code));
    expect((await submit({ eventId: 9, category: 'spam' })).status).toBe(status);
  });
});

describe('admin report access', () => {
  it('lists pending reports with the event and reporter for admins', async () => {
    const { rpc } = signIn('admin', ok([reportRow]));
    const res = await list();
    expect(res.status).toBe(200);
    expect(rpc).toHaveBeenCalledWith('list_event_reports', { p_status: 'pending' });
    expect(await res.json()).toEqual({
      reports: [
        {
          id: '3',
          category: 'spam',
          details: 'Fake giveaway',
          status: 'pending',
          submittedAt: '2026-11-30T12:00:00+00:00',
          reviewedAt: null,
          event: { id: '9', title: 'Free Pizza', isPublished: true },
          reporter: { id: 'user-2', name: 'Sam', email: 'sam@umass.edu' },
        },
      ],
    });
  });

  it('includes unpublished event state so report history remains manageable', async () => {
    const { rpc } = signIn('admin', ok([{ ...reportRow, event_is_published: false }]));
    const res = await list();

    expect((await res.json()).reports[0].event).toEqual({
      id: '9',
      title: 'Free Pizza',
      isPublished: false,
    });
    expect(rpc).toHaveBeenCalledWith('list_event_reports', { p_status: 'pending' });
  });

  it('turns away non-admins and unknown status filters', async () => {
    const { rpc } = signIn('organizer');
    expect((await list()).status).toBe(403);
    expect((await review(resolveRoute, '3')).status).toBe(403);
    signIn('admin');
    expect((await list('?status=later')).status).toBe(400);
    expect(rpc).not.toHaveBeenCalled();
  });
});

describe('reviewing reports', () => {
  it('resolves and dismisses a report', async () => {
    const { rpc } = signIn('admin', ok({ id: 3, status: 'resolved', reviewed_at: 'now' }));
    const res = await review(resolveRoute, '3');
    expect(await res.json()).toEqual({ report: { id: '3', status: 'resolved', reviewedAt: 'now' } });
    expect(rpc).toHaveBeenCalledWith('review_event_report', { p_report_id: '3', p_decision: 'resolved' });

    const { rpc: rpc2 } = signIn('admin', ok({ id: 3, status: 'dismissed', reviewed_at: 'now' }));
    expect((await review(dismissRoute, '3')).status).toBe(200);
    expect(rpc2).toHaveBeenCalledWith('review_event_report', { p_report_id: '3', p_decision: 'dismissed' });
  });

  it.each(['abc', '0', '-1', '1.5'])('rejects invalid report id %j', async (id) => {
    const { rpc } = signIn('admin');
    expect((await review(dismissRoute, id)).status).toBe(400);
    expect(rpc).not.toHaveBeenCalled();
  });

  it('returns 404 for an unknown report and 409 for one already reviewed', async () => {
    signIn('admin', failed('Report not found', 'EF404'));
    expect((await review(resolveRoute, '99')).status).toBe(404);
    signIn('admin', failed('already reviewed', 'EF409'));
    expect((await review(resolveRoute, '3')).status).toBe(409);
  });
});
