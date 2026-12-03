-- 004: Drop the barangay photo columns.
--
-- The Explore Areas detail screen no longer shows a photo, so nothing reads
-- these columns any more: the /barangays/{id}/photo proxy endpoint, the
-- Places default-photo lookup in the POI refresh pipeline, and the admin
-- "Photo URL override" field were all removed. Run this once against the
-- Supabase SQL editor.

alter table barangays
    drop column if exists photo_url,
    drop column if exists photo_source,
    drop column if exists places_photo_reference;
