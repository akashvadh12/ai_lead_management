import Link from 'next/link';

import { BrandLogo } from '@/components/ui/brand-logo';
import { LEGAL_META, type LegalDocument } from '@/lib/legal/policies';

/** Public editorial layout for Briefly AI legal documents (Privacy Policy & Terms). */
export function LegalDocumentView({ document }: { document: LegalDocument }) {
  const isPrivacy = document.slug === 'privacy-policy';
  const siblingHref = isPrivacy ? '/terms-and-conditions' : '/privacy-policy';
  const siblingLabel = isPrivacy ? 'Terms & Conditions' : 'Privacy Policy';

  return (
    <div className="min-h-screen bg-[var(--bg-ground)] text-[var(--text-primary)]">
      <header className="sticky top-0 z-20 border-b border-[var(--border-subtle)] bg-[var(--bg-ground)]/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-5 py-3.5 sm:px-8">
          <Link href="/login" className="flex items-center gap-3 group">
            <BrandLogo size="sm" decorative />
            <div className="leading-tight">
              <div className="text-sm font-semibold tracking-tight text-[var(--text-primary)] group-hover:opacity-80">
                {LEGAL_META.shortProduct}
              </div>
              <div className="font-mono text-[11px] uppercase tracking-[0.12em] text-[var(--text-muted)]">
                {LEGAL_META.company}
              </div>
            </div>
          </Link>

          <nav aria-label="Legal navigation" className="flex items-center gap-5 text-xs font-medium">
            <Link
              href="/privacy-policy"
              className={
                isPrivacy
                  ? 'text-[var(--text-primary)] underline decoration-[var(--border-strong)] underline-offset-4'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
              }
            >
              Privacy Policy
            </Link>
            <Link
              href="/terms-and-conditions"
              className={
                !isPrivacy
                  ? 'text-[var(--text-primary)] underline decoration-[var(--border-strong)] underline-offset-4'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
              }
            >
              Terms &amp; Conditions
            </Link>
            <Link
              href="/login"
              className="rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-1.5 text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-elevated)]"
            >
              Sign in
            </Link>
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-5 py-10 sm:px-8 sm:py-14">
        <div className="border-b border-[var(--border-subtle)] pb-8">
          <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-[var(--text-muted)]">
            Legal · {LEGAL_META.product}
          </p>
          <h1 className="mt-3 text-3xl font-semibold tracking-[-0.03em] text-[var(--text-primary)] sm:text-4xl">
            {document.title}
          </h1>
          <p className="mt-3 max-w-[65ch] text-base text-[var(--text-secondary)]">{document.subtitle}</p>

          <dl className="mt-6 grid grid-cols-1 gap-4 border-t border-[var(--border-subtle)] pt-5 text-xs sm:grid-cols-3">
            <div>
              <dt className="font-mono uppercase tracking-[0.1em] text-[var(--text-muted)]">Operated By</dt>
              <dd className="mt-1 font-medium text-[var(--text-primary)]">{LEGAL_META.company}</dd>
            </div>
            <div>
              <dt className="font-mono uppercase tracking-[0.1em] text-[var(--text-muted)]">Effective Date</dt>
              <dd className="mt-1 font-mono text-[var(--text-primary)]">{LEGAL_META.effectiveDate}</dd>
            </div>
            <div>
              <dt className="font-mono uppercase tracking-[0.1em] text-[var(--text-muted)]">Contact &amp; Website</dt>
              <dd className="mt-1 flex flex-wrap items-center gap-x-2 text-[var(--text-primary)]">
                <a href={`mailto:${LEGAL_META.email}`} className="underline underline-offset-2 hover:opacity-80">
                  {LEGAL_META.email}
                </a>
                <span aria-hidden="true" className="text-[var(--text-muted)]">
                  ·
                </span>
                <a href={LEGAL_META.website} className="underline underline-offset-2 hover:opacity-80">
                  brieflyai.resiliencesoft.com
                </a>
              </dd>
            </div>
          </dl>
        </div>

        <div className="mt-10 grid grid-cols-1 gap-10 lg:grid-cols-[220px_minmax(0,1fr)]">
          <aside className="hidden lg:block">
            <div className="sticky top-20 space-y-2 border-l border-[var(--border-subtle)] pl-4">
              <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-[var(--text-muted)]">Contents</p>
              <ol className="space-y-1.5 text-xs text-[var(--text-muted)]">
                {document.sections.map((section) => (
                  <li key={section.number}>
                    <a
                      href={`#section-${section.number}`}
                      className="block leading-snug transition-colors hover:text-[var(--text-primary)]"
                    >
                      {section.title}
                    </a>
                  </li>
                ))}
              </ol>
            </div>
          </aside>

          <article className="space-y-8 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 sm:p-10">
            {document.sections.map((section) => (
              <section
                key={section.number}
                id={`section-${section.number}`}
                className="scroll-mt-24 border-b border-[var(--border-subtle)] pb-7 last:border-b-0 last:pb-0"
              >
                <div className="flex items-baseline gap-3">
                  <span className="font-mono text-xs text-[var(--text-muted)]">{section.number}</span>
                  <h2 className="text-lg font-semibold tracking-[-0.015em] text-[var(--text-primary)]">
                    {section.title.replace(/^\d+\.\s*/, '')}
                  </h2>
                </div>

                <div className="mt-3 max-w-[68ch] space-y-3 pl-0 text-[15px] leading-relaxed text-[var(--text-secondary)] sm:pl-7">
                  {section.paragraphs?.map((p, idx) => (
                    <p key={idx}>{p}</p>
                  ))}

                  {section.bullets && section.bullets.length > 0 && (
                    <ul className="list-disc space-y-1.5 pl-5">
                      {section.bullets.map((item, idx) => (
                        <li key={idx}>{item}</li>
                      ))}
                    </ul>
                  )}

                  {section.subsections?.map((sub) => (
                    <div key={sub.label} className="pt-2">
                      <h3 className="text-sm font-semibold text-[var(--text-primary)]">{sub.label}</h3>
                      <ul className="mt-1.5 list-disc space-y-1 pl-5">
                        {sub.items.map((item, idx) => (
                          <li key={idx}>{item}</li>
                        ))}
                      </ul>
                    </div>
                  ))}

                  {section.afterParagraphs?.map((p, idx) => (
                    <p key={idx}>{p}</p>
                  ))}
                </div>
              </section>
            ))}

            <footer className="border-t border-[var(--border-subtle)] pt-6 text-sm text-[var(--text-muted)]">
              <p className="font-medium text-[var(--text-primary)]">{document.acknowledgement}</p>
              <p className="mt-2 text-xs">
                Also see our{' '}
                <Link href={siblingHref} className="underline underline-offset-2 hover:text-[var(--text-primary)]">
                  {siblingLabel}
                </Link>
                .
              </p>
            </footer>
          </article>
        </div>
      </main>
    </div>
  );
}
