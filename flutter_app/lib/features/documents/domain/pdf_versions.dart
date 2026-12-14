import '../../ai_analysis/domain/ai_analysis_record.dart';
import 'saved_document.dart';

/// Which PDF the user wants when they tap a PDF: the full PDF (every section, freshly made
/// from the AI notes) or the saved, editable client / team version. Mirrors
/// admin_web/src/lib/pdfdoc/versions.ts so the web and the app offer the same choices.
enum PdfVersionKey { full, client, team }

enum PdfVersionAction {
  /// Make the full PDF.
  print,

  /// Open the saved document.
  open,

  /// Build it from the AI notes, then open it in the editor.
  create,
}

const pdfVersionLabels = {
  PdfVersionKey.full: 'Full PDF',
  PdfVersionKey.client: 'Client version',
  PdfVersionKey.team: 'Team version',
};

const _audienceHint = {
  DocAudience.client: 'Only what is meant for the client',
  DocAudience.team: 'Everything, incl. risks, budget and transcript',
};

class PdfVersionOption {
  const PdfVersionOption({required this.key, required this.label, required this.hint, required this.action, this.disabled = false, this.reason, this.docId});

  final PdfVersionKey key;
  final String label;
  final String hint;
  final PdfVersionAction action;
  final bool disabled;

  /// Why it is disabled.
  final String? reason;

  /// The saved document, when [action] is [PdfVersionAction.open].
  final String? docId;

  DocAudience? get audience => switch (key) {
        PdfVersionKey.client => DocAudience.client,
        PdfVersionKey.team => DocAudience.team,
        PdfVersionKey.full => null,
      };
}

/// [existing]: saved document id per audience; a missing key means "not known yet", a null value "not created yet".
List<PdfVersionOption> pdfVersionOptions({
  required bool hasFull,
  required bool canView,
  required bool canEdit,
  required Map<DocAudience, String?> existing,
  String? sourceUnavailableReason,
}) {
  final out = <PdfVersionOption>[
    if (hasFull)
      const PdfVersionOption(
        key: PdfVersionKey.full,
        label: 'Full PDF',
        hint: 'Every section, freshly generated from the AI notes. Preview, print or share.',
        action: PdfVersionAction.print,
      ),
  ];
  for (final audience in DocAudience.values) {
    final key = audience == DocAudience.client ? PdfVersionKey.client : PdfVersionKey.team;
    final label = pdfVersionLabels[key]!;
    final base = _audienceHint[audience]!;
    final id = existing[audience];
    if (id != null) {
      out.add(canView
          ? PdfVersionOption(key: key, label: label, hint: 'Saved and editable · $base', action: PdfVersionAction.open, docId: id)
          : PdfVersionOption(key: key, label: label, hint: base, action: PdfVersionAction.open, disabled: true, reason: 'Your role cannot open PDF documents.'));
      continue;
    }
    final known = existing.containsKey(audience);
    if (!canEdit) {
      out.add(PdfVersionOption(
        key: key,
        label: label,
        hint: base,
        action: PdfVersionAction.open,
        disabled: true,
        reason: known ? 'Not created yet. Ask someone who can edit PDFs to create it.' : 'Your role cannot create PDF documents.',
      ));
    } else if (sourceUnavailableReason != null) {
      out.add(PdfVersionOption(key: key, label: label, hint: base, action: PdfVersionAction.create, disabled: true, reason: sourceUnavailableReason));
    } else {
      out.add(PdfVersionOption(key: key, label: label, hint: known ? 'Not created yet · built from the AI notes when you open it' : base, action: PdfVersionAction.create));
    }
  }
  return out;
}

extension DocLanguagePdf on DocLanguage {
  /// The export screens' language for the chosen PDF language.
  MeetingLanguage get meetingLanguage => this == DocLanguage.hi ? MeetingLanguage.hindi : MeetingLanguage.english;
}
