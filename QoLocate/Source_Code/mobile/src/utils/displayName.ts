/**
 * Greetings should use the name the user gave us at registration, not the stem
 * of their email address — "Hi, elderblood1" reads like a leaked username.
 * `full_name` is collected on the register screen, but accounts created before
 * that column existed have it null, so the email local-part stays as a
 * last-resort fallback rather than disappearing.
 */

import {User} from '../types';

/** First token of the user's full name: "Juan Dela Cruz" -> "Juan". */
export function getFirstName(
  user?: User | null,
  fallback: string = 'there',
): string {
  const fromFullName = user?.fullName?.trim().split(/\s+/)[0];
  if (fromFullName) {
    return fromFullName;
  }
  const fromEmail = user?.email?.split('@')[0];
  return fromEmail || fallback;
}

/** Whole name where there is room for it, e.g. the profile header. */
export function getDisplayName(
  user?: User | null,
  fallback: string = 'there',
): string {
  const fullName = user?.fullName?.trim();
  if (fullName) {
    return fullName;
  }
  const fromEmail = user?.email?.split('@')[0];
  return fromEmail || fallback;
}
