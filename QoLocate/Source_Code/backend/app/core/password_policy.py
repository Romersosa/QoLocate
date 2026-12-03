"""Server-side password policy.

Mirrors mobile/src/utils/passwordPolicy.ts. The mobile checklist is a courtesy
to the user; this is the control. Anything that sets a password -- registration
and the reset-password flow -- validates here, so the rule cannot be skipped by
calling the API directly.

Deliberately *not* applied to login: an existing account whose password predates
this policy must still be able to sign in.
"""

import re

PASSWORD_MIN_LENGTH = 8

# (predicate, phrase used in the error message)
_RULES = [
    (lambda p: len(p) >= PASSWORD_MIN_LENGTH, f"at least {PASSWORD_MIN_LENGTH} characters"),
    (lambda p: bool(re.search(r"[A-Z]", p)), "one uppercase letter"),
    (lambda p: bool(re.search(r"[a-z]", p)), "one lowercase letter"),
    (lambda p: bool(re.search(r"[0-9]", p)), "one number"),
    (lambda p: bool(re.search(r"[^A-Za-z0-9]", p)), "one special character"),
]


def describe_password_problems(password: str) -> str | None:
    """Return a message naming every unmet rule, or None when the password passes."""
    missing = [phrase for predicate, phrase in _RULES if not predicate(password)]
    if not missing:
        return None
    if len(missing) == 1:
        listed = missing[0]
    else:
        listed = f"{', '.join(missing[:-1])} and {missing[-1]}"
    return f"Your password needs: {listed}."


def validate_password(password: str) -> str:
    """Pydantic validator body: return the password, or raise ValueError."""
    problem = describe_password_problems(password)
    if problem:
        raise ValueError(problem)
    return password
