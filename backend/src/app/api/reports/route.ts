import { handleSubmitReport } from '@/lib/reports';

export const dynamic = 'force-dynamic';

// POST /api/reports { eventId, category, details? } -> 201 { report }
export async function POST(request: Request) {
  return handleSubmitReport(request);
}
