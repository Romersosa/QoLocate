# QoLocate transactional email templates

These are the emails Supabase Auth sends when a user registers, asks for a new
code, or resets a password. They are **not** read by the backend at runtime —
Supabase stores its own copy — so editing a file here changes nothing until it
is pasted into the dashboard. They live in the repo so the wording is
reviewable and versioned rather than existing only in a web form.

## Where to paste

Supabase Dashboard → **Authentication** → **Emails** → Templates.

| File                 | Template in Supabase | Sent when                                                        |
| -------------------- | -------------------- | ---------------------------------------------------------------- |
| `confirm_signup.html`| **Confirm signup**   | A brand-new address registers.                                    |
| `magic_link.html`    | **Magic Link**       | Resending a code, registering with an address already in `auth.users`, and **password resets**. |

Set the subject lines to:

- Confirm signup → `Verify your QoLocate email`
- Magic Link → `Your QoLocate verification code`

Keep them short and free of `Re:`, exclamation marks and ALL CAPS — those are
the things that push a Gmail-relayed message toward spam.

## Why password resets use the Magic Link template

`auth_service.forgot_password()` calls `_send_otp()`, which is
`supabase.auth.sign_in_with_otp()` — the same call registration uses. Supabase
therefore never reaches its **Reset Password** template, and the Magic Link
wording has to cover both cases. That is why it says "verification code" rather
than "password reset code", and why its security note mentions resets.

To split them properly: change `forgot_password()` to
`reset_password_email()`, then change `reset_password()`'s `verify_otp` call
from `"type": "email"` to `"type": "recovery"`. Both must change together, and
it needs testing against a real inbox — the OTP type is what Supabase validates
against.

## Constraints these templates respect

- **`{{ .Token }}`, never `{{ .ConfirmationURL }}`.** The app verifies a
  six-digit code; a link-based template would send users somewhere the app
  cannot complete.
- **Tables and inline styles only.** Outlook ignores `<style>` blocks, flexbox
  and grid.
- **No remote images.** Many clients block them by default, so the wordmark is
  live text. Nothing here can render as a broken-image icon.
- **A preheader.** The hidden first line controls the grey preview text next to
  the subject in the inbox; without it clients pull the first visible text,
  which reads badly.

## The 60-minute expiry claim

Both templates tell the user the code expires in 60 minutes. That must match
**Authentication → Sign In / Providers → Email → Email OTP Expiration**
(3600 seconds by default). If that setting is changed, change the two
`This code expires in 60 minutes.` lines with it.

## Sending limits

Email goes out through the custom Gmail SMTP configured on the project
(`qolocate.app@gmail.com`). Supabase's free tier rate-limits OTPs to roughly
**4 per hour per address** and **30 per hour** overall, so test with a fresh
address rather than resending to the same one.
