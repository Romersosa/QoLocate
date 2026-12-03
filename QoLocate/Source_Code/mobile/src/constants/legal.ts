/**
 * Shared constants for the Privacy Policy and Terms of Service screens.
 *
 * Bump POLICY_LAST_UPDATED whenever either document changes materially — both
 * screens display it, and both documents promise that it moves when they do.
 */

/**
 * The Data Privacy Act requires the Personal Information Controller to be
 * identifiable, so these three strings are quoted verbatim in the Privacy
 * Policy and the Terms.
 */
export const RESEARCH_TEAM = 'the QoLocate thesis group';
export const INSTITUTION = 'STI College';
export const PROGRAM = 'BS in Computer Science';

/** Where data subject requests and questions about either document go. */
export const SUPPORT_EMAIL = 'qolocate.app@gmail.com';

export const POLICY_LAST_UPDATED = '10 September 2026';

/**
 * Sent with every registration and stored against the account, so we can say
 * which wording a given user actually consented to. Bump it together with
 * POLICY_LAST_UPDATED whenever either document changes materially.
 */
export const POLICY_VERSION = '2026-09-10';
