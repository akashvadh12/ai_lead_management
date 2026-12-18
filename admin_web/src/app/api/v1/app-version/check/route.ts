import { ok, withApiRoute } from '@/server/http/response';
import {
  checkMobileAppUpdate,
  checkMobileVersionQuerySchema,
} from '@/server/services/mobile_versions.service';

export const GET = withApiRoute(async (req, _ctx, requestId) => {
  const { searchParams } = req.nextUrl;
  const parsed = checkMobileVersionQuerySchema.parse({
    platform: searchParams.get('platform') ?? '',
    currentVersion: searchParams.get('currentVersion') ?? '',
  });
  const result = await checkMobileAppUpdate(parsed.platform, parsed.currentVersion);
  return ok(result, { requestId });
});
