-- Invalidate pending short-lived authentication challenges issued before removal of the review bypass.
-- No school, user, membership, session, or educational record is modified.
DELETE FROM "OtpChallenge";
