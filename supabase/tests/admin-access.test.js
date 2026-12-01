import assert from 'node:assert/strict';
import { after, before, describe, test } from 'node:test';
import {
  db,
  skip,
  saved,
  rejected,
  emptyState,
  addSignedInUser,
  cleanup
} from './helpers.js';

describe('Admin user access', { skip }, () => {
  const state = emptyState();

  let attendee;
  let organizer;
  let admin;

  before(async () => {
    attendee = await addSignedInUser(state, 'Test Attendee');
    organizer = await addSignedInUser(state, 'Test Organizer');
    admin = await addSignedInUser(state, 'Test Admin');

    saved(
      await db.from('users')
        .update({ role: 'organizer' })
        .eq('id', organizer.user.id)
    );

    saved(
      await db.from('users')
        .update({ role: 'admin' })
        .eq('id', admin.user.id)
    );
  });

  after(async () => {
    await cleanup(state);
  });

  test('allows users to read their own profile', async () => {
    const user = saved(
      await attendee.client.from('users')
        .select()
        .eq('id', attendee.user.id)
        .single()
    );

    assert.equal(user.id, attendee.user.id);
  });

  test('prevents attendees from reading other user profiles', async () => {
    const users = saved(
      await attendee.client.from('users')
        .select()
        .eq('id', organizer.user.id)
    );

    assert.equal(users.length, 0);
  });

  test('prevents organizers from reading other user profiles', async () => {
    const users = saved(
      await organizer.client.from('users')
        .select()
        .eq('id', attendee.user.id)
    );

    assert.equal(users.length, 0);
  });

  test('allows users to update their own name', async () => {
    const user = saved(
      await attendee.client.from('users')
        .update({ name: 'Updated Attendee' })
        .eq('id', attendee.user.id)
        .select()
        .single()
    );

    assert.equal(user.name, 'Updated Attendee');
  });

  test('prevents users from promoting themselves to admin', async () => {
    rejected(
      await attendee.client.from('users')
        .update({ role: 'admin' })
        .eq('id', attendee.user.id),
      '42501'
    );
  });

  test('prevents users from changing another user profile', async () => {
    const users = saved(
      await attendee.client.from('users')
        .update({ name: 'Unauthorized Change' })
        .eq('id', organizer.user.id)
        .select()
    );

    assert.equal(users.length, 0);

    const organizerProfile = saved(
      await db.from('users')
        .select('name')
        .eq('id', organizer.user.id)
        .single()
    );

    assert.equal(organizerProfile.name, 'Test Organizer');
  });

  test('prevents attendees from calling the admin users function', async () => {
    rejected(
      await attendee.client.rpc('list_admin_users'),
      'EF403'
    );
  });

  test('prevents organizers from calling the admin users function', async () => {
    rejected(
      await organizer.client.rpc('list_admin_users'),
      'EF403'
    );
  });

  test('allows admins to access other user profiles', async () => {
    const user = saved(
      await admin.client.from('users')
        .select()
        .eq('id', attendee.user.id)
        .single()
    );

    assert.equal(user.id, attendee.user.id);
  });

  test('allows admins to list users', async () => {
    const users = saved(
      await admin.client.rpc('list_admin_users')
    );

    assert.ok(users.some(user => user.id === attendee.user.id));
    assert.ok(users.some(user => user.id === organizer.user.id));
    assert.ok(users.some(user => user.id === admin.user.id));
  });

  test('allows admins to filter users by role', async () => {
    const users = saved(
      await admin.client.rpc('list_admin_users', {
        p_role: 'organizer'
      })
    );

    assert.ok(users.some(user => user.id === organizer.user.id));
    assert.ok(users.every(user => user.role === 'organizer'));
  });
});
