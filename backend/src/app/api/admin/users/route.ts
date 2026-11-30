import { requireAdmin } from '@/lib/admin';
import { listAdminUsers, parseRoleFilter } from '@/lib/admin-users';
import { serverError } from '@/lib/session';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  const session = await requireAdmin(request);
  if (session instanceof Response) return session;

  const parsed = parseRoleFilter(new URL(request.url).searchParams);
  if ('error' in parsed) return Response.json({ error: parsed.error }, { status: 400 });

  try {
    const users = await listAdminUsers(session.supabase, parsed.role);
    return users instanceof Response ? users : Response.json({ users });
  } catch (error) {
    console.error(error);
    return serverError('Could not load users. Please try again.');
  }
}
