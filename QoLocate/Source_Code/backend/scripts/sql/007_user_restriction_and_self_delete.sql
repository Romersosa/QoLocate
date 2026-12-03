-- Account moderation and self-service deletion (2026-10-10).
-- Run manually in the Supabase SQL editor (this repo has no migration tooling).
--
-- Admins no longer delete accounts. They can:
--   * deactivate (users.is_active = false): the account cannot log in or use the app;
--   * restrict  (users.is_restricted = true): the account can use the app but
--     cannot post resident comments.
-- Users delete their own account from the app.

alter table users add column if not exists is_restricted boolean not null default false;

-- When a user deletes their account, their APPROVED comments stay visible as
-- part of the city's public record (as the Privacy Policy states) but are
-- anonymised: the link to the deleted account is cleared. That needs the
-- author column to accept NULL.
alter table city_comments alter column user_id drop not null;
