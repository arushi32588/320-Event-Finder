import type { SupabaseClient, User } from '@supabase/supabase-js';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { GET as getConversationRoute } from '@/app/api/conversations/[id]/route';
import { POST as postMessageRoute } from '@/app/api/conversations/[id]/messages/route';
import { POST as openConversationRoute } from '@/app/api/events/[id]/conversations/route';
import { GET as listConversationsRoute } from '@/app/api/me/conversations/route';
import {
  ChatError,
  getConversation,
  listConversations,
  openEventConversation,
  sendMessage,
} from '@/lib/messages';
import { requireUser } from '@/lib/session';
import { fakeSupabase } from './helpers/fake-supabase';

vi.mock('@/lib/session', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/session')>()),
  requireUser: vi.fn(),
}));

type Result = { data: unknown; error: { message: string } | null };
const ok = (data: unknown): Result => ({ data, error: null });

function client(tables: Record<string, Result>, rpcs: Record<string, Result> = {}) {
  const fakes = Object.fromEntries(Object.entries(tables).map(([t, r]) => [t, fakeSupabase(r)]));
  const rpc = (name: string) => {
    const result = Promise.resolve(rpcs[name] ?? ok([]));
    return Object.assign(result, { single: () => result });
  };
  return { from: (t: string) => fakes[t].client.from(t), rpc } as unknown as SupabaseClient;
}

const user = (id: string) => ({ id, email: `${id}@umass.edu`, user_metadata: {} }) as unknown as User;
const event = (organizerUserId: string, id = 7) =>
  ok({
    id,
    title: 'Hack Night',
    start_time: '2027-01-01T00:00:00Z',
    organizer_profiles: { user_id: organizerUserId },
  });
const going = ok({ status: 'going' });
const row = (id: number, body: string, senderId = 'u1', isOrganizer = false) => ({
  id,
  sender_id: senderId,
  sender_name: isOrganizer ? 'Olive' : 'Sam',
  sender_is_organizer: isOrganizer,
  body,
  sent_at: `2026-11-22T10:0${id}:00Z`,
});

const rejects = (promise: Promise<unknown>, status: number) =>
  promise.then(
    () => {
      throw new Error('should have thrown');
    },
    (e) => {
      expect(e).toBeInstanceOf(ChatError);
      expect((e as ChatError).status).toBe(status);
      return e as ChatError;
    },
  );

const params = (id: string) => ({ params: Promise.resolve({ id }) });

beforeEach(() => {
  vi.resetAllMocks();
  vi.spyOn(console, 'error').mockImplementation(() => {});
});
afterEach(() => vi.restoreAllMocks());

describe('group chat messages', () => {
  it('lets an RSVPed attendee send and read messages, oldest first', async () => {
    const db = client(
      { events: event('org-1', 11), rsvps: going },
      {
        send_event_message: ok(row(1, 'hello')),
        event_chat_messages: ok([row(1, 'hello'), row(2, 'second')]),
      },
    );
    const sent = await sendMessage(db, user('u1'), '11', '  hello  ');
    expect(sent).toMatchObject({
      body: 'hello',
      mine: true,
      sender: { id: 'u1', name: 'Sam', isOrganizer: false },
    });

    const { conversation, messages } = await getConversation(db, user('u1'), '11');
    expect(messages.map((m) => m.body)).toEqual(['hello', 'second']);
    expect(conversation).toMatchObject({
      kind: 'group',
      title: 'Hack Night',
      lastMessage: { body: 'second' },
    });
  });

  it('returns an empty messages list for a chat with no messages yet', async () => {
    const db = client(
      { events: event('org-1', 11), rsvps: going },
      { event_chat_messages: ok([]) },
    );
    const { conversation, messages } = await getConversation(db, user('u1'), '11');
    expect(messages).toEqual([]);
    expect(conversation.lastMessage).toBeNull();
  });

  it('marks organizer messages and sets mine per viewer', async () => {
    const viewer = client(
      { events: event('org-1', 12), rsvps: going },
      { event_chat_messages: ok([row(1, 'welcome', 'org-1', true)]) },
    );
    const { messages } = await getConversation(viewer, user('u2'), '12');
    expect(messages[0]).toMatchObject({ mine: false, sender: { isOrganizer: true } });
  });

  it('rejects empty and too-long bodies with a body field error', async () => {
    const db = client({ events: event('org-1'), rsvps: going });
    expect((await rejects(sendMessage(db, user('u1'), '7', '   '), 400)).fields).toHaveProperty(
      'body',
    );
    await rejects(sendMessage(db, user('u1'), '7', 'x'.repeat(2001)), 400);
    await rejects(sendMessage(db, user('u1'), '7', 42), 400);
  });

  it('returns 404 for non-members, unknown or invalid conversations', async () => {
    await rejects(
      getConversation(client({ events: event('org-1'), rsvps: ok(null) }), user('u1'), '7'),
      404,
    );
    await rejects(
      getConversation(client({ events: ok(null), rsvps: going }), user('u1'), '7'),
      404,
    );
    await rejects(
      getConversation(client({ events: event('org-1'), rsvps: going }), user('u1'), 'abc'),
      404,
    );
    await rejects(
      sendMessage(client({ events: event('org-1'), rsvps: ok(null) }), user('u1'), '7', 'hi'),
      404,
    );
  });

  it('opens a group chat for members only, and only kind "group"', async () => {
    const db = client({ events: event('org-1'), rsvps: going });
    expect(await openEventConversation(db, user('u1'), '7', 'group')).toMatchObject({
      id: '7',
      kind: 'group',
    });
    await rejects(
      openEventConversation(
        client({ events: event('org-1'), rsvps: ok(null) }),
        user('u1'),
        '7',
        'group',
      ),
      403,
    );
    await rejects(openEventConversation(db, user('u1'), '7', 'direct'), 400);
    await rejects(
      openEventConversation(client({ events: ok(null), rsvps: going }), user('u1'), '7', 'group'),
      404,
    );
  });

  it('lists RSVPed and organized events without duplicates', async () => {
    const eventRow = { id: 21, title: 'A', start_time: null, organizer_profiles: null };
    const db = client({
      rsvps: ok([{ events: eventRow }]),
      events: ok([eventRow, { ...eventRow, id: 22, title: 'B' }]),
    });
    const list = await listConversations(db, user('u1'));
    expect(list.map((c) => c.id).sort()).toEqual(['21', '22']);
  });
});

describe('chat routes require login', () => {
  it('returns 401 when logged out', async () => {
    vi.mocked(requireUser).mockResolvedValue(
      Response.json({ error: 'Please log in to continue.' }, { status: 401 }),
    );
    expect((await listConversationsRoute(new Request('http://localhost/api/me/conversations'))).status).toBe(
      401,
    );
    expect(
      (await getConversationRoute(new Request('http://localhost/api/conversations/7'), params('7')))
        .status,
    ).toBe(401);
    expect(
      (
        await postMessageRoute(
          new Request('http://localhost/api/conversations/7/messages', {
            method: 'POST',
            body: JSON.stringify({ body: 'hi' }),
          }),
          params('7'),
        )
      ).status,
    ).toBe(401);
    expect(
      (
        await openConversationRoute(
          new Request('http://localhost/api/events/7/conversations', {
            method: 'POST',
            body: JSON.stringify({ kind: 'group' }),
          }),
          params('7'),
        )
      ).status,
    ).toBe(401);
  });
});
