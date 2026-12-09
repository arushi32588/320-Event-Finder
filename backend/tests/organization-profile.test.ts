import type { SupabaseClient, User } from '@supabase/supabase-js';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { GET } from '@/app/api/organizer/profile/route';
import type { Event } from '@/lib/events';
import { splitByTime } from '@/lib/organization-profile';
import { requireUser } from '@/lib/session';
import { fakeSupabase } from './helpers/fake-supabase';

vi.mock('@/lib/session', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/session')>()),
  requireUser: vi.fn(),
}));

type QueryResult = { data: unknown; error: { message: string; code?: string } | null };

const NOW = new Date('2026-12-07T17:00:00Z');
const user = { id: 'user-1', email: 'sam@example.org', user_metadata: {} } as unknown as User;
const ok = (data: unknown = null): QueryResult => ({ data, error: null });
const failed = (message: string): QueryResult => ({ data: null, error: { message } });

const approvedProfile = { id: 12, organization_name: 'Hack Club', verification_status: 'approved' };
const approvedRequest = {
  id: 3, organization_name: 'Hack Club', description: 'Weekly hack nights for students.', address: '140 Governors Dr',
  website: 'https://hackclub.example', contact_email: 'hello@hackclub.example', document_url: null, status: 'approved',
  rejection_reason: null, created_at: '2026-11-01T12:00:00Z', reviewed_at: '2026-11-03T15:00:00Z',
};

const eventRow = (id: number, start: string | null, end: string | null = null, extra: Record<string, unknown> = {}) => ({
  id, title: `Event ${id}`, description: null, location: 'CS Building', start_time: start, end_time: end, price_cents: 0,
  ages: null, accessibility: null, transportation: null, image_url: null, external_organizer_name: null,
  organizer_profiles: { organization_name: 'Hack Club', verification_status: 'approved' }, ...extra,
});

const hostedRows = [
  eventRow(1, '2026-11-20T23:00:00Z', '2026-11-21T02:00:00Z'), // past
  eventRow(2, '2026-12-07T15:00:00Z', '2026-12-07T19:00:00Z'), // happening now
  eventRow(3, '2026-12-12T23:00:00Z'), // upcoming
  eventRow(4, '2026-12-01T23:00:00Z'), // past, no end time
];
const submittedRows = [
  eventRow(9, '2026-12-20T23:00:00Z', null, { approval_status: 'pending' }),
  eventRow(8, '2026-12-15T23:00:00Z', null, { approval_status: 'rejected' }),
  eventRow(3, '2026-12-12T23:00:00Z', null, { approval_status: 'approved' }),
];

// The signed-in client: each table answers with its queued results in order,
// and rpc('get_my_verification_request') with `request`.
function signIn({
  profile = ok(approvedProfile),
  request = ok([approvedRequest]),
  hosted = ok(hostedRows),
  submitted = ok(submittedRows),
}: { profile?: QueryResult; request?: QueryResult; hosted?: QueryResult; submitted?: QueryResult } = {}) {
  const queues: Record<string, QueryResult[]> = { organizer_profiles: [profile], events: [hosted, submitted] };
  const calls: Record<string, Array<Array<[string, unknown[]]>>> = {};
  const from = (table: string) => {
    const next = queues[table]?.shift();
    if (!next) throw new Error(`Unexpected query on ${table}`);
    const fake = fakeSupabase(next);
    (calls[table] ??= []).push(fake.calls);
    return fake.client.from(table);
  };
  const rpc = vi.fn(async () => request);
  vi.mocked(requireUser).mockResolvedValue({ user, supabase: { from, rpc } as unknown as SupabaseClient, accessToken: 'token' });
  return { calls, rpc };
}

const get = () => GET(new Request('http://localhost/api/organizer/profile'));

beforeEach(() => {
  vi.resetAllMocks();
  vi.useFakeTimers({ now: NOW, toFake: ['Date'] });
  vi.spyOn(console, 'error').mockImplementation(() => {});
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('GET /api/organizer/profile for a verified organizer', () => {
  it('returns the organization, its hosted events split by time, and submitted events', async () => {
    signIn();
    const res = await get();
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.organization).toEqual({
      id: '12',
      name: 'Hack Club',
      description: 'Weekly hack nights for students.',
      address: '140 Governors Dr',
      website: 'https://hackclub.example',
      contactEmail: 'hello@hackclub.example',
      verificationStatus: 'approved',
      verifiedAt: '2026-11-03T15:00:00Z',
    });
    expect(body.upcomingEvents.map((e: Event) => e.id)).toEqual(['2', '3']);
    expect(body.pastEvents.map((e: Event) => e.id)).toEqual(['4', '1']);
    expect(body.submittedEvents.map((e: { id: string; status: string }) => [e.id, e.status])).toEqual([
      ['9', 'pending'], ['8', 'rejected'], ['3', 'approved'],
    ]);
    expect(body.upcomingEvents[0]).toMatchObject({ title: 'Event 2', organizer: 'Hack Club', verified: true });
  });

  it("only reads the user's own organizer profile and the organization's published events", async () => {
    const { calls, rpc } = signIn();
    await get();
    expect(calls.organizer_profiles[0]).toContainEqual(['eq', ['user_id', 'user-1']]);
    const [hosted, submitted] = calls.events;
    expect(hosted).toContainEqual(['eq', ['approval_status', 'approved']]);
    expect(hosted).toContainEqual(['or', ['organizer_profile_id.eq.12,submitted_by_user_id.eq.user-1']]);
    expect(submitted).toContainEqual(['eq', ['submitted_by_user_id', 'user-1']]);
    expect(rpc).toHaveBeenCalledWith('get_my_verification_request');
  });

  it('returns empty lists for an organization with no events', async () => {
    signIn({ hosted: ok([]), submitted: ok([]) });
    const body = await (await get()).json();
    expect(body).toMatchObject({ upcomingEvents: [], pastEvents: [], submittedEvents: [] });
  });
});

describe('missing organization data', () => {
  it('returns nulls when the organizer was approved without a verification request', async () => {
    signIn({ request: ok([]) });
    const res = await get();
    expect(res.status).toBe(200);
    expect((await res.json()).organization).toEqual({
      id: '12', name: 'Hack Club', description: null, address: null, website: null, contactEmail: null,
      verificationStatus: 'approved', verifiedAt: null,
    });
  });

  it("falls back to the request's organization name when the profile has none", async () => {
    signIn({ profile: ok({ ...approvedProfile, organization_name: null }) });
    expect((await (await get()).json()).organization.name).toBe('Hack Club');
  });

  it('returns a null name when neither has one', async () => {
    signIn({ profile: ok({ ...approvedProfile, organization_name: null }), request: ok([]) });
    expect((await (await get()).json()).organization.name).toBeNull();
  });

  it("ignores details from a request that wasn't the approved one", async () => {
    signIn({ request: ok([{ ...approvedRequest, status: 'rejected', description: 'Old draft' }]) });
    expect((await (await get()).json()).organization.description).toBeNull();
  });

  it('handles the request lookup returning null', async () => {
    signIn({ request: ok(null) });
    expect((await get()).status).toBe(200);
  });
});

describe('who can see an organization profile', () => {
  it.each([
    ['someone who never applied', ok(null), 'none', 'Apply to become an organizer'],
    ['an organizer pending review', ok({ ...approvedProfile, verification_status: 'pending' }), 'pending', 'still being reviewed'],
    ['a rejected applicant', ok({ ...approvedProfile, verification_status: 'rejected' }), 'rejected', 'not approved'],
  ])('returns 403 for %s, without reading any events', async (_label, profile, verificationStatus, message) => {
    const { calls, rpc } = signIn({ profile });
    const res = await get();
    expect(res.status).toBe(403);
    const body = await res.json();
    expect(body.verificationStatus).toBe(verificationStatus);
    expect(body.error).toContain(message);
    expect(calls.events).toBeUndefined();
    expect(rpc).not.toHaveBeenCalled();
  });

  it('returns 401 when not logged in', async () => {
    vi.mocked(requireUser).mockResolvedValue(Response.json({ error: 'Please log in to continue.' }, { status: 401 }));
    expect((await get()).status).toBe(401);
  });

  it.each([
    ['the organizer profile', { profile: failed('db down: secret') }],
    ['the hosted events', { hosted: failed('db down: secret') }],
    ['the submitted events', { submitted: failed('db down: secret') }],
    ['the verification request', { request: failed('db down: secret') }],
  ])('returns 500 without the database message when loading %s fails', async (_label, results) => {
    signIn(results);
    const res = await get();
    expect(res.status).toBe(500);
    expect(JSON.stringify(await res.json())).not.toContain('secret');
  });
});

describe('splitByTime', () => {
  const event = (id: string, startsAt: string | null, endsAt: string | null = null): Event => ({
    id, title: id, description: null, location: null, startsAt, endsAt, organizer: null, verified: true,
    price: 'Free', ages: null, accessibility: null, transportation: null, imageUrl: null,
    registrationUrl: null, latitude: null, longitude: null,
  });
  const ids = (events: Event[]) => events.map((e) => e.id);

  it('keeps an event upcoming until it ends', () => {
    const { upcomingEvents, pastEvents } = splitByTime(
      [event('ongoing', '2026-12-07T15:00:00Z', '2026-12-07T19:00:00Z'), event('ended', '2026-12-07T10:00:00Z', '2026-12-07T12:00:00Z')],
      NOW,
    );
    expect(ids(upcomingEvents)).toEqual(['ongoing']);
    expect(ids(pastEvents)).toEqual(['ended']);
  });

  it('uses the start time when there is no end time', () => {
    const { upcomingEvents, pastEvents } = splitByTime([event('later', '2026-12-07T18:00:00Z'), event('earlier', '2026-12-07T16:00:00Z')], NOW);
    expect(ids(upcomingEvents)).toEqual(['later']);
    expect(ids(pastEvents)).toEqual(['earlier']);
  });

  it('counts an event ending exactly now as upcoming', () => {
    expect(ids(splitByTime([event('now', '2026-12-07T15:00:00Z', NOW.toISOString())], NOW).upcomingEvents)).toEqual(['now']);
  });

  it('orders upcoming soonest first and past most recent first', () => {
    const { upcomingEvents, pastEvents } = splitByTime(
      [
        event('dec20', '2026-12-20T00:00:00Z'), event('dec10', '2026-12-10T00:00:00Z'),
        event('nov01', '2026-11-01T00:00:00Z'), event('dec01', '2026-12-01T00:00:00Z'),
      ],
      NOW,
    );
    expect(ids(upcomingEvents)).toEqual(['dec10', 'dec20']);
    expect(ids(pastEvents)).toEqual(['dec01', 'nov01']);
  });

  it('keeps undated events in upcoming, after the dated ones', () => {
    const { upcomingEvents, pastEvents } = splitByTime([event('tba', null), event('dec10', '2026-12-10T00:00:00Z')], NOW);
    expect(ids(upcomingEvents)).toEqual(['dec10', 'tba']);
    expect(pastEvents).toEqual([]);
  });
});
