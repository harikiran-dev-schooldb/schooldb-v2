-- Emergency access revocation must be able to invalidate pending and delivered
-- requests without altering their original expiry or destroying audit history.
ALTER TABLE "ContactRevealRequest" DROP CONSTRAINT "contact_reveal_request_status";
ALTER TABLE "ContactRevealRequest" ADD CONSTRAINT "contact_reveal_request_status"
  CHECK ("status" IN ('PENDING','DELIVERED','CONSUMED','EXPIRED','REVOKED'));
