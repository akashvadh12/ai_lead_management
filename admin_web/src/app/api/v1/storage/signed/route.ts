import { NextResponse } from 'next/server';
import { ApiError } from '@/server/http/errors';
import { withApiRoute } from '@/server/http/response';
import { MAX_AUDIO_BYTES } from '@/server/storage/policy';
import {
  downloadStorageObject,
  uploadStorageObject,
  verifyStorageToken,
} from '@/server/storage/gcs';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const OPTIONS = async () =>
  new NextResponse(null, {
    status: 204,
    headers: {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, PUT, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Range',
    },
  });

export const PUT = withApiRoute(async (req) => {
  const token = new URL(req.url).searchParams.get('token') ?? '';
  const payload = verifyStorageToken(token, 'write');

  const raw = Buffer.from(await req.arrayBuffer());
  if (raw.byteLength === 0) {
    throw new ApiError(400, 'VALIDATION_ERROR', 'Audio upload body is empty.');
  }
  if (raw.byteLength > MAX_AUDIO_BYTES) {
    throw new ApiError(413, 'VALIDATION_ERROR', 'Audio recording exceeds the 100 MB limit.');
  }

  const contentType =
    payload.contentType ||
    req.headers.get('content-type')?.split(';')[0]?.trim().toLowerCase() ||
    'application/octet-stream';

  await uploadStorageObject(payload.storagePath, raw, contentType);
  return new NextResponse(null, { status: 200 });
});

export const GET = withApiRoute(async (req) => {
  const token = new URL(req.url).searchParams.get('token') ?? '';
  const payload = verifyStorageToken(token, 'read');

  const { buffer, contentType } = await downloadStorageObject(payload.storagePath);
  const total = buffer.byteLength;
  const resolvedType = contentType || 'application/octet-stream';
  const range = req.headers.get('range');

  if (range && range.startsWith('bytes=')) {
    const [startStr, endStr] = range.slice('bytes='.length).split('-');
    const start = startStr ? Math.max(0, Number.parseInt(startStr, 10)) : 0;
    const end = endStr ? Math.min(total - 1, Number.parseInt(endStr, 10)) : total - 1;
    if (!Number.isNaN(start) && !Number.isNaN(end) && start <= end && start < total) {
      const slice = buffer.subarray(start, end + 1);
      return new NextResponse(new Uint8Array(slice), {
        status: 206,
        headers: {
          'Content-Type': resolvedType,
          'Content-Length': String(slice.byteLength),
          'Content-Range': `bytes ${start}-${end}/${total}`,
          'Accept-Ranges': 'bytes',
          'Cache-Control': 'private, max-age=300',
        },
      });
    }
  }

  return new NextResponse(new Uint8Array(buffer), {
    status: 200,
    headers: {
      'Content-Type': resolvedType,
      'Content-Length': String(total),
      'Accept-Ranges': 'bytes',
      'Cache-Control': 'private, max-age=300',
    },
  });
});
