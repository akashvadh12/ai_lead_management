import '../domain/ai_analysis_record.dart';

/// Prompts and response schemas (Gemini OpenAPI subset) for each AI operation.
class AiPrompts {
  const AiPrompts._();

  static Map<String, dynamic> _str([String? description]) =>
      {'type': 'STRING', 'description': ?description};
  static Map<String, dynamic> _strings([String? description]) =>
      {'type': 'ARRAY', 'items': {'type': 'STRING'}, 'description': ?description};
  static Map<String, dynamic> _object(Map<String, dynamic> properties, {List<String>? required, String? description}) => {
        'type': 'OBJECT',
        'properties': properties,
        'required': ?required,
        'description': ?description,
      };

  static String _languageInstruction(MeetingLanguage language) => switch (language) {
        MeetingLanguage.english =>
          'Write the transcript in English. If anyone speaks Hindi or another language, translate it faithfully into English.',
        MeetingLanguage.hindi => 'Write the whole transcript in Hindi using Devanagari script. Transliterate English words and names into Devanagari; translate any other language into Hindi.',
        MeetingLanguage.hinglish =>
          'Write the whole transcript in Hinglish: Hindi and English mixed, in Roman (Latin) script exactly as spoken, keeping English words in English and writing Hindi words in Roman letters.',
        MeetingLanguage.auto =>
          'Detect the language. It may be English, Hindi or Hinglish (mixed Hindi and English). Write Hinglish in Roman script, pure Hindi in Devanagari, English in English.',
      };

  // ---------- transcription ----------

  /// For providers whose speech-to-text returns the spoken language only:
  /// rewrites already-transcribed segments into the requested language/script.
  static String transcriptRewriteSystem(MeetingLanguage language) => '''
You convert meeting transcript segments for a software and digital agency in India.
${_languageInstruction(language)}
Keep the meaning exactly; do not summarise, correct or add anything. Keep names, numbers and technical terms.
You receive a JSON array of {"i": index, "text": "..."}. Reply with a single JSON object only:
{"segments":[{"i": index, "text": "converted text"}]} with one entry per input, same indexes.''';

  static String transcriptionSystem(MeetingLanguage language, {String attendeesBlock = ''}) {
    final attendees = attendeesBlock.trim().isEmpty ? '' : '\n${attendeesBlock.trim()}\n';
    return '''
You are a professional meeting transcriber for a software and digital agency in India.
Transcribe the audio faithfully, in the language and script requested below. Do not summarise, correct or invent anything.
${_languageInstruction(language)}
Split the transcript into segments at each change of speaker or natural pause (at most about 30 seconds per segment).
For every segment give the start and end time from the beginning of the audio as MM:SS (or HH:MM:SS for recordings longer than an hour).
Label speakers consistently as "Speaker 1", "Speaker 2", ... If a speaker's name or role (for example the client) is clearly stated, use it instead, such as "Rahul (Client)".
${attendees}Mark unclear words as [inaudible]. If there is no speech, return an empty segments list.
Also describe the voices from the audio: overall mood, energy, each speaker's tone, likely role and approximate share of talking time (percent).''';
  }

  /// Prompt block listing known people for speaker labeling.
  static String attendeesPromptBlock(Iterable<({String displayName, String role})> attendees) {
    final lines = [
      for (final a in attendees)
        if (a.displayName.trim().isNotEmpty) '- ${a.displayName.trim()} (${a.role})',
    ];
    if (lines.isEmpty) return '';
    return 'Known attendees (use these names when a speaker is clearly one of them; otherwise keep Speaker N):\n'
        '${lines.join('\n')}\n'
        'If unsure, use Speaker 1, Speaker 2, ... consistently — do not invent people.';
  }

  static const String transcriptionUser = 'Transcribe this meeting recording.';

  static Map<String, dynamic> get transcriptionSchema => _object({
        'language': _str('Spoken language: English, Hindi, Hinglish or other'),
        'speakers': _strings('Speaker labels used in segments'),
        'segments': {
          'type': 'ARRAY',
          'items': _object({
            'start': _str('Start time MM:SS'),
            'end': _str('End time MM:SS'),
            'speaker': _str(),
            'text': _str(),
          }, required: ['start', 'speaker', 'text']),
        },
        'voiceAnalysis': _object({
          'overallMood': _str('e.g. friendly, tense, formal'),
          'energy': _str('low, medium or high, with a short reason'),
          'speakers': {
            'type': 'ARRAY',
            'items': _object({
              'speaker': _str(),
              'role': _str('Likely role, e.g. Client, Sales, Developer'),
              'tone': _str(),
              'talkSharePercent': {'type': 'NUMBER'},
              'notes': _str(),
            }, required: ['speaker']),
          },
          'notes': _str('Notable voice cues such as hesitation, excitement or concern'),
        }),
      }, required: ['language', 'segments']);

  // ---------- meeting intelligence ----------

  static const String analysisSystem = '''
You are a meeting intelligence analyst for a software and digital agency.
From a client meeting transcript, extract only information that is useful for the project. Do not simply summarise everything.
Rules:
- Write all output in clear English, even when the transcript is in Hindi or Hinglish. Keep names and product terms as spoken.
- A requirement is "confirmed" only when the client clearly asked for or agreed to it. Ideas, options, team suggestions, "maybe" or "we could" items are "suggested".
- Categorise requirements as functional, non_functional, technical, design, integration or feature_idea.
- Never invent facts. Use empty strings or empty lists for anything not discussed.
- Pending questions are open points that still need an answer from the client or the team, including sensible questions implied by the requirements.
- Action items name the owner and due date only when they were mentioned.
- Sentiment describes the client's attitude towards the project and the agency.''';

  static String analysisUser({
    required String transcript,
    required MeetingLanguage language,
    String projectName = '',
    String projectDescription = '',
    String leadName = '',
    String existingOverview = '',
  }) {
    final context = [
      if (projectName.isNotEmpty) 'Project: $projectName',
      if (leadName.isNotEmpty) 'Client / lead: $leadName',
      if (projectDescription.isNotEmpty) 'Project description: $projectDescription',
      if (existingOverview.isNotEmpty) 'Current project overview (from earlier meetings):\n$existingOverview',
    ].join('\n');
    return '''
${context.isEmpty ? '' : 'Context:\n$context\n\n'}Meeting language hint: ${language.label}.
Analyse this meeting transcript:
"""
$transcript
"""''';
  }

  static Map<String, dynamic> get analysisSchema => _object({
        'title': _str('Short meeting title'),
        'summary': _str('3-6 sentence summary of what matters for the project'),
        'keyPoints': _strings(),
        'sentiment': _object({
          'overall': {
            'type': 'STRING',
            'enum': ['positive', 'neutral', 'negative', 'mixed'],
          },
          'clientTone': _str(),
          'engagement': _str('How engaged and decisive the client was'),
          'notes': _str(),
        }, required: ['overall']),
        'projectOverview': _str('What the project is, in 2-4 sentences'),
        'clientObjectives': _strings(),
        'requirements': {
          'type': 'ARRAY',
          'items': _object({
            'title': _str(),
            'description': _str(),
            'category': {
              'type': 'STRING',
              'enum': ['functional', 'non_functional', 'technical', 'design', 'integration', 'feature_idea'],
            },
            'status': {
              'type': 'STRING',
              'enum': ['confirmed', 'suggested'],
            },
            'priority': {
              'type': 'STRING',
              'enum': ['high', 'medium', 'low'],
            },
          }, required: ['title', 'category', 'status']),
        },
        'designPreferences': _strings(),
        'technologyStack': _strings(),
        'integrations': _strings('Third-party integrations, e.g. WhatsApp, payment gateway'),
        'budget': _object({
          'discussed': {'type': 'BOOLEAN'},
          'amount': {'type': 'NUMBER', 'nullable': true},
          'currency': _str('ISO code, e.g. INR'),
          'notes': _str(),
        }),
        'timeline': _object({'notes': _str(), 'deadline': _str()}),
        'deliverables': _strings(),
        'decisions': _strings('Decisions confirmed in this meeting'),
        'actionItems': {
          'type': 'ARRAY',
          'items': _object({'task': _str(), 'owner': _str(), 'dueDate': _str()}, required: ['task']),
        },
        'pendingQuestions': _strings(),
        'risks': _strings(),
        'dependencies': _strings(),
        'scopeChanges': _strings('Changes to previously agreed scope'),
      }, required: ['title', 'summary', 'keyPoints', 'sentiment', 'requirements', 'decisions', 'actionItems', 'pendingQuestions']);

  // ---------- project overview ----------

  static const String overviewSystem = '''
You maintain the consolidated overview of a client project for a software agency.
Merge the project details and all meeting analyses into one up-to-date overview. Later meetings override earlier ones when they conflict; note scope changes.
Write plain text (no Markdown symbols such as # or **). Use these section headings on their own lines, skipping empty sections:
Project
Client objectives
Scope and requirements (mark each as Confirmed or Suggested)
Design and technology
Integrations
Budget
Timeline and deliverables
Decisions
Open questions
Risks and dependencies
Use short "- " bullet lines under each heading. Do not invent anything. Keep it under 900 words.''';

  static String overviewUser({required String projectJson, required String analysesJson}) => '''
Project details:
$projectJson

Meeting analyses (oldest first):
$analysesJson

Write the consolidated project overview.''';

  // ---------- connection test ----------
  static const String pingUser = 'Reply with the single word OK.';
}
