export interface LegalSubsection {
  label: string;
  items: string[];
}

export interface LegalSection {
  number: string;
  title: string;
  paragraphs?: string[];
  bullets?: string[];
  subsections?: LegalSubsection[];
  afterParagraphs?: string[];
}

export interface LegalDocument {
  slug: 'privacy-policy' | 'terms-and-conditions';
  title: string;
  subtitle: string;
  acknowledgement: string;
  sections: LegalSection[];
}

export const LEGAL_META = {
  company: 'ResilienceSoft',
  product: 'Briefly AI – Meeting & Requirements',
  shortProduct: 'Briefly AI',
  effectiveDate: 'December 17, 2026',
  website: 'https://brieflyai.resiliencesoft.com',
  email: 'info@resiliencesoft.com',
  address: 'Emerald Plaza, Telephone Exchange Road, Opposite CG Plaza, Bilaspur (C.G) 495001, India',
} as const;

export const PRIVACY_POLICY: LegalDocument = {
  slug: 'privacy-policy',
  title: 'Privacy Policy',
  subtitle: 'How Briefly AI collects, processes, stores, and protects personal and business information.',
  acknowledgement: 'By using Briefly AI, you acknowledge that you have read this Privacy Policy.',
  sections: [
    {
      number: '01',
      title: '1. Introduction',
      paragraphs: [
        'Welcome to Briefly AI, an AI-powered client meeting recording, transcription and requirement documentation platform operated by ResilienceSoft ("Company", "we", "our" or "us").',
        'Briefly AI enables organizations and their employees to record client discussions, convert conversations into structured requirements, generate documentation and manage client approvals.',
        'This Privacy Policy explains how we collect, use, store, process and protect personal and business information when using our application and related services.',
      ],
    },
    {
      number: '02',
      title: '2. Information We Collect',
      paragraphs: ['We may collect the following categories of information:'],
      subsections: [
        {
          label: 'A. User and Employee Information',
          items: [
            'Name and email address.',
            'Employee ID and designation.',
            'Login credentials and account information.',
            'Role and access permissions.',
          ],
        },
        {
          label: 'B. Client Information',
          items: [
            'Client name and company name.',
            'Contact person details.',
            'Email address and phone number.',
            'Project information and associated business details.',
          ],
        },
        {
          label: 'C. Meeting and Recording Information',
          items: [
            'Audio recordings of client meetings.',
            'Meeting date, time and subject.',
            'Meeting notes and additional information.',
            'Employee and client association details.',
          ],
        },
        {
          label: 'D. AI-Generated Information',
          items: [
            'Audio transcripts.',
            'Meeting summaries.',
            'Client requirement documents.',
            'Developer specification documents.',
            'Action items and pending clarifications.',
          ],
        },
        {
          label: 'E. Technical Information',
          items: [
            'Device and application information.',
            'Login activity and access logs.',
            'Error reports and usage information.',
          ],
        },
      ],
    },
    {
      number: '03',
      title: '3. How We Use Information',
      paragraphs: ['We use collected information to:'],
      bullets: [
        'Provide meeting recording and documentation services.',
        'Convert audio recordings into text using AI.',
        'Generate structured client requirement documents.',
        'Generate technical specifications for developers.',
        'Maintain client-wise and employee-wise communication history.',
        'Manage document reviews and client approvals.',
        'Improve application performance and reliability.',
        'Maintain security and prevent unauthorized access.',
        'Provide customer support.',
      ],
    },
    {
      number: '04',
      title: '4. Audio Recording and Consent',
      paragraphs: [
        'Briefly AI allows authorized users to record client meetings and business discussions.',
        'Users and organizations are responsible for:',
      ],
      bullets: [
        'Informing participants before recording.',
        'Obtaining necessary consent and permissions.',
        'Complying with applicable recording, privacy and data protection laws.',
        'Ensuring recordings are used only for legitimate business purposes.',
      ],
      afterParagraphs: ['Briefly AI does not authorize or encourage unauthorized or covert recording.'],
    },
    {
      number: '05',
      title: '5. AI Processing and Third-Party Services',
      paragraphs: ['Briefly AI may use third-party service providers to deliver its functionality, including:'],
      bullets: [
        'Firebase Authentication: User authentication and account management.',
        'Google Firebase / Cloud Firestore: Database and application data management.',
        'Firebase Storage: Secure storage of audio recordings and documents.',
        'AI Service Providers: Audio transcription, conversation analysis and document generation.',
        'Other Infrastructure Providers: Application hosting, notifications and technical services.',
      ],
      afterParagraphs: [
        'Information required for AI processing may be shared with the relevant AI service provider.',
        'Third-party providers process information according to their applicable terms, privacy policies and contractual arrangements.',
        'AI-generated content may contain errors or omissions and should be reviewed before being shared or approved.',
      ],
    },
    {
      number: '06',
      title: '6. Data Storage and Security',
      paragraphs: ['We use appropriate technical and organizational security measures to protect stored information, including:'],
      bullets: [
        'Authentication and access controls.',
        'Role-based employee permissions.',
        'Secure data transmission.',
        'Restricted access to recordings and documents.',
        'Database and storage security configurations.',
        'Monitoring and activity logs.',
      ],
      afterParagraphs: ['However, no internet-based service can guarantee absolute security.'],
    },
    {
      number: '07',
      title: '7. Data Retention and Deletion',
      paragraphs: [
        'We retain information for as long as necessary to provide the service and fulfill legitimate business, contractual and legal requirements.',
        'Data retention may include:',
      ],
      bullets: [
        'Original audio recordings.',
        'Transcriptions and AI-generated documents.',
        'Approval records and document versions.',
        'User and activity logs.',
      ],
      afterParagraphs: [
        'Authorized administrators may request or initiate deletion of data according to organizational policies and applicable legal requirements.',
        'Deleted information may remain temporarily in backups or logs before permanent removal.',
      ],
    },
    {
      number: '08',
      title: '8. Data Sharing and Disclosure',
      paragraphs: ['We do not sell personal information to third parties. Information may be shared:'],
      bullets: [
        'With authorized employees and administrators.',
        "With the organization's authorized representatives.",
        'With third-party infrastructure and AI service providers.',
        'When required by law or a valid legal request.',
        'To protect the rights, security and legitimate interests of the Company or its users.',
      ],
    },
    {
      number: '09',
      title: '9. Data Ownership',
      paragraphs: [
        'For internal organizational use, ResilienceSoft manages the information generated through its employees and business operations.',
        'For future SaaS customers, customer-provided business information, recordings and project data will remain subject to the applicable customer agreement and data ownership provisions.',
        'ResilienceSoft does not claim ownership of customer meeting recordings or customer-specific requirement documents merely because they are processed through Briefly AI.',
      ],
    },
    {
      number: '10',
      title: '10. User Rights',
      paragraphs: ['Subject to applicable laws and the relevant organizational or customer relationship, individuals may request:'],
      bullets: [
        'Access to their personal information.',
        'Correction of inaccurate information.',
        'Deletion of eligible personal information.',
        'Information about how their data is processed.',
        'Withdrawal of consent where processing is based on consent.',
        'Assistance with privacy-related complaints.',
      ],
      afterParagraphs: ['Requests may be submitted using the contact details provided below.'],
    },
    {
      number: '11',
      title: '11. International Data Processing',
      paragraphs: [
        'Some infrastructure or AI service providers may process or store information in locations outside India.',
        'Where applicable, such processing will be subject to relevant contractual safeguards and applicable data protection laws.',
      ],
    },
    {
      number: '12',
      title: "12. Children's Privacy",
      paragraphs: [
        'Briefly AI is intended for business and professional use. It is not designed for children, and users should not intentionally upload children\'s personal information without the necessary legal authorization.',
      ],
    },
    {
      number: '13',
      title: '13. Changes to This Privacy Policy',
      paragraphs: [
        'We may update this Privacy Policy from time to time to reflect changes in our services, technology, business operations or legal requirements.',
        'Updated versions will be published through our application or website with a revised effective date.',
      ],
    },
    {
      number: '14',
      title: '14. Contact Us',
      paragraphs: [
        'For privacy-related questions, data access requests or complaints, contact:',
        `${LEGAL_META.company} — Product: ${LEGAL_META.shortProduct}`,
        `Email: ${LEGAL_META.email}`,
        `Address: ${LEGAL_META.address}`,
        `Website: ${LEGAL_META.website}`,
      ],
    },
  ],
};

export const TERMS_AND_CONDITIONS: LegalDocument = {
  slug: 'terms-and-conditions',
  title: 'Terms & Conditions',
  subtitle: 'Terms governing access to and use of the Briefly AI platform operated by ResilienceSoft.',
  acknowledgement: 'By accessing or using Briefly AI, you acknowledge that you have read and agreed to these Terms & Conditions.',
  sections: [
    {
      number: '01',
      title: '1. Acceptance of Terms',
      paragraphs: [
        'These Terms & Conditions govern access to and use of Briefly AI, an AI-powered meeting recording, transcription and requirement documentation platform operated by ResilienceSoft ("Company", "we", "our" or "us").',
        'By accessing or using Briefly AI, you agree to these Terms & Conditions.',
        'If you do not agree, you must discontinue using the application.',
      ],
    },
    {
      number: '02',
      title: '2. About Briefly AI',
      paragraphs: ['Briefly AI is designed to help organizations and development teams:'],
      bullets: [
        'Record client meetings and discussions.',
        'Maintain client-wise communication records.',
        'Generate AI-powered meeting transcripts.',
        'Create client requirement documents.',
        'Generate developer-oriented technical specifications.',
        'Share documents for client review and approval.',
        'Maintain employee-wise and project-wise activity records.',
      ],
    },
    {
      number: '03',
      title: '3. User Accounts and Access',
      paragraphs: ['Users must:'],
      bullets: [
        'Provide accurate account information.',
        'Use authorized login credentials.',
        'Keep passwords and access details confidential.',
        'Not share accounts without authorization.',
        'Notify the administrator of unauthorized access.',
      ],
      afterParagraphs: [
        'The organization or account administrator is responsible for assigning appropriate employee roles and permissions.',
      ],
    },
    {
      number: '04',
      title: '4. Recording and User Responsibilities',
      paragraphs: [
        'Users are responsible for obtaining necessary consent and permissions before recording any client meeting, telephone conversation or business discussion.',
        'Users must:',
      ],
      bullets: [
        'Inform participants about recording.',
        'Obtain consent wherever required by applicable law.',
        'Use recordings only for legitimate business purposes.',
        'Avoid uploading unlawful, confidential or unauthorized content.',
        'Ensure that recordings comply with applicable privacy and data protection requirements.',
      ],
      afterParagraphs: ["ResilienceSoft is not responsible for a user's failure to obtain legally required recording permissions."],
    },
    {
      number: '05',
      title: '5. AI-Generated Content and Accuracy',
      paragraphs: [
        'Briefly AI uses artificial intelligence to process recordings and generate transcripts, summaries and requirement documents.',
        'Users acknowledge that:',
      ],
      bullets: [
        'AI-generated transcripts may contain errors.',
        'Some requirements may be misunderstood or omitted.',
        'Technical specifications may require developer review.',
        'AI-generated documents are suggestions based on available input.',
        'Human verification is necessary before finalizing or sharing documents.',
      ],
      afterParagraphs: [
        'ResilienceSoft does not guarantee that AI-generated content will be completely accurate, complete or error-free.',
        'Users and administrators must review generated documents before sending them to clients or initiating development.',
      ],
    },
    {
      number: '06',
      title: '6. Client Approval and Documentation',
      paragraphs: [
        'Briefly AI provides functionality to share requirement documents with clients for review, approval or change requests.',
        'Users acknowledge that:',
      ],
      bullets: [
        'Approval should be obtained from an authorized client representative.',
        'Approved documents should be reviewed before development begins.',
        'Changes requested after approval should be documented through a revised version.',
        'Approval records provide an electronic record of the documented confirmation.',
      ],
      afterParagraphs: [
        'Briefly AI does not independently verify the identity or legal authority of a person providing approval unless additional verification functionality is implemented.',
        'Approval through the application does not automatically replace a separately executed contract, statement of work or other legally required agreement.',
      ],
    },
    {
      number: '07',
      title: '7. Data Ownership and Intellectual Property',
      paragraphs: [
        'Customer-provided recordings, client information and project-specific requirement documents remain subject to the ownership rights of the relevant customer or lawful rights holder.',
        'ResilienceSoft retains ownership of:',
      ],
      bullets: [
        'Briefly AI application and platform.',
        'Software source code and architecture.',
        'Product branding, logos and trademarks.',
        'Proprietary algorithms and platform functionality.',
        'Application design and documentation.',
      ],
      afterParagraphs: [
        'Users must not copy, modify, distribute, reverse engineer or commercially exploit the platform without written authorization.',
      ],
    },
    {
      number: '08',
      title: '8. Acceptable Use',
      paragraphs: ['Users must not:'],
      bullets: [
        'Use Briefly AI for illegal activities.',
        'Record individuals without required authorization.',
        'Upload malicious software or harmful content.',
        'Attempt unauthorized access to another account.',
        'Misuse client or employee information.',
        'Interfere with platform security or availability.',
        'Reverse engineer or exploit application functionality.',
      ],
      afterParagraphs: ['We reserve the right to restrict or suspend access in case of misuse or violation of these Terms.'],
    },
    {
      number: '09',
      title: '9. Third-Party Services',
      paragraphs: [
        'Briefly AI may integrate with third-party services such as Firebase, cloud infrastructure providers and AI processing APIs.',
        'These services may be governed by their own terms, privacy policies and service availability conditions.',
        'ResilienceSoft is not responsible for independent service interruptions or changes introduced by third-party providers, subject to applicable law and contractual obligations.',
      ],
    },
    {
      number: '10',
      title: '10. Service Availability and Maintenance',
      paragraphs: [
        'We aim to provide reliable application availability but do not guarantee uninterrupted or error-free operation.',
        'The application may occasionally experience:',
      ],
      bullets: [
        'Scheduled maintenance.',
        'Technical interruptions.',
        'Third-party service failures.',
        'Network or infrastructure issues.',
        'Application updates and feature changes.',
      ],
      afterParagraphs: ['We may modify, improve or discontinue features subject to applicable agreements and law.'],
    },
    {
      number: '11',
      title: '11. Subscription and Payment Terms',
      paragraphs: [
        'Where Briefly AI is offered as a commercial SaaS product, applicable subscription plans, pricing, billing cycles, payment methods and renewal conditions will be communicated separately.',
        'For internal organizational use by ResilienceSoft, external subscription charges do not apply unless separately agreed.',
      ],
    },
    {
      number: '12',
      title: '12. Suspension and Termination',
      paragraphs: ['We may suspend or terminate access where:'],
      bullets: [
        'These Terms are violated.',
        'Unauthorized or unlawful activities are identified.',
        'Account security is compromised.',
        'Continued access creates legal or security risks.',
      ],
      afterParagraphs: [
        'Users or customers may request account termination according to the applicable organizational or subscription arrangements.',
        'Data handling after termination will follow the Privacy Policy and applicable agreements.',
      ],
    },
    {
      number: '13',
      title: '13. Limitation of Liability',
      paragraphs: ['To the maximum extent permitted by applicable law, ResilienceSoft shall not be responsible for:'],
      bullets: [
        'Decisions made solely on unverified AI-generated documents.',
        'Errors caused by unclear, incomplete or inaccurate recordings.',
        'Losses arising from unauthorized user activity.',
        'Interruptions caused by external service providers.',
        'Failure to obtain required recording consent.',
      ],
      afterParagraphs: ['Nothing in these Terms excludes liability that cannot legally be excluded under applicable law.'],
    },
    {
      number: '14',
      title: '14. Indemnification',
      paragraphs: [
        'Users and customers are responsible for their use of Briefly AI and agree, to the extent permitted by law, to indemnify ResilienceSoft against third-party claims arising from unlawful recordings, unauthorized uploads, misuse of information or violations of these Terms.',
      ],
    },
    {
      number: '15',
      title: '15. Privacy',
      paragraphs: [
        'Your use of Briefly AI is also governed by our Privacy Policy, which explains how information is collected, stored, processed and protected.',
      ],
    },
    {
      number: '16',
      title: '16. Changes to Terms',
      paragraphs: [
        'ResilienceSoft may revise these Terms from time to time.',
        'Updated Terms will be published on the application or website. Continued use after the effective date of revised Terms will be subject to the updated Terms, to the extent permitted by law.',
      ],
    },
    {
      number: '17',
      title: '17. Governing Law and Jurisdiction',
      paragraphs: [
        'These Terms shall be governed by the laws of India.',
        'Subject to applicable law, courts having competent jurisdiction in Bilaspur, Chhattisgarh, India, shall have jurisdiction over disputes arising from these Terms.',
      ],
    },
    {
      number: '18',
      title: '18. Contact Information',
      paragraphs: [
        `${LEGAL_META.company} — Product: ${LEGAL_META.shortProduct}`,
        `Email: ${LEGAL_META.email}`,
        `Address: ${LEGAL_META.address}`,
        `Website: ${LEGAL_META.website}`,
      ],
    },
  ],
};
