import assert from 'node:assert/strict';
import { after, before, describe, test } from 'node:test';
import {
  db,
  skip,
  saved,
  rejected,
  emptyState,
  addSignedInUser,
  addEvent,
  cleanup
} from './helpers.js';

describe('Group chat', { skip }, () => {
  const state = emptyState();

  let attendee;
  let organizer;
  let outsider;
  let event;
  let conversation;

  before(async () => {
    attendee = await addSignedInUser(state, 'Chat Attendee');
    organizer = await addSignedInUser(state, 'Chat Organizer');
    outsider = await addSignedInUser(state, 'Chat Outsider');

    const profile = saved(
      await db.from('organizer_profiles')
        .insert({
          user_id: organizer.user.id,
          organization_name: 'Campus Events',
          verification_status: 'approved'
        })
        .select()
        .single()
    );

    event = await addEvent(state, {
      submitted_by_user_id: organizer.user.id,
      organizer_profile_id: profile.id,
      approval_status: 'approved'
    });

    saved(
      await db.from('rsvps').insert({
        user_id: attendee.user.id,
        event_id: event.id,
        status: 'going'
      })
    );

    conversation = saved(
      await db.from('conversations')
        .insert({
          event_id: event.id,
          organizer_profile_id: profile.id,
          kind: 'group'
        })
        .select()
        .single()
    );
  });

  after(async () => {
    await cleanup(state);
  });

  test('prevents duplicate group conversations', async () => {
    rejected(
      await db.from('conversations').insert({
        event_id: event.id,
        kind: 'group'
      }),
      '23505'
    );
  });

  test('rejects invalid conversation kinds', async () => {
    rejected(
      await db.from('conversations').insert({
        event_id: event.id,
        kind: 'invalid'
      }),
      '23514'
    );
  });

  test('allows an attendee with a going RSVP to send a message', async () => {
    const messages = saved(
      await attendee.client.rpc('send_event_message', {
        p_event_id: event.id,
        p_body: 'Looking forward to this event!'
      })
    );

    assert.equal(messages.length, 1);
    assert.equal(messages[0].sender_id, attendee.user.id);
    assert.equal(messages[0].body, 'Looking forward to this event!');

    const stored = saved(
      await db.from('messages')
        .select()
        .eq('id', messages[0].id)
        .single()
    );

    assert.equal(stored.conversation_id, conversation.id);
    assert.equal(stored.sender_user_id, attendee.user.id);
    assert.equal(stored.body, messages[0].body);
    assert.ok(stored.created_at);
  });

  test('allows the event organizer to send a message', async () => {
    const messages = saved(
      await organizer.client.rpc('send_event_message', {
        p_event_id: event.id,
        p_body: 'Welcome everyone!'
      })
    );

    assert.equal(messages.length, 1);
    assert.equal(messages[0].sender_id, organizer.user.id);
    assert.equal(messages[0].sender_is_organizer, true);
  });

  test('prevents outsiders from sending messages', async () => {
    rejected(
      await outsider.client.rpc('send_event_message', {
        p_event_id: event.id,
        p_body: 'Unauthorized message'
      }),
      'EF404'
    );
  });

  test('rejects empty and oversized messages', async () => {
    for (const body of ['', '   ', 'a'.repeat(2001)]) {
      rejected(
        await attendee.client.rpc('send_event_message', {
          p_event_id: event.id,
          p_body: body
        }),
        'EF400'
      );
    }
  });

  test('enforces message constraints on direct database inserts', async () => {
    for (const body of ['', '   ', 'a'.repeat(2001)]) {
      rejected(
        await db.from('messages').insert({
          conversation_id: conversation.id,
          sender_user_id: attendee.user.id,
          body
        }),
        '23514'
      );
    }
  });

  test('allows members to read persisted messages', async () => {
    const messages = saved(
      await attendee.client.from('messages')
        .select()
        .eq('conversation_id', conversation.id)
    );

    assert.ok(messages.length >= 2);
  });

  test('prevents outsiders from reading messages', async () => {
    const messages = saved(
      await outsider.client.from('messages')
        .select()
        .eq('conversation_id', conversation.id)
    );

    assert.equal(messages.length, 0);
  });

  test('prevents outsiders from reading conversations', async () => {
    const conversations = saved(
      await outsider.client.from('conversations')
        .select()
        .eq('id', conversation.id)
    );

    assert.equal(conversations.length, 0);
  });

  test('prevents direct message inserts by authenticated users', async () => {
    rejected(
      await attendee.client.from('messages').insert({
        conversation_id: conversation.id,
        sender_user_id: organizer.user.id,
        body: 'Spoofed message'
      }),
      '42501'
    );
  });

  test('removes chat access when an attendee changes their RSVP', async () => {
    saved(
      await attendee.client.from('rsvps')
        .update({ status: 'not_going' })
        .eq('event_id', event.id)
        .eq('user_id', attendee.user.id)
        .select()
        .single()
    );

    const messages = saved(
      await attendee.client.from('messages')
        .select()
        .eq('conversation_id', conversation.id)
    );

    assert.equal(messages.length, 0);

    rejected(
      await attendee.client.rpc('send_event_message', {
        p_event_id: event.id,
        p_body: 'No longer attending'
      }),
      'EF404'
    );
  });
});
