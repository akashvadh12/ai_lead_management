import test from "node:test";
import assert from "node:assert/strict";
import { assertSafeExternalUrl, isPrivateOrReservedIp } from "../lib/ssrf";

test("isPrivateOrReservedIp identifies IPv4 and IPv6 internal ranges", () => {
  assert.equal(isPrivateOrReservedIp("127.0.0.1"), true);
  assert.equal(isPrivateOrReservedIp("10.0.0.5"), true);
  assert.equal(isPrivateOrReservedIp("172.16.10.2"), true);
  assert.equal(isPrivateOrReservedIp("192.168.1.1"), true);
  assert.equal(isPrivateOrReservedIp("169.254.169.254"), true);
  assert.equal(isPrivateOrReservedIp("100.64.0.1"), true);
  assert.equal(isPrivateOrReservedIp("::1"), true);
  assert.equal(isPrivateOrReservedIp("fe80::1"), true);
  assert.equal(isPrivateOrReservedIp("fc00::1"), true);
  assert.equal(isPrivateOrReservedIp("::ffff:169.254.169.254"), true);
  assert.equal(isPrivateOrReservedIp("8.8.8.8"), false);
  assert.equal(isPrivateOrReservedIp("2606:4700:4700::1111"), false);
});

test("assertSafeExternalUrl rejects non-HTTPS, credentials, and private/loopback targets", async () => {
  await assert.rejects(() => assertSafeExternalUrl("http://api.openai.com/v1"), /HTTPS/);
  await assert.rejects(() => assertSafeExternalUrl("https://user:pass@api.openai.com/v1"), /credentials/);
  await assert.rejects(() => assertSafeExternalUrl("https://169.254.169.254/latest"), /Disallowed/);
  await assert.rejects(() => assertSafeExternalUrl("https://[::1]/v1"), /Disallowed/);
  await assert.rejects(() => assertSafeExternalUrl("https://metadata.google.internal/computeMetadata"), /Disallowed/);
});
