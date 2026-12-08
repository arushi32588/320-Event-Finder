import { getOrganizationProfile } from '@/lib/organization-profile';
import { requireUser, serverError } from '@/lib/session';

export const dynamic = 'force-dynamic';

// GET /api/organizer/profile -> { organization, upcomingEvents, pastEvents, submittedEvents }
// for a verified organizer. 403 { error, verificationStatus } for anyone else,
// with verificationStatus 'none', 'pending' or 'rejected'.
export async function GET(request: Request) {
  const session = await requireUser(request);
  if (session instanceof Response) return session;

  try {
    const result = await getOrganizationProfile(session.supabase, session.user, new Date());
    if ('status' in result) {
      return Response.json({ error: result.error, verificationStatus: result.verificationStatus }, { status: result.status });
    }
    return Response.json(result);
  } catch (error) {
    console.error(error);
    return serverError('Could not load your organization profile. Please try again.');
  }
}
