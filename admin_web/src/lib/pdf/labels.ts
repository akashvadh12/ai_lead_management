/**
 * Localised labels for generated PDFs (pure, client-safe).
 *
 * Section headings, column titles and enum values come from these maps, not from
 * the AI, so they are always correct. Hindi is Devanagari; Hinglish is Hindi
 * written in Roman script with common English business terms.
 */

export type DocLanguage = 'en' | 'hi' | 'hinglish';

export const DOC_LANGUAGES: ReadonlyArray<{ key: DocLanguage; label: string }> = [
  { key: 'en', label: 'English' },
  { key: 'hi', label: 'Hindi' },
  { key: 'hinglish', label: 'Hinglish' },
];

/** "en" | "hi" | "hinglish" | "Hindi" | "auto" … → a supported document language (default English). */
export function normalizeDocLanguage(raw: string | null | undefined): DocLanguage {
  const s = (raw ?? '').trim().toLowerCase();
  if (s === 'hi' || s.startsWith('hi-') || s === 'hindi' || s.includes('devanagari')) return 'hi';
  if (s.includes('hinglish')) return 'hinglish';
  return 'en';
}

export interface PdfLabels {
  // Meeting sections
  summary: string;
  keyPoints: string;
  objectives: string;
  decisions: string;
  requirements: string;
  agreedRequirements: string;
  tech: string;
  integrations: string;
  design: string;
  deliverables: string;
  timeline: string;
  timelineBudget: string;
  actions: string;
  openQuestions: string;
  nextSteps: string;
  identifiedGaps: string;
  suggestedImprovements: string;
  clientQaRemarks: string;
  followUpQuestions: string;
  risks: string;
  dependencies: string;
  scopeChanges: string;
  transcript: string;
  // Meta
  project: string;
  client: string;
  date: string;
  preparedForClient: string;
  internalTeam: string;
  confirmed: string;
  suggested: string;
  priority: string;
  due: string;
  deadline: string;
  budget: string;
  none: string;
  version: string;
  // Project document (several meetings)
  projectReport: string;
  projectOverview: string;
  internalOverview: string;
  meetings: string;
  period: string;
  // Plan
  plan: string;
  phases: string;
  tasks: string;
  milestones: string;
  assumptions: string;
  team: string;
  task: string;
  owner: string;
  dueDate: string;
  hours: string;
  status: string;
  impact: string;
  likelihood: string;
  mitigation: string;
  startDate: string;
  endDate: string;
  duration: string;
  weeks: string;
  totalTasks: string;
  estimate: string;
  scope: string;
  inScope: string;
  outOfScope: string;
  // Enum values
  high: string;
  medium: string;
  low: string;
  todo: string;
  inProgress: string;
  done: string;
  blocked: string;
  draft: string;
  final: string;
  sent: string;
  // Language names, shown in this language
  languageEnglish: string;
  languageHindi: string;
  languageHinglish: string;
}

const en: PdfLabels = {
  summary: 'Summary',
  keyPoints: 'Key points',
  objectives: 'Objectives',
  decisions: 'Decisions',
  requirements: 'Requirements',
  agreedRequirements: 'Agreed requirements',
  tech: 'Technology stack',
  integrations: 'Integrations',
  design: 'Design preferences',
  deliverables: 'Deliverables',
  timeline: 'Timeline',
  timelineBudget: 'Timeline and budget',
  actions: 'Action items',
  openQuestions: 'Open questions',
  nextSteps: 'Next steps to confirm',
  identifiedGaps: 'Identified gaps',
  suggestedImprovements: 'Suggested improvements',
  clientQaRemarks: 'Client Q&A and extra remarks',
  followUpQuestions: 'Follow-up questions for client',
  risks: 'Risks',
  dependencies: 'Dependencies',
  scopeChanges: 'Scope changes',
  transcript: 'Transcript',
  project: 'Project',
  client: 'Client',
  date: 'Date',
  preparedForClient: 'Prepared for the client',
  internalTeam: 'Internal — for the project team',
  projectReport: 'Project report',
  projectOverview: 'Project overview',
  internalOverview: 'Internal overview',
  meetings: 'Meetings',
  period: 'Period',
  confirmed: 'confirmed',
  suggested: 'suggested',
  priority: 'priority',
  due: 'due',
  deadline: 'Deadline',
  budget: 'Budget',
  none: 'None',
  version: 'Version',
  plan: 'Project plan',
  phases: 'Phases',
  tasks: 'Tasks',
  milestones: 'Milestones',
  assumptions: 'Assumptions',
  team: 'Team',
  task: 'Task',
  owner: 'Owner',
  dueDate: 'Due',
  hours: 'Hours',
  status: 'Status',
  impact: 'Impact',
  likelihood: 'Likelihood',
  mitigation: 'Mitigation',
  startDate: 'Start',
  endDate: 'End',
  duration: 'Duration',
  weeks: 'weeks',
  totalTasks: 'Tasks',
  estimate: 'Estimate',
  scope: 'Scope',
  inScope: 'In scope',
  outOfScope: 'Out of scope',
  high: 'High',
  medium: 'Medium',
  low: 'Low',
  todo: 'To do',
  inProgress: 'In progress',
  done: 'Done',
  blocked: 'Blocked',
  draft: 'Draft',
  final: 'Final',
  sent: 'Sent',
  languageEnglish: 'English',
  languageHindi: 'Hindi',
  languageHinglish: 'Hinglish',
};

const hi: PdfLabels = {
  summary: 'सारांश',
  keyPoints: 'मुख्य बिंदु',
  objectives: 'उद्देश्य',
  decisions: 'निर्णय',
  requirements: 'आवश्यकताएँ',
  agreedRequirements: 'सहमत आवश्यकताएँ',
  tech: 'टेक्नोलॉजी स्टैक',
  integrations: 'इंटीग्रेशन',
  design: 'डिज़ाइन प्राथमिकताएँ',
  deliverables: 'डिलिवरेबल्स',
  timeline: 'समय-सारणी',
  timelineBudget: 'समय-सारणी और बजट',
  actions: 'कार्य सूची',
  openQuestions: 'खुले प्रश्न',
  nextSteps: 'पुष्टि के लिए अगले कदम',
  identifiedGaps: 'चिन्हित कमियाँ / अंतराल',
  suggestedImprovements: 'सुझाए गए सुधार',
  clientQaRemarks: 'क्लाइंट प्रश्नोत्तर और अतिरिक्त टिप्पणी',
  followUpQuestions: 'क्लाइंट से पूछे जाने वाले प्रश्न',
  risks: 'जोखिम',
  dependencies: 'निर्भरताएँ',
  scopeChanges: 'स्कोप में बदलाव',
  transcript: 'ट्रांसक्रिप्ट',
  project: 'प्रोजेक्ट',
  client: 'क्लाइंट',
  date: 'दिनांक',
  preparedForClient: 'क्लाइंट के लिए तैयार',
  internalTeam: 'आंतरिक — प्रोजेक्ट टीम के लिए',
  projectReport: 'प्रोजेक्ट रिपोर्ट',
  projectOverview: 'प्रोजेक्ट का अवलोकन',
  internalOverview: 'आंतरिक अवलोकन',
  meetings: 'मीटिंग्स',
  period: 'अवधि',
  confirmed: 'पुष्टि हुई',
  suggested: 'सुझाई गई',
  priority: 'प्राथमिकता',
  due: 'अंतिम तिथि',
  deadline: 'डेडलाइन',
  budget: 'बजट',
  none: 'कोई नहीं',
  version: 'संस्करण',
  plan: 'प्रोजेक्ट योजना',
  phases: 'चरण',
  tasks: 'कार्य',
  milestones: 'मील के पत्थर',
  assumptions: 'मान्यताएँ',
  team: 'टीम',
  task: 'कार्य',
  owner: 'ज़िम्मेदार',
  dueDate: 'अंतिम तिथि',
  hours: 'घंटे',
  status: 'स्थिति',
  impact: 'प्रभाव',
  likelihood: 'संभावना',
  mitigation: 'समाधान',
  startDate: 'शुरुआत',
  endDate: 'समाप्ति',
  duration: 'अवधि',
  weeks: 'सप्ताह',
  totalTasks: 'कार्य',
  estimate: 'अनुमान',
  scope: 'दायरा',
  inScope: 'दायरे में',
  outOfScope: 'दायरे से बाहर',
  high: 'उच्च',
  medium: 'मध्यम',
  low: 'निम्न',
  todo: 'करना है',
  inProgress: 'प्रगति में',
  done: 'पूर्ण',
  blocked: 'रुका हुआ',
  draft: 'ड्राफ़्ट',
  final: 'अंतिम',
  sent: 'भेजा गया',
  languageEnglish: 'अंग्रेज़ी',
  languageHindi: 'हिन्दी',
  languageHinglish: 'हिंग्लिश',
};

const hinglish: PdfLabels = {
  summary: 'Saransh',
  keyPoints: 'Mukhya bindu',
  objectives: 'Uddeshya',
  decisions: 'Nirnay',
  requirements: 'Zaroorat',
  agreedRequirements: 'Tay ki gayi zaroorat',
  tech: 'Technology stack',
  integrations: 'Integrations',
  design: 'Design ki pasand',
  deliverables: 'Deliverables',
  timeline: 'Timeline',
  timelineBudget: 'Timeline aur budget',
  actions: 'Action items',
  openQuestions: 'Khule sawaal',
  nextSteps: 'Confirm karne ke agle kadam',
  identifiedGaps: 'Chinhit gaps / kamiyan',
  suggestedImprovements: 'Sujhaye gaye sudhaar',
  clientQaRemarks: 'Client Q&A aur extra remarks',
  followUpQuestions: 'Client se poochne wale sawaal',
  risks: 'Jokhim',
  dependencies: 'Nirbharta',
  scopeChanges: 'Scope mein badlav',
  transcript: 'Transcript',
  project: 'Project',
  client: 'Client',
  date: 'Tareekh',
  preparedForClient: 'Client ke liye tayyar',
  internalTeam: 'Internal — project team ke liye',
  projectReport: 'Project report',
  projectOverview: 'Project overview',
  internalOverview: 'Internal overview',
  meetings: 'Meetings',
  period: 'Avadhi',
  confirmed: 'confirm hua',
  suggested: 'suggest kiya gaya',
  priority: 'priority',
  due: 'aakhri tareekh',
  deadline: 'Deadline',
  budget: 'Budget',
  none: 'Koi nahi',
  version: 'Version',
  plan: 'Project plan',
  phases: 'Charan',
  tasks: 'Kaam',
  milestones: 'Milestones',
  assumptions: 'Maanyataayein',
  team: 'Team',
  task: 'Kaam',
  owner: 'Zimmedar',
  dueDate: 'Aakhri tareekh',
  hours: 'Ghante',
  status: 'Sthiti',
  impact: 'Asar',
  likelihood: 'Sambhavna',
  mitigation: 'Samadhan',
  startDate: 'Shuruaat',
  endDate: 'Samapti',
  duration: 'Avadhi',
  weeks: 'hafte',
  totalTasks: 'Kaam',
  estimate: 'Anumaan',
  scope: 'Scope',
  inScope: 'Scope mein',
  outOfScope: 'Scope se bahar',
  high: 'Zyada',
  medium: 'Madhyam',
  low: 'Kam',
  todo: 'Karna hai',
  inProgress: 'Chal raha hai',
  done: 'Ho gaya',
  blocked: 'Ruka hua',
  draft: 'Draft',
  final: 'Final',
  sent: 'Bheja gaya',
  languageEnglish: 'English',
  languageHindi: 'Hindi',
  languageHinglish: 'Hinglish',
};

const LABELS: Record<DocLanguage, PdfLabels> = { en, hi, hinglish };

export function pdfLabels(language: DocLanguage | string | null | undefined): PdfLabels {
  return LABELS[normalizeDocLanguage(language)];
}

/** Display name of a language, written in the document language. */
export function languageName(shown: DocLanguage, labels: PdfLabels): string {
  return shown === 'hi' ? labels.languageHindi : shown === 'hinglish' ? labels.languageHinglish : labels.languageEnglish;
}

/** Looks up an enum value (priority, task status, plan status); unknown values are returned unchanged. */
export function enumLabel(value: string | null | undefined, labels: PdfLabels): string {
  const v = (value ?? '').trim();
  const map: Record<string, string> = {
    high: labels.high,
    medium: labels.medium,
    low: labels.low,
    todo: labels.todo,
    in_progress: labels.inProgress,
    done: labels.done,
    blocked: labels.blocked,
    draft: labels.draft,
    final: labels.final,
    sent: labels.sent,
    confirmed: labels.confirmed,
    suggested: labels.suggested,
  };
  return map[v.toLowerCase()] ?? v;
}
