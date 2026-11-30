import { handleReviewReport } from '@/lib/reports';

export const dynamic = 'force-dynamic';

// POST /api/admin/user-reports/:id/dismiss -> { report }
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return handleReviewReport(request, id, 'dismissed');
}
