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

describe('Event reports', { skip }, () => {
  const state = emptyState();

  let attendee;
  let organizer;
  let admin;
  let event;
  let report;

  before(async () => {
    attendee = await addSignedInUser(state, 'Report Attendee');
    organizer = await addSignedInUser(state, 'Report Organizer');
    admin = await addSignedInUser(state, 'Report Admin');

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

    event = await addEvent(state, {
      submitted_by_user_id: organizer.user.id,
      approval_status: 'approved'
    });
  });

  after(async () => {
    await cleanup(state);
  });

  test('allows a user to submit an event report', async () => {
    const reports = saved(
      await attendee.client.rpc('submit_event_report', {
        p_event_id: event.id,
        p_category: 'spam',
        p_details: 'This event appears to be spam.'
      })
    );

    assert.equal(reports.length, 1);

    report = reports[0];

    assert.equal(report.event_id, event.id);
    assert.equal(report.category, 'spam');
    assert.equal(report.status, 'pending');

    const stored = saved(
      await db.from('event_reports')
        .select()
        .eq('id', report.id)
        .single()
    );

    assert.equal(stored.reporter_user_id, attendee.user.id);
    assert.equal(stored.status, 'pending');
  });

  test('prevents duplicate pending reports', async () => {
    rejected(
      await attendee.client.rpc('submit_event_report', {
        p_event_id: event.id,
        p_category: 'spam'
      }),
      'EF409'
    );
  });

  test('prevents users from reporting their own events', async () => {
    rejected(
      await organizer.client.rpc('submit_event_report', {
        p_event_id: event.id,
        p_category: 'spam'
      }),
      'EF400'
    );
  });

  test('rejects invalid report categories', async () => {
    rejected(
      await db.from('event_reports').insert({
        event_id: event.id,
        reporter_user_id: admin.user.id,
        category: 'invalid'
      }),
      '23514'
    );
  });

  test('rejects report details longer than 1000 characters', async () => {
    rejected(
      await db.from('event_reports').insert({
        event_id: event.id,
        reporter_user_id: admin.user.id,
        category: 'other',
        details: 'a'.repeat(1001)
      }),
      '23514'
    );
  });

  test('prevents attendees from directly reading reports', async () => {
    const reports = saved(
      await attendee.client.from('event_reports')
        .select()
        .eq('id', report.id)
    );

    assert.equal(reports.length, 0);
  });

  test('prevents organizers from directly reading reports', async () => {
    const reports = saved(
      await organizer.client.from('event_reports')
        .select()
        .eq('id', report.id)
    );

    assert.equal(reports.length, 0);
  });

  test('prevents attendees from listing reports', async () => {
    rejected(
      await attendee.client.rpc('list_event_reports'),
      'EF403'
    );
  });

  test('prevents organizers from listing reports', async () => {
    rejected(
      await organizer.client.rpc('list_event_reports'),
      'EF403'
    );
  });

  test('prevents non-admins from reviewing reports', async () => {
    for (const user of [attendee, organizer]) {
      rejected(
        await user.client.rpc('review_event_report', {
          p_report_id: report.id,
          p_decision: 'resolved'
        }),
        'EF403'
      );
    }
  });

  test('prevents users from directly inserting reports', async () => {
    rejected(
      await attendee.client.from('event_reports').insert({
        event_id: event.id,
        reporter_user_id: organizer.user.id,
        category: 'other'
      }),
      '42501'
    );
  });

  test('prevents users from directly updating reports', async () => {
    const reports = saved(
      await attendee.client.from('event_reports')
        .update({ status: 'resolved' })
        .eq('id', report.id)
        .select()
    );

    assert.equal(reports.length, 0);

    const stored = saved(
      await db.from('event_reports')
        .select('status')
        .eq('id', report.id)
        .single()
    );

    assert.equal(stored.status, 'pending');
  });

  test('allows admins to list pending reports', async () => {
    const reports = saved(
      await admin.client.rpc('list_event_reports', {
        p_status: 'pending'
      })
    );

    assert.ok(reports.some(item => item.id === report.id));
    assert.ok(reports.every(item => item.status === 'pending'));
  });

  test('rejects invalid report review decisions', async () => {
    rejected(
      await admin.client.rpc('review_event_report', {
        p_report_id: report.id,
        p_decision: 'pending'
      }),
      'EF400'
    );
  });

  test('allows admins to resolve reports', async () => {
    const reports = saved(
      await admin.client.rpc('review_event_report', {
        p_report_id: report.id,
        p_decision: 'resolved'
      })
    );

    assert.equal(reports[0].status, 'resolved');

    const stored = saved(
      await db.from('event_reports')
        .select()
        .eq('id', report.id)
        .single()
    );

    assert.equal(stored.status, 'resolved');
    assert.equal(stored.reviewed_by_user_id, admin.user.id);
    assert.ok(stored.reviewed_at);
  });

  test('prevents reviewing an already resolved report', async () => {
    rejected(
      await admin.client.rpc('review_event_report', {
        p_report_id: report.id,
        p_decision: 'dismissed'
      }),
      'EF409'
    );
  });
});
