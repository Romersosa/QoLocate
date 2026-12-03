import React from 'react';
import PolicyLayout, {PolicySection} from './PolicyLayout';
import {
  SUPPORT_EMAIL,
  POLICY_LAST_UPDATED,
  RESEARCH_TEAM,
  INSTITUTION,
  PROGRAM,
} from '../../constants/legal';

const SECTIONS: PolicySection[] = [
  {
    heading: 'About this app',
    paragraphs: [
      `QoLocate is an undergraduate thesis research project by ${RESEARCH_TEAM} of the ${PROGRAM} program at ${INSTITUTION}, estimating quality of life across the cities of Metro Manila. It is provided free of charge for academic, research and informational purposes, and it is not a commercial product.`,
      'By creating an account and using the app, you agree to these terms. If you do not agree with them, please do not use the app.',
    ],
  },
  {
    heading: 'Who may use it',
    paragraphs: [
      'You must be at least 18 years old to create an account. By registering you confirm that you are, and that the details you give us — including income, gender, relationship status and household information — are accurate and given in good faith.',
      'The recommendations are only ever as good as what you tell the app, so inaccurate details produce inaccurate results. We may suspend an account that we believe was registered with false information.',
    ],
  },
  {
    heading: 'Your account',
    bullets: [
      'Give accurate registration details and keep your password confidential.',
      'You are responsible for activity that happens under your account.',
      'One person, one account. Do not share your login or impersonate anyone else.',
      'Tell us promptly if you believe your account has been accessed without your permission.',
    ],
  },
  {
    heading: 'Your personal data',
    paragraphs: [
      'To produce a recommendation the app has to process personal information about you — your priority domains, household size, monthly income, workplace city, commute tolerance, school-age children and relationship status. Using the app means consenting to that processing.',
      'What is collected, why, where it goes, how long it is kept and what rights you hold over it are set out in full in the Privacy Policy, which is written to align with the Data Privacy Act of 2012. Please read it; it forms part of these terms.',
    ],
  },
  {
    heading: 'What the scores are, and are not',
    paragraphs: [
      'QoLocate scores are research estimates. They combine published government and institutional statistics into a composite index, and they describe cities relative to one another within Metro Manila — not against any national or international benchmark.',
      'A score is not a valuation, a safety rating, a survey of any specific street or building, or professional advice of any kind. Conditions vary enormously within a single city, and data behind a domain may be several years old or, where per-city open data does not exist, derived from research constants. The Data Sources screen states exactly what sits behind each domain.',
    ],
  },
  {
    heading: 'Do not rely on this for major decisions',
    paragraphs: [
      'Please do not use QoLocate as the basis for deciding where to live, where to buy or rent property, where to send a child to school, or any other significant financial, legal, medical or personal decision. Verify anything that matters against primary sources and professional advice. Rent figures shown for areas are indicative ranges gathered from public listings, not surveyed or guaranteed prices.',
    ],
  },
  {
    heading: 'AI-generated content',
    paragraphs: [
      'The written explanations, comparisons and recommendations in this app are produced by a large language model. Such models can be wrong, can misstate figures, and can present a confident tone regardless of accuracy. Treat this text as an interpretation aid, not as fact, and rely on the underlying indicators and their cited sources instead.',
    ],
  },
  {
    heading: 'Comments you submit',
    paragraphs: [
      'You may share observations about a city. Comments are reviewed by a moderator before publication, and we may decline or remove any of them.',
      'Do not post anything unlawful, hateful, harassing, defamatory, commercial, or that identifies a private individual or address. Write about places, not people. By submitting a comment you confirm it is your own and you allow it to be displayed in the app and used as context for generated summaries.',
    ],
  },
  {
    heading: 'Acceptable use',
    bullets: [
      'Do not attempt to break, overload, probe or gain unauthorised access to the app, its servers, or another user’s account or data.',
      'Do not reverse-engineer, decompile, scrape or bulk-extract the app, its data or its source code, or resell any of it.',
      'Do not use bots, scrapers or other automated means to interact with the app.',
      'Do not upload malicious code or content.',
      'Do not use the app to build a competing dataset without permission.',
      'Third-party data displayed in the app remains subject to the terms of its original publisher.',
    ],
  },
  {
    heading: 'Services we depend on',
    paragraphs: [
      'QoLocate runs on third-party infrastructure — among them Supabase, Render, Hugging Face, Google Places and Open-Meteo — each governed by its own terms and privacy practices, and none of it under our direct control. Their availability and behaviour are not something we can promise or be held to. The Privacy Policy lists them and explains what each one receives.',
    ],
  },
  {
    heading: 'Availability, and the life of this project',
    paragraphs: [
      'This is a student project running on free-tier infrastructure. The service may be slow, interrupted, reset, or withdrawn entirely without notice, and no uptime is promised.',
      'It also has a defined end. Features, availability and the service itself may change or stop at any time, including once the thesis has been defended and graded, and the data may be deleted at that point. Nothing here commits us to maintaining the app beyond the research.',
    ],
  },
  {
    heading: 'Intellectual property',
    paragraphs: [
      `The app — its name, design, logo and source code — belongs to ${RESEARCH_TEAM} and ${INSTITUTION}. You may not copy, modify, distribute or create derivative works from it without written permission.`,
      'You keep ownership of the information you submit. You grant us only a limited, non-exclusive licence to use it for operating the app’s features and for the academic research this project exists to carry out.',
      'The underlying statistics belong to their respective publishers — the Philippine Statistics Authority, the Bureau of Local Government Finance, the Department of Health and others credited on the Data Sources screen — and are used here for academic purposes.',
    ],
  },
  {
    heading: 'No warranty',
    paragraphs: [
      'The app is provided "as is" and "as available", without warranties of any kind, express or implied, including accuracy or reliability of any recommendation, fitness for a particular purpose, or uninterrupted and error-free operation.',
      'As a student thesis project, QoLocate has not undergone commercial-grade security auditing or quality assurance. You use it at your own risk.',
    ],
  },
  {
    heading: 'Limitation of liability',
    paragraphs: [
      `To the fullest extent permitted by law, ${RESEARCH_TEAM} and ${INSTITUTION} accept no liability for any direct, indirect, incidental or consequential loss arising from your use of the app — including any decision you make on the strength of a score, comparison or AI-written recommendation, and including data loss or unauthorised access beyond the reasonable security measures described in the Privacy Policy.`,
      'Nothing in these terms limits any liability that cannot lawfully be limited.',
    ],
  },
  {
    heading: 'Ending your use',
    paragraphs: [
      'You may stop using QoLocate at any time and request deletion of your account by email. We may suspend or terminate an account that breaches these terms, and all accounts may be closed when the research concludes.',
    ],
  },
  {
    heading: 'Governing law and changes',
    paragraphs: [
      'These terms are governed by the laws of the Republic of the Philippines.',
      'We may revise these terms. If they change materially, the last-updated date above will change with them, and continuing to use the app means accepting the revised terms.',
    ],
  },
];

const TermsOfServiceScreen: React.FC = () => (
  <PolicyLayout
    summary="In short: QoLocate is a free student research project for adults. Its scores and AI-written summaries are estimates, not advice — please don't rely on them for decisions about where to live, buy or study."
    lastUpdated={POLICY_LAST_UPDATED}
    sections={SECTIONS}
    contactEmail={SUPPORT_EMAIL}
  />
);

export default TermsOfServiceScreen;
