import React from 'react';
import PolicyLayout, {PolicySection} from './PolicyLayout';
import {
  SUPPORT_EMAIL,
  POLICY_LAST_UPDATED,
  RESEARCH_TEAM,
  INSTITUTION,
  PROGRAM,
} from '../../constants/legal';

/**
 * Written to align with the Data Privacy Act of 2012 (RA 10173): it names the
 * Personal Information Controller, states a lawful basis for each kind of
 * processing, flags the one sensitive personal information field we hold, and
 * lists the data subject rights in Sections 16 and 18.
 *
 * Every factual claim below is checked against what the code actually does. If
 * the app starts collecting something new — a device permission, an analytics
 * SDK, a new field on `user_preferences` — this file must change with it.
 */
const SECTIONS: PolicySection[] = [
  {
    heading: 'Who we are',
    paragraphs: [
      `QoLocate is an academic research prototype: a Quality of Life prediction app covering the 16 cities and one municipality of Metro Manila, built as an undergraduate thesis project by ${RESEARCH_TEAM} of the ${PROGRAM} program at ${INSTITUTION}. It is not a commercial product, and it is not sold, licensed or monetised.`,
      `For the purposes of the Data Privacy Act of 2012 (Republic Act No. 10173), ${RESEARCH_TEAM} is the Personal Information Controller for the data described here, and can be reached at the address at the end of this document.`,
    ],
  },
  {
    heading: 'The basis on which we process your data',
    paragraphs: [
      'We process your personal information with your consent, given under Section 12(a) of the Act when you create an account and choose to fill in your profile. Your relationship status is sensitive personal information, and we process it only with the separate consent contemplated by Section 13(a).',
      'A narrow set of processing rests instead on our legitimate interest under Section 12(f): keeping your session active, moderating submitted comments, and counting AI generations per account to cap runaway cost. None of it is used to profile you for any purpose beyond the app.',
      'Consent can be withdrawn. Clearing a profile field stops us using it; deleting your account stops all of it. Neither is retroactive — it does not undo processing that already, lawfully, happened.',
    ],
  },
  {
    heading: 'What we collect',
    paragraphs: ['When you create an account and use the app, we store:'],
    bullets: [
      'Account details — your email address, first and last name, and gender. Your password is handled by our authentication provider and is never stored by us in readable form.',
      'Your preference profile — the domains you prioritise, household size, monthly income, workplace city, commute tolerance, number of school-age children, and relationship status. These are what make a recommendation personal to you; all of them are optional and you can change them at any time.',
      'Anything you write — comments you submit about a city, which are reviewed by a moderator before they appear to anyone else.',
      'A daily count of AI generations per account, used only to cap runaway usage cost.',
    ],
  },
  {
    heading: 'Sensitive personal information',
    paragraphs: [
      'Section 3(l) of the Act treats marital status as sensitive personal information. The relationship status in your profile falls into that category, so it carries the stricter protection the Act requires: we ask for it only to tailor recommendations, we never disclose it, and it is never included in anything shown to another user.',
      'The field is optional. Leaving it blank costs you nothing but a little precision in your recommendations, and it is the simplest way to keep sensitive information out of the system entirely.',
      'We do not collect any other category of sensitive personal information — no health records, no religious or political affiliation, no government-issued identifiers, and no financial account numbers.',
    ],
  },
  {
    heading: 'What we do not collect',
    paragraphs: [
      'QoLocate does not request or collect your device location. The app has no location permission, and city and area information is chosen by you, never sensed from your device.',
      'We do not collect your contacts, photos, files, or payment details. There are no advertising identifiers, no third-party analytics SDKs, no ad networks, and no tracking across other apps or websites. We do not sell or rent your data to anyone, and we do not use it for advertising.',
    ],
  },
  {
    heading: 'What stays on your device',
    paragraphs: [
      'Your sign-in token and your matched city are stored locally on your device so you stay signed in between sessions. Signing out clears the stored token.',
    ],
  },
  {
    heading: 'How your information is used',
    paragraphs: [
      'We collect only what these purposes need, and we use it for nothing else — the proportionality and purpose-limitation principles in Section 11 of the Act:',
    ],
    bullets: [
      'To sign you in and keep your session active.',
      'To match you to cities and produce recommendations and comparisons based on your profile.',
      'To generate the written explanations you see beside each score.',
      'To moderate submitted comments before they are published.',
    ],
  },
  {
    heading: 'Services we rely on',
    paragraphs: [
      'QoLocate is built on third-party infrastructure. Each of these receives only what it needs to do its job:',
    ],
    bullets: [
      'Supabase — stores the database and handles sign-in and one-time-passcode emails. It holds your account details and preference profile.',
      'Render — hosts the backend server that the app talks to. Servers are located in the United States.',
      'Hugging Face Inference Providers — generates the written explanations, using the Llama 3.1 model. See the section below for exactly what is sent.',
      'Google Places — supplies nearby facilities for area-level browsing. No information about you is sent; requests concern places, not people.',
      'CARTO and OpenStreetMap — supply the map background tiles. As with loading any web image, your device IP address is visible to them.',
      'Open-Meteo — supplies air-quality data for cities. No information about you is sent.',
    ],
  },
  {
    heading: 'Processing outside the Philippines',
    paragraphs: [
      'Some of the services above run on servers outside the Philippines, chiefly in the United States. Sending your data there is necessary for the app to function, and you consent to it by using the app.',
      'Section 21 of the Act makes us accountable for your information even once it has been transferred. We remain responsible for it in the hands of these providers, we use each one under its own published terms and security commitments, and we send each only the minimum it needs.',
    ],
  },
  {
    heading: 'What is sent to the AI service',
    paragraphs: [
      'This is worth stating plainly. When the app generates an explanation, comparison or recommendation for you, it sends a written prompt to Hugging Face that includes the details from your preference profile: your priority domains, household size, monthly income figure, workplace city, commute tolerance, number of school-age children, and relationship status. Approved resident comments about the city are included too.',
      'Your name, email address and gender are never included in these prompts. The generated text is cached on our server so the same request does not need to be regenerated; the cache is keyed by a one-way hash of the prompt.',
      'If you would rather not have your income or household details sent to an AI service, you can leave those fields blank in your profile. The app still works; recommendations are simply less specific.',
    ],
  },
  {
    heading: 'How long we keep it, and how we dispose of it',
    paragraphs: [
      'Account details and preferences are kept for as long as your account exists. Approved city comments remain visible as part of the public record for that city, and stay in place even if the account behind them is deleted, because they are attributed to a place rather than to a person.',
      'Because this is a thesis project with a finite lifetime, the research database will be deleted once the study concludes and the thesis has been defended and graded. Any data retained beyond that point for academic verification is anonymised first, so that it can no longer be traced back to you.',
    ],
  },
  {
    heading: 'Your rights under the Data Privacy Act',
    paragraphs: [
      'Sections 16 and 18 of the Act give you rights over your information, and we will honour all of them:',
    ],
    bullets: [
      'To be informed — to know that your data is being processed, and why, which is what this document is for.',
      'To access — to be given a copy of what we hold about you, and to be told where it came from and who it has been disclosed to.',
      'To rectify — to correct anything inaccurate or out of date. Most of it you can edit yourself from the Profile screen, immediately.',
      'To erasure or blocking — to have your data removed, or its processing suspended, where it is incomplete, outdated, unlawfully obtained, or no longer necessary.',
      'To object — to refuse processing, including by withdrawing the consent you gave, or to decline the automated profiling behind your recommendations.',
      'To data portability — to receive your account and profile data in a structured, commonly used electronic format.',
      'To damages — to be indemnified for harm caused by inaccurate, incomplete, unlawfully obtained or unauthorised use of your data.',
    ],
  },
  {
    heading: 'Exercising your rights, and complaints',
    paragraphs: [
      'Edit or clear any part of your preference profile from the Profile screen at any time, and sign out to clear your session from the device. You can permanently delete your account yourself from Profile, then Account Settings, then Delete Account. For anything else — a copy of your data or its correction — email us at the address below. We will acknowledge your request promptly and act on it within a reasonable period.',
      'If you believe we have mishandled your information, we would like the chance to put it right first. You are also entitled to complain directly to the National Privacy Commission, the body that enforces the Act, at privacy.gov.ph or complaints@privacy.gov.ph.',
    ],
  },
  {
    heading: 'Security, and its limits',
    paragraphs: [
      'Data is transmitted over encrypted connections, passwords are handled by our authentication provider rather than stored by us, and access to the database is restricted to the research team. That said, this is a student research prototype rather than a hardened commercial system, and no service can promise perfect security. Please do not enter information you would consider highly sensitive.',
      'If a breach affecting your personal information does occur, we will notify the National Privacy Commission and every affected user within seventy-two hours of becoming aware of it, as Section 20 of the Act and the Commission’s rules require.',
    ],
  },
  {
    heading: 'Age',
    paragraphs: [
      'QoLocate is for adults. You must be at least 18 years old to create an account, and we do not knowingly collect information from anyone younger. If we learn that we hold a minor’s data, we will delete it.',
      'Note that the count of school-age children in your profile is a household figure you enter yourself. It is not information about a child, and no child is identified by it.',
    ],
  },
  {
    heading: 'Changes to this policy',
    paragraphs: [
      'If the app begins collecting, using or sharing something not described here, this policy will be updated and the last-updated date above will change with it.',
    ],
  },
];

const PrivacyPolicyScreen: React.FC = () => (
  <PolicyLayout
    summary="In short: we store the account and preference details you give us so the app can personalise recommendations. We do not collect your location, we do not use analytics or advertising, and we never sell your data. Your rights under the Data Privacy Act of 2012 are set out below."
    lastUpdated={POLICY_LAST_UPDATED}
    sections={SECTIONS}
    contactEmail={SUPPORT_EMAIL}
  />
);

export default PrivacyPolicyScreen;
