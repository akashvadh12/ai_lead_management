export type MobilePlatform = 'android' | 'ios';

export interface MobileVersionRecord {
  id: string;
  version: string;
  androidEnabled: boolean;
  iosEnabled: boolean;
  releaseNotes: string;
  forceUpdate: boolean;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface MobileUpdateCheckResult {
  updateAvailable: boolean;
  forceUpdate: boolean;
  currentVersion: string;
  latestVersion: string;
  releaseNotes: string;
  storeUrl: string;
}

export const VERSION_REGEX = /^[vV]*\d+\.\d+\.\d+(?:\+\d+)?$/;

export function normalizeVersionString(raw: string): string {
  return raw.trim().replace(/^[vV]+/, '');
}

export function parseVersionTuple(raw: string): [number, number, number, number] {
  const normalized = normalizeVersionString(raw);
  const [core = '0.0.0', buildStr] = normalized.split('+');
  const [majorStr = '0', minorStr = '0', patchStr = '0'] = core.split('.');
  const major = Number.parseInt(majorStr, 10) || 0;
  const minor = Number.parseInt(minorStr, 10) || 0;
  const patch = Number.parseInt(patchStr, 10) || 0;
  const build = buildStr ? Number.parseInt(buildStr, 10) || 0 : 0;
  return [major, minor, patch, build];
}

export function compareVersions(a: string, b: string): number {
  const ta = parseVersionTuple(a);
  const tb = parseVersionTuple(b);
  for (let i = 0; i < 4; i++) {
    if (ta[i] !== tb[i]) return ta[i]! - tb[i]!;
  }
  return 0;
}

export function evaluateMobileUpdate(params: {
  platform: MobilePlatform;
  currentVersion: string;
  versions: MobileVersionRecord[];
  androidStoreUrl: string;
  iosStoreUrl: string;
}): MobileUpdateCheckResult {
  const current = normalizeVersionString(params.currentVersion);
  const storeUrl = params.platform === 'android' ? params.androidStoreUrl : params.iosStoreUrl;

  const eligible = params.versions.filter((v) => {
    if (!v.isActive) return false;
    return params.platform === 'android' ? v.androidEnabled : v.iosEnabled;
  });

  const newer = eligible.filter((v) => compareVersions(v.version, current) > 0);
  if (newer.length === 0) {
    return {
      updateAvailable: false,
      forceUpdate: false,
      currentVersion: current,
      latestVersion: current,
      releaseNotes: '',
      storeUrl,
    };
  }

  newer.sort((a, b) => compareVersions(b.version, a.version));
  const latest = newer[0]!;
  const forceUpdate = newer.some((v) => v.forceUpdate);

  return {
    updateAvailable: true,
    forceUpdate,
    currentVersion: current,
    latestVersion: normalizeVersionString(latest.version),
    releaseNotes: latest.releaseNotes,
    storeUrl,
  };
}
