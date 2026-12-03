/**
 * The single definition of what makes a password acceptable.
 *
 * Registration, the password-reset flow and the live checklist all read from
 * here, so the rule a user is shown is by construction the rule they are
 * judged against. The backend enforces the same policy independently — a
 * client-side check is a courtesy to the user, not a security control.
 */

export const PASSWORD_MIN_LENGTH = 8;

export type PasswordRule = {
  key: string;
  label: string;
  test: (password: string) => boolean;
};

export const PASSWORD_RULES: PasswordRule[] = [
  {
    key: 'length',
    label: `At least ${PASSWORD_MIN_LENGTH} characters`,
    test: p => p.length >= PASSWORD_MIN_LENGTH,
  },
  {
    key: 'uppercase',
    label: 'One uppercase letter',
    test: p => /[A-Z]/.test(p),
  },
  {
    key: 'lowercase',
    label: 'One lowercase letter',
    test: p => /[a-z]/.test(p),
  },
  {
    key: 'number',
    label: 'One number',
    test: p => /[0-9]/.test(p),
  },
  {
    key: 'special',
    label: 'One special character (e.g. !@#$)',
    test: p => /[^A-Za-z0-9]/.test(p),
  },
];

export const isPasswordValid = (password: string): boolean =>
  PASSWORD_RULES.every(rule => rule.test(password));

/**
 * A single sentence naming everything still missing, for the error banner
 * shown when someone submits anyway. Returns null when the password passes.
 */
export const describePasswordProblems = (password: string): string | null => {
  const failed = PASSWORD_RULES.filter(rule => !rule.test(password));
  if (failed.length === 0) {
    return null;
  }
  // "needs an uppercase letter", "needs a number and an uppercase letter", ...
  const parts = failed.map(rule => rule.label.toLowerCase());
  const list =
    parts.length === 1
      ? parts[0]
      : `${parts.slice(0, -1).join(', ')} and ${parts[parts.length - 1]}`;
  return `Your password needs: ${list}.`;
};
