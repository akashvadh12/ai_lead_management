import { lookup } from "node:dns/promises";
import net from "node:net";

function ipv4ToInt(ip: string): number {
  return ip.split(".").reduce((acc, part) => (acc << 8) + Number(part), 0) >>> 0;
}

/** Checks whether an IPv4 or IPv6 literal falls inside a private, loopback, link-local, or reserved block. */
export function isPrivateOrReservedIp(ip: string): boolean {
  const normalized = ip.toLowerCase().trim();
  if (normalized.startsWith("::ffff:")) {
    return isPrivateOrReservedIp(normalized.slice(7));
  }
  const kind = net.isIP(normalized);
  if (kind === 4) {
    const n = ipv4ToInt(normalized);
    const inCidr = (base: string, maskBits: number) => {
      const b = ipv4ToInt(base);
      const mask = maskBits === 0 ? 0 : (~0 << (32 - maskBits)) >>> 0;
      return (n & mask) === (b & mask);
    };
    return (
      inCidr("0.0.0.0", 8) ||
      inCidr("10.0.0.0", 8) ||
      inCidr("100.64.0.0", 10) ||
      inCidr("127.0.0.0", 8) ||
      inCidr("169.254.0.0", 16) ||
      inCidr("172.16.0.0", 12) ||
      inCidr("192.0.0.0", 24) ||
      inCidr("192.168.0.0", 16) ||
      inCidr("224.0.0.0", 4) ||
      inCidr("240.0.0.0", 4)
    );
  }
  if (kind === 6) {
    if (normalized === "::" || normalized === "::1") return true;
    if (normalized.startsWith("fc") || normalized.startsWith("fd")) return true; // ULA fc00::/7
    if (/^fe[89ab]/.test(normalized)) return true; // link-local fe80::/10
    if (normalized.startsWith("ff")) return true; // multicast
    return false;
  }
  return true;
}

/** Validates an external provider URL against SSRF, resolving DNS and rejecting internal IPs. */
export async function assertSafeExternalUrl(
  rawUrl: string,
  opts: { allowLocalhost?: boolean } = {},
): Promise<URL> {
  const parsed = new URL(rawUrl);
  if (parsed.username || parsed.password) {
    throw new Error("URLs with embedded credentials are not allowed.");
  }
  const host = parsed.hostname.replace(/^\[|\]$/g, "").toLowerCase();
  const isLocalHost = host === "localhost" || host === "127.0.0.1" || host === "::1";
  const allowLocal = Boolean(opts.allowLocalhost && isLocalHost);

  if (parsed.protocol !== "https:" && !(allowLocal && parsed.protocol === "http:")) {
    throw new Error("Only HTTPS provider URLs are allowed.");
  }
  if (allowLocal) return parsed;
  if (host === "metadata.google.internal" || host.endsWith(".internal") || host.endsWith(".local")) {
    throw new Error("Disallowed target hostname.");
  }
  if (net.isIP(host)) {
    if (isPrivateOrReservedIp(host)) {
      throw new Error("Disallowed private or reserved IP target.");
    }
    return parsed;
  }
  const records = await lookup(host, { all: true });
  if (!records.length) {
    throw new Error("Unable to resolve provider host.");
  }
  for (const r of records) {
    if (isPrivateOrReservedIp(r.address)) {
      throw new Error(`Provider host resolves to disallowed IP (${r.address}).`);
    }
  }
  return parsed;
}
