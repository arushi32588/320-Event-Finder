import { handleListReports } from '@/lib/reports';

export const dynamic = 'force-dynamic';

// GET /api/admin/user-reports?status=pending|resolved|dismissed|all -> { reports }
export async function GET(request: Request) {
  return handleListReports(request);
}
