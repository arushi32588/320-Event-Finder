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

describe('Registration links', { skip }, () => {
  const state = emptyState();

  let owner;
  let otherUser;
  let event;

  before(async () => {
    owner = await addSignedInUser(state, 'Event Owner');
    otherUser = await addSignedInUser(state, 'Other User');

    event = await addEvent(state, {
      submitted_by_user_id: owner.user.id,
      approval_status: 'approved'
    });
  });

  after(async () => {
    await cleanup(state);
  });

  test('stores a valid registration link', async () => {
    const url = 'https://example.com/register';

    const updated = saved(
      await db.from('events')
        .update({ registration_url: url })
        .eq('id', event.id)
        .select()
        .single()
    );

    assert.equal(updated.registration_url, url);
  });

  test('rejects invalid registration links', async () => {
    const invalidUrls = [
      'javascript:alert(1)',
      'https://',
      'https:///register',
      'https://example.com/invalid link',
      ''
    ];

    for (const url of invalidUrls) {
      rejected(
        await db.from('events')
          .update({ registration_url: url })
          .eq('id', event.id),
        '23514'
      );
    }
  });

  test('rejects links longer than 2048 characters', async () => {
    rejected(
      await db.from('events')
        .update({
          registration_url: 'https://example.com/' + 'a'.repeat(2048)
        })
        .eq('id', event.id),
      '22001'
    );
  });

  test('allows the event owner to update the link', async () => {
    const url = 'https://example.com/payment';

    saved(
      await owner.client.rpc('set_event_registration_url', {
        p_event_id: event.id,
        p_url: url
      })
    );

    const updated = saved(
      await db.from('events')
        .select('registration_url')
        .eq('id', event.id)
        .single()
    );

    assert.equal(updated.registration_url, url);
  });

  test('prevents another user from changing the link', async () => {
    rejected(
      await otherUser.client.rpc('set_event_registration_url', {
        p_event_id: event.id,
        p_url: 'https://example.com/unauthorized'
      }),
      'EF403'
    );
  });

  test('allows the owner to remove the registration link', async () => {
    saved(
      await owner.client.rpc('set_event_registration_url', {
        p_event_id: event.id,
        p_url: ''
      })
    );

    const updated = saved(
      await db.from('events')
        .select('registration_url')
        .eq('id', event.id)
        .single()
    );

    assert.equal(updated.registration_url, null);
  });

  test('stores external event redirect information', async () => {
    const updated = saved(
      await db.from('events')
        .update({
          external_source_name: 'Eventbrite',
          external_source_url: 'https://example.com/external-event'
        })
        .eq('id', event.id)
        .select()
        .single()
    );

    assert.equal(updated.external_source_name, 'Eventbrite');
    assert.equal(
      updated.external_source_url,
      'https://example.com/external-event'
    );
  });
});
