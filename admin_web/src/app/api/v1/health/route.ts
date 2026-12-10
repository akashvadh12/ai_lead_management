import { NextResponse } from 'next/server';

export async function GET() {
  return NextResponse.json({
    ok: true,
    data: {
      status: 'healthy',
      service: 'resiliencesoft-api-v1',
      timestamp: new Date().toISOString(),
    },
    meta: { requestId: crypto.randomUUID() },
  });
}
