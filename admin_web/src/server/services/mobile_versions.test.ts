import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  compareVersions,
  evaluateMobileUpdate,
  normalizeVersionString,
  parseVersionTuple,
  type MobileVersionRecord,
} from './mobile_versions.logic.ts';

const ANDROID_URL = 'https://play.google.com/store/apps/details?id=com.resiliencesoft.briefly_ai';
const IOS_URL = 'https://apps.apple.com/app/id123456789';

function makeRecord(overrides: Partial<MobileVersionRecord> & { version: string }): MobileVersionRecord {
  return {
    id: overrides.id ?? '00000000-0000-4000-8000-000000000001',
    version: overrides.version,
    androidEnabled: overrides.androidEnabled ?? true,
    iosEnabled: overrides.iosEnabled ?? true,
    releaseNotes: overrides.releaseNotes ?? '',
    forceUpdate: overrides.forceUpdate ?? false,
    isActive: overrides.isActive ?? true,
    createdAt: overrides.createdAt ?? '2026-12-18T00:00:00Z',
    updatedAt: overrides.updatedAt ?? '2026-12-18T00:00:00Z',
  };
}

describe('mobile_versions.logic', () => {
  it('normalizes version strings by stripping leading v/V prefixes and whitespace', () => {
    assert.equal(normalizeVersionString('  v1.0.1+24  '), '1.0.1+24');
    assert.equal(normalizeVersionString('vv1.0.1+24'), '1.0.1+24');
    assert.equal(normalizeVersionString('V2.3.4'), '2.3.4');
    assert.equal(normalizeVersionString('1.0.0'), '1.0.0');
  });

  it('parses and compares semantic versions with optional build numbers', () => {
    assert.deepEqual(parseVersionTuple('1.2.3+45'), [1, 2, 3, 45]);
    assert.deepEqual(parseVersionTuple('1.2.3'), [1, 2, 3, 0]);

    assert.ok(compareVersions('1.0.0+1', '1.0.0+2') < 0);
    assert.ok(compareVersions('1.0.0+20', '1.0.1+1') < 0);
    assert.ok(compareVersions('1.0.1+9', '1.0.1+24') < 0);
    assert.ok(compareVersions('1.0.1+24', '1.1.0+1') < 0);
    assert.ok(compareVersions('2.0.0', '1.9.9+99') > 0);
    assert.equal(compareVersions('v1.0.0+1', '1.0.0+1'), 0);
  });

  it('returns updateAvailable=false when user is on latest or newer version', () => {
    const versions = [
      makeRecord({ version: '1.0.0+1', releaseNotes: 'Initial' }),
      makeRecord({ version: '1.0.1+5', releaseNotes: 'Bug fixes' }),
    ];

    const same = evaluateMobileUpdate({
      platform: 'android',
      currentVersion: '1.0.1+5',
      versions,
      androidStoreUrl: ANDROID_URL,
      iosStoreUrl: IOS_URL,
    });
    assert.equal(same.updateAvailable, false);
    assert.equal(same.forceUpdate, false);

    const ahead = evaluateMobileUpdate({
      platform: 'android',
      currentVersion: '1.0.2+1',
      versions,
      androidStoreUrl: ANDROID_URL,
      iosStoreUrl: IOS_URL,
    });
    assert.equal(ahead.updateAvailable, false);
    assert.equal(ahead.forceUpdate, false);
  });

  it('returns optional update when newer active version exists without forceUpdate', () => {
    const versions = [
      makeRecord({ version: '1.0.0+1', forceUpdate: true, releaseNotes: 'Old forced' }),
      makeRecord({ version: '1.0.1+23', forceUpdate: false, releaseNotes: 'Rate us' }),
      makeRecord({ version: '1.0.1+24', forceUpdate: false, releaseNotes: 'Added tutorials' }),
    ];

    const res = evaluateMobileUpdate({
      platform: 'android',
      currentVersion: '1.0.0+1',
      versions,
      androidStoreUrl: ANDROID_URL,
      iosStoreUrl: IOS_URL,
    });
    assert.equal(res.updateAvailable, true);
    assert.equal(res.forceUpdate, false);
    assert.equal(res.latestVersion, '1.0.1+24');
    assert.equal(res.releaseNotes, 'Added tutorials');
    assert.equal(res.storeUrl, ANDROID_URL);
  });

  it('enforces forceUpdate if any intermediate active version above currentVersion is forced', () => {
    const versions = [
      makeRecord({ version: '1.0.0+5', forceUpdate: true, releaseNotes: 'Critical security fix' }),
      makeRecord({ version: '1.0.1+7', forceUpdate: false, releaseNotes: 'UI polish' }),
    ];

    const res = evaluateMobileUpdate({
      platform: 'android',
      currentVersion: '1.0.0+4',
      versions,
      androidStoreUrl: ANDROID_URL,
      iosStoreUrl: IOS_URL,
    });
    assert.equal(res.updateAvailable, true);
    assert.equal(res.forceUpdate, true);
    assert.equal(res.latestVersion, '1.0.1+7');
    assert.equal(res.releaseNotes, 'UI polish');
  });

  it('ignores inactive releases and releases disabled for the target platform', () => {
    const versions = [
      makeRecord({ version: '1.0.1+24', androidEnabled: true, iosEnabled: false, forceUpdate: true }),
      makeRecord({ version: '1.0.2+1', isActive: false, androidEnabled: true, iosEnabled: true, forceUpdate: true }),
    ];

    const iosRes = evaluateMobileUpdate({
      platform: 'ios',
      currentVersion: '1.0.0+1',
      versions,
      androidStoreUrl: ANDROID_URL,
      iosStoreUrl: IOS_URL,
    });
    assert.equal(iosRes.updateAvailable, false);
    assert.equal(iosRes.forceUpdate, false);
    assert.equal(iosRes.storeUrl, IOS_URL);

    const androidRes = evaluateMobileUpdate({
      platform: 'android',
      currentVersion: '1.0.0+1',
      versions,
      androidStoreUrl: ANDROID_URL,
      iosStoreUrl: IOS_URL,
    });
    assert.equal(androidRes.updateAvailable, true);
    assert.equal(androidRes.forceUpdate, true);
    assert.equal(androidRes.latestVersion, '1.0.1+24');
  });
});
