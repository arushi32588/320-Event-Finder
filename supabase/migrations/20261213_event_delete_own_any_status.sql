-- Submitters can delete their own event at any approval status, including
-- after it has been approved (replaces events_delete_own_unapproved).
-- Related RSVPs, saves, reviews, chats, gallery rows and reports cascade.
DROP POLICY IF EXISTS events_delete_own_unapproved ON public.events;
DROP POLICY IF EXISTS events_delete_own ON public.events;
CREATE POLICY events_delete_own ON public.events
  FOR DELETE TO authenticated
  USING (
    submitted_by_user_id = (SELECT auth.uid())
    AND source = 'user_submission'
  );
