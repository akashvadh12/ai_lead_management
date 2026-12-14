/**
 * Outbound email (pure config + fetch). Provider: Resend (https://resend.com),
 * enabled when RESEND_API_KEY and EMAIL_FROM are set. Without them, sends fall
 * back to in-app notifications only (always created), so the feature works in
 * every environment.
 */

export interface EmailAttachment {
  filename: string;
  /** Base64-encoded file content. */
  content: string;
  contentType?: string;
}

export interface EmailMessage {
  to: string | string[];
  subject: string;
  text: string;
  html?: string;
  replyTo?: string;
  attachments?: EmailAttachment[];
}

export interface EmailConfig {
  provider: 'resend' | 'none';
  apiKey: string;
  from: string;
}

export function getEmailConfig(env: Record<string, string | undefined> = process.env): EmailConfig {
  const apiKey = (env.RESEND_API_KEY || '').trim();
  const from = (env.EMAIL_FROM || '').trim();
  if (apiKey && from) return { provider: 'resend', apiKey, from };
  return { provider: 'none', apiKey: '', from: '' };
}

export function isEmailConfigured(env?: Record<string, string | undefined>): boolean {
  return getEmailConfig(env).provider !== 'none';
}

export function buildResendPayload(cfg: EmailConfig, msg: EmailMessage) {
  return {
    from: cfg.from,
    to: Array.isArray(msg.to) ? msg.to : [msg.to],
    subject: msg.subject.slice(0, 250),
    text: msg.text,
    ...(msg.html ? { html: msg.html } : {}),
    ...(msg.replyTo ? { reply_to: msg.replyTo } : {}),
    ...(msg.attachments?.length
      ? { attachments: msg.attachments.map((a) => ({ filename: a.filename, content: a.content, ...(a.contentType ? { content_type: a.contentType } : {}) })) }
      : {}),
  };
}

export async function sendEmail(
  msg: EmailMessage,
  cfg: EmailConfig = getEmailConfig(),
  fetchImpl: typeof fetch = fetch,
): Promise<{ ok: boolean; id?: string; error?: string }> {
  if (cfg.provider === 'none') return { ok: false, error: 'Email provider not configured.' };
  try {
    const res = await fetchImpl('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${cfg.apiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(buildResendPayload(cfg, msg)),
      signal: AbortSignal.timeout(msg.attachments?.length ? 45_000 : 20_000),
    });
    const json = (await res.json().catch(() => ({}))) as { id?: string; message?: string };
    if (!res.ok) return { ok: false, error: json.message || `Email HTTP ${res.status}` };
    return { ok: true, id: json.id };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Email send failed.' };
  }
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const isValidEmail = (s: string) => EMAIL_RE.test(s.trim());
