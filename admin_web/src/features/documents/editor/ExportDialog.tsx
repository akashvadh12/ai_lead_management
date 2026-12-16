'use client';

import { Loader2, Printer } from 'lucide-react';
import { useState } from 'react';

import { Button } from '@/components/ui/button';
import { Modal } from '@/components/ui/modal';
import { ToggleSwitch } from '@/components/ui/switch';

/**
 * Asked when exporting a document that carries a transcript. Transcripts are never in the preview;
 * this switch (off every time the dialog opens) is the only way to put one in the PDF.
 * Mount only while open.
 */
export function ExportDialog({ open, onClose, onExport, exporting }: { open: boolean; onClose: () => void; onExport: (includeTranscripts: boolean) => void; exporting: boolean }) {
  const [include, setInclude] = useState(false);
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Export PDF"
      maxWidth="max-w-md"
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="solid" disabled={exporting} onClick={() => onExport(include)} data-testid="export-confirm">
            {exporting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Printer className="h-3.5 w-3.5" />} Export PDF
          </Button>
        </>
      }
    >
      <div className="flex items-start justify-between gap-4">
        <div>
          <div className="text-sm font-medium text-[var(--text-primary)]">Include transcripts</div>
          <p className="mt-0.5 text-[12px] text-[var(--text-muted)]">Off by default. Turn on to add the full meeting transcript to this PDF. It is not shown in the preview.</p>
        </div>
        <ToggleSwitch checked={include} onChange={setInclude} aria-label="Include transcripts" data-testid="export-include-transcripts" />
      </div>
    </Modal>
  );
}
