/**
 * Feature flag for the page-document PDF engine (editable PDFs, step 1).
 * On when NEXT_PUBLIC_PDF_PAGE_DOC=1, or per browser with
 * `localStorage.setItem('briefly_pdf_engine', 'pagedoc')`. Off by default.
 */
export function isPageDocPdfEnabled(): boolean {
  if (process.env.NEXT_PUBLIC_PDF_PAGE_DOC === '1') return true;
  try {
    return typeof window !== 'undefined' && window.localStorage.getItem('briefly_pdf_engine') === 'pagedoc';
  } catch {
    return false;
  }
}
