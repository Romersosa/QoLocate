-- 005: Record the consent a user gives at registration.
--
-- The Data Privacy Act treats consent as something the controller must be
-- able to evidence, so gating the mobile "Create Account" button behind a
-- checkbox is not by itself enough: we store when consent was given and
-- which version of the documents it was given against.
--
-- The timestamp is stamped by the server rather than sent by the client, so
-- a wrong device clock cannot corrupt the record.
--
-- data_processing_consent is kept separate from the terms acceptance on
-- purpose. Section 13(a) wants consent to processing sensitive personal
-- information -- relationship status, in our case -- to be specific rather
-- than bundled into a single blanket "I agree", and two columns are what
-- lets us show that it was.
--
-- Run this once against the Supabase SQL editor.

alter table users
    add column if not exists consent_accepted_at timestamptz,
    add column if not exists consent_policy_version text,
    add column if not exists data_processing_consent boolean not null default false;

comment on column users.consent_accepted_at is
    'Server time at which the user accepted the Terms and Privacy Policy and confirmed being at least 18. Null for accounts created before consent was recorded.';

comment on column users.consent_policy_version is
    'Value of POLICY_VERSION in mobile/src/constants/legal.ts as it stood when consent was given.';

comment on column users.data_processing_consent is
    'The separate RA 10173 s13(a) consent to processing personal information, including relationship status, for recommendations.';
