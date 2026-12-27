-- Backward-compatible additive migration for SchoolDB Enterprise Unified
-- Communication & Automation Centre. No existing tables or columns are dropped
-- or modified. Apply during controlled rollout after review.

CREATE TYPE "CommunicationChannel" AS ENUM ('EMAIL', 'WHATSAPP', 'PUSH', 'IN_APP', 'SMS');
CREATE TYPE "CommunicationProviderType" AS ENUM ('RESEND', 'AWS_SES', 'GOOGLE_SMTP_RELAY', 'GOOGLE_GMAIL_API', 'META_WHATSAPP', 'FIREBASE_FCM', 'WEB_PUSH', 'IN_APP', 'SMS_PLACEHOLDER');
CREATE TYPE "CommunicationMessageStatus" AS ENUM ('DRAFT', 'PENDING_APPROVAL', 'SCHEDULED', 'QUEUED', 'PROCESSING', 'SENT', 'DELIVERED', 'PARTIAL', 'FAILED', 'DEAD_LETTER', 'CANCELLED', 'SUPPRESSED');
CREATE TYPE "CommunicationDeliveryStatus" AS ENUM ('QUEUED', 'PROCESSING', 'ACCEPTED', 'DELIVERED', 'BOUNCED', 'COMPLAINED', 'FAILED', 'DEAD_LETTER', 'SUPPRESSED', 'SKIPPED');
CREATE TYPE "CommunicationTemplateStatus" AS ENUM ('DRAFT', 'PENDING_APPROVAL', 'APPROVED', 'ARCHIVED');
CREATE TYPE "CommunicationSuppressionReason" AS ENUM ('HARD_BOUNCE', 'SOFT_BOUNCE', 'COMPLAINT', 'UNSUBSCRIBED', 'MANUAL_BLOCK', 'PRIVACY_POLICY');
CREATE TYPE "CommunicationEmailIntegrationType" AS ENUM ('GMAIL_OAUTH', 'SMTP_RELAY', 'IMAP_SYNC');

CREATE TABLE "CommunicationProviderConfig" (
  "id" TEXT NOT NULL,
  "schoolId" TEXT,
  "provider" "CommunicationProviderType" NOT NULL,
  "channel" "CommunicationChannel" NOT NULL,
  "displayName" VARCHAR(120) NOT NULL,
  "enabled" BOOLEAN NOT NULL DEFAULT false,
  "isPrimary" BOOLEAN NOT NULL DEFAULT false,
  "priority" INTEGER NOT NULL DEFAULT 100,
  "sendingDomain" VARCHAR(160),
  "credentialEnvRef" VARCHAR(120),
  "rateLimitPerMinute" INTEGER NOT NULL DEFAULT 60,
  "rateLimitPerDay" INTEGER NOT NULL DEFAULT 10000,
  "healthStatus" VARCHAR(32) NOT NULL DEFAULT 'UNCONFIGURED',
  "lastHealthCheckAt" TIMESTAMP(3),
  "lastError" VARCHAR(500),
  "metadata" JSONB,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "CommunicationProviderConfig_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "CommunicationProviderConfig_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "School"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX "CommunicationProviderConfig_schoolId_channel_enabled_idx" ON "CommunicationProviderConfig"("schoolId", "channel", "enabled");
CREATE INDEX "CommunicationProviderConfig_provider_enabled_idx" ON "CommunicationProviderConfig"("provider", "enabled");

CREATE TABLE "CommunicationSenderIdentity" (
  "id" TEXT NOT NULL,
  "schoolId" TEXT,
  "email" VARCHAR(254) NOT NULL,
  "displayName" VARCHAR(120) NOT NULL,
  "replyTo" VARCHAR(254),
  "identityKind" VARCHAR(32) NOT NULL DEFAULT 'ALIAS',
  "purpose" VARCHAR(160),
  "verified" BOOLEAN NOT NULL DEFAULT false,
  "isDefault" BOOLEAN NOT NULL DEFAULT false,
  "active" BOOLEAN NOT NULL DEFAULT true,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "CommunicationSenderIdentity_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "CommunicationSenderIdentity_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "School"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "CommunicationSenderIdentity_schoolId_email_key" ON "CommunicationSenderIdentity"("schoolId", "email");
CREATE INDEX "CommunicationSenderIdentity_schoolId_active_idx" ON "CommunicationSenderIdentity"("schoolId", "active");

CREATE TABLE "CommunicationTemplate" (
  "id" TEXT NOT NULL,
  "schoolId" TEXT,
  "code" VARCHAR(80) NOT NULL,
  "name" VARCHAR(160) NOT NULL,
  "category" VARCHAR(48) NOT NULL DEFAULT 'GENERAL',
  "channel" "CommunicationChannel" NOT NULL,
  "language" VARCHAR(12) NOT NULL DEFAULT 'en',
  "status" "CommunicationTemplateStatus" NOT NULL DEFAULT 'DRAFT',
  "activeVersionId" TEXT,
  "variables" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  "requiresApproval" BOOLEAN NOT NULL DEFAULT false,
  "approvedByUserId" TEXT,
  "approvedAt" TIMESTAMP(3),
  "createdByUserId" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "CommunicationTemplate_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "CommunicationTemplate_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "School"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "CommunicationTemplate_schoolId_code_channel_language_key" ON "CommunicationTemplate"("schoolId", "code", "channel", "language");
CREATE INDEX "CommunicationTemplate_schoolId_status_category_idx" ON "CommunicationTemplate"("schoolId", "status", "category");

CREATE TABLE "CommunicationTemplateVersion" (
  "id" TEXT NOT NULL,
  "templateId" TEXT NOT NULL,
  "versionNumber" INTEGER NOT NULL,
  "subject" VARCHAR(240),
  "preheader" VARCHAR(240),
  "bodyText" TEXT NOT NULL,
  "bodyHtml" TEXT,
  "ctaLabel" VARCHAR(80),
  "ctaUrlTemplate" VARCHAR(500),
  "accentColor" VARCHAR(20),
  "headerText" VARCHAR(240),
  "footerText" VARCHAR(500),
  "changeSummary" VARCHAR(300),
  "createdByUserId" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "CommunicationTemplateVersion_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "CommunicationTemplateVersion_templateId_fkey" FOREIGN KEY ("templateId") REFERENCES "CommunicationTemplate"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "CommunicationTemplateVersion_templateId_versionNumber_key" ON "CommunicationTemplateVersion"("templateId", "versionNumber");
CREATE INDEX "CommunicationTemplateVersion_templateId_createdAt_idx" ON "CommunicationTemplateVersion"("templateId", "createdAt" DESC);

CREATE TABLE "CommunicationMessage" (
  "id" TEXT NOT NULL,
  "schoolId" TEXT NOT NULL,
  "academicYearId" TEXT,
  "idempotencyKey" VARCHAR(240) NOT NULL,
  "category" VARCHAR(48) NOT NULL DEFAULT 'GENERAL',
  "eventType" VARCHAR(80),
  "sourceType" VARCHAR(60),
  "sourceId" VARCHAR(120),
  "templateId" TEXT,
  "subject" VARCHAR(240),
  "bodyPreview" VARCHAR(500),
  "bodyText" TEXT,
  "channels" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  "fallbackChannels" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  "senderEmail" VARCHAR(254),
  "audienceSummary" VARCHAR(240),
  "audienceFilter" JSONB,
  "privacyModeAtQueue" VARCHAR(32) NOT NULL DEFAULT 'STANDARD',
  "containsSensitive" BOOLEAN NOT NULL DEFAULT false,
  "status" "CommunicationMessageStatus" NOT NULL DEFAULT 'DRAFT',
  "scheduledAt" TIMESTAMP(3),
  "requiresApproval" BOOLEAN NOT NULL DEFAULT false,
  "approvedByUserId" TEXT,
  "approvedAt" TIMESTAMP(3),
  "recipientCount" INTEGER NOT NULL DEFAULT 0,
  "acceptedCount" INTEGER NOT NULL DEFAULT 0,
  "deliveredCount" INTEGER NOT NULL DEFAULT 0,
  "failedCount" INTEGER NOT NULL DEFAULT 0,
  "suppressedCount" INTEGER NOT NULL DEFAULT 0,
  "isTest" BOOLEAN NOT NULL DEFAULT false,
  "createdByUserId" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "CommunicationMessage_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "CommunicationMessage_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "School"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "CommunicationMessage_idempotencyKey_key" ON "CommunicationMessage"("idempotencyKey");
CREATE INDEX "CommunicationMessage_schoolId_status_scheduledAt_idx" ON "CommunicationMessage"("schoolId", "status", "scheduledAt");
CREATE INDEX "CommunicationMessage_schoolId_createdAt_idx" ON "CommunicationMessage"("schoolId", "createdAt" DESC);
CREATE INDEX "CommunicationMessage_schoolId_eventType_createdAt_idx" ON "CommunicationMessage"("schoolId", "eventType", "createdAt" DESC);

CREATE TABLE "CommunicationRecipient" (
  "id" TEXT NOT NULL,
  "schoolId" TEXT NOT NULL,
  "messageId" TEXT NOT NULL,
  "userId" TEXT,
  "studentId" TEXT,
  "recipientRole" VARCHAR(32),
  "displayName" VARCHAR(160),
  "destinationMasked" VARCHAR(160),
  "destinationHash" VARCHAR(128),
  "preferredChannel" "CommunicationChannel" NOT NULL,
  "resolvedChannel" "CommunicationChannel" NOT NULL,
  "language" VARCHAR(12) NOT NULL DEFAULT 'en',
  "status" "CommunicationDeliveryStatus" NOT NULL DEFAULT 'QUEUED',
  "attempts" INTEGER NOT NULL DEFAULT 0,
  "maxAttempts" INTEGER NOT NULL DEFAULT 3,
  "nextAttemptAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "ambiguousOutcome" BOOLEAN NOT NULL DEFAULT false,
  "requiresManualCheck" BOOLEAN NOT NULL DEFAULT false,
  "lastError" VARCHAR(500),
  "acceptedAt" TIMESTAMP(3),
  "deliveredAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "CommunicationRecipient_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "CommunicationRecipient_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "School"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "CommunicationRecipient_messageId_fkey" FOREIGN KEY ("messageId") REFERENCES "CommunicationMessage"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX "CommunicationRecipient_status_nextAttemptAt_idx" ON "CommunicationRecipient"("status", "nextAttemptAt");
CREATE INDEX "CommunicationRecipient_schoolId_messageId_status_idx" ON "CommunicationRecipient"("schoolId", "messageId", "status");
CREATE INDEX "CommunicationRecipient_schoolId_destinationHash_idx" ON "CommunicationRecipient"("schoolId", "destinationHash");

CREATE TABLE "CommunicationDeliveryAttempt" (
  "id" TEXT NOT NULL,
  "schoolId" TEXT NOT NULL,
  "messageId" TEXT NOT NULL,
  "recipientId" TEXT NOT NULL,
  "attemptNumber" INTEGER NOT NULL,
  "channel" "CommunicationChannel" NOT NULL,
  "provider" "CommunicationProviderType" NOT NULL,
  "providerMessageId" VARCHAR(200),
  "status" "CommunicationDeliveryStatus" NOT NULL,
  "ambiguousOutcome" BOOLEAN NOT NULL DEFAULT false,
  "httpStatus" INTEGER,
  "errorCode" VARCHAR(80),
  "errorSummary" VARCHAR(500),
  "costMicros" INTEGER NOT NULL DEFAULT 0,
  "webhookSyncedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "CommunicationDeliveryAttempt_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "CommunicationDeliveryAttempt_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "School"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "CommunicationDeliveryAttempt_messageId_fkey" FOREIGN KEY ("messageId") REFERENCES "CommunicationMessage"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "CommunicationDeliveryAttempt_recipientId_fkey" FOREIGN KEY ("recipientId") REFERENCES "CommunicationRecipient"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX "CommunicationDeliveryAttempt_provider_providerMessageId_idx" ON "CommunicationDeliveryAttempt"("provider", "providerMessageId");
CREATE INDEX "CommunicationDeliveryAttempt_schoolId_createdAt_idx" ON "CommunicationDeliveryAttempt"("schoolId", "createdAt" DESC);
CREATE INDEX "CommunicationDeliveryAttempt_recipientId_attemptNumber_idx" ON "CommunicationDeliveryAttempt"("recipientId", "attemptNumber");

CREATE TABLE "CommunicationSuppression" (
  "id" TEXT NOT NULL,
  "schoolId" TEXT,
  "channel" "CommunicationChannel" NOT NULL,
  "destinationHash" VARCHAR(128) NOT NULL,
  "destinationMask" VARCHAR(160) NOT NULL,
  "reason" "CommunicationSuppressionReason" NOT NULL,
  "source" VARCHAR(80),
  "notes" VARCHAR(500),
  "active" BOOLEAN NOT NULL DEFAULT true,
  "expiresAt" TIMESTAMP(3),
  "createdByUserId" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "CommunicationSuppression_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "CommunicationSuppression_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "School"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "CommunicationSuppression_schoolId_channel_destinationHash_key" ON "CommunicationSuppression"("schoolId", "channel", "destinationHash");
CREATE INDEX "CommunicationSuppression_channel_destinationHash_active_idx" ON "CommunicationSuppression"("channel", "destinationHash", "active");

CREATE TABLE "CommunicationEvent" (
  "id" TEXT NOT NULL,
  "schoolId" TEXT NOT NULL,
  "academicYearId" TEXT,
  "eventType" VARCHAR(80) NOT NULL,
  "sourceType" VARCHAR(60) NOT NULL,
  "sourceId" VARCHAR(120) NOT NULL,
  "idempotencyKey" VARCHAR(240) NOT NULL,
  "payload" JSONB,
  "status" VARCHAR(24) NOT NULL DEFAULT 'PENDING',
  "error" VARCHAR(500),
  "processedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "CommunicationEvent_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "CommunicationEvent_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "School"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "CommunicationEvent_idempotencyKey_key" ON "CommunicationEvent"("idempotencyKey");
CREATE INDEX "CommunicationEvent_schoolId_status_createdAt_idx" ON "CommunicationEvent"("schoolId", "status", "createdAt");
CREATE INDEX "CommunicationEvent_eventType_createdAt_idx" ON "CommunicationEvent"("eventType", "createdAt" DESC);

CREATE TABLE "CommunicationConsent" (
  "id" TEXT NOT NULL,
  "schoolId" TEXT NOT NULL,
  "userId" TEXT,
  "studentId" TEXT,
  "channel" "CommunicationChannel" NOT NULL,
  "category" VARCHAR(48) NOT NULL DEFAULT 'ALL',
  "optedIn" BOOLEAN NOT NULL DEFAULT true,
  "quietHoursStart" INTEGER,
  "quietHoursEnd" INTEGER,
  "language" VARCHAR(12) NOT NULL DEFAULT 'en',
  "source" VARCHAR(48) NOT NULL DEFAULT 'USER',
  "updatedByUserId" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "CommunicationConsent_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "CommunicationConsent_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "School"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "CommunicationConsent_schoolId_userId_channel_category_key" ON "CommunicationConsent"("schoolId", "userId", "channel", "category");
CREATE INDEX "CommunicationConsent_schoolId_studentId_channel_idx" ON "CommunicationConsent"("schoolId", "studentId", "channel");

CREATE TABLE "CommunicationUsage" (
  "id" TEXT NOT NULL,
  "schoolId" TEXT NOT NULL,
  "periodMonth" VARCHAR(7) NOT NULL,
  "channel" "CommunicationChannel" NOT NULL,
  "sentCount" INTEGER NOT NULL DEFAULT 0,
  "acceptedCount" INTEGER NOT NULL DEFAULT 0,
  "deliveredCount" INTEGER NOT NULL DEFAULT 0,
  "failedCount" INTEGER NOT NULL DEFAULT 0,
  "costMicros" BIGINT NOT NULL DEFAULT 0,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "CommunicationUsage_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "CommunicationUsage_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "School"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "CommunicationUsage_schoolId_periodMonth_channel_key" ON "CommunicationUsage"("schoolId", "periodMonth", "channel");
CREATE INDEX "CommunicationUsage_periodMonth_channel_idx" ON "CommunicationUsage"("periodMonth", "channel");

CREATE TABLE "CommunicationQuota" (
  "id" TEXT NOT NULL,
  "schoolId" TEXT NOT NULL,
  "monthlyEmailLimit" INTEGER NOT NULL DEFAULT 10000,
  "monthlyWhatsappLimit" INTEGER NOT NULL DEFAULT 2000,
  "monthlySmsLimit" INTEGER NOT NULL DEFAULT 0,
  "monthlySpendLimitMicros" BIGINT NOT NULL DEFAULT 0,
  "advancedAutomation" BOOLEAN NOT NULL DEFAULT true,
  "customTemplates" BOOLEAN NOT NULL DEFAULT true,
  "principalDigests" BOOLEAN NOT NULL DEFAULT true,
  "analyticsEnabled" BOOLEAN NOT NULL DEFAULT true,
  "customSendingDomain" BOOLEAN NOT NULL DEFAULT false,
  "warningThresholdPct" INTEGER NOT NULL DEFAULT 80,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "CommunicationQuota_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "CommunicationQuota_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "School"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "CommunicationQuota_schoolId_key" ON "CommunicationQuota"("schoolId");

CREATE TABLE "CommunicationAuditLog" (
  "id" TEXT NOT NULL,
  "schoolId" TEXT NOT NULL,
  "actorUserId" TEXT,
  "actorRole" VARCHAR(32),
  "action" VARCHAR(80) NOT NULL,
  "entityType" VARCHAR(60) NOT NULL,
  "entityId" VARCHAR(120),
  "summary" VARCHAR(300) NOT NULL,
  "metadata" JSONB,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "CommunicationAuditLog_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "CommunicationAuditLog_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "School"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX "CommunicationAuditLog_schoolId_createdAt_idx" ON "CommunicationAuditLog"("schoolId", "createdAt" DESC);
CREATE INDEX "CommunicationAuditLog_action_createdAt_idx" ON "CommunicationAuditLog"("action", "createdAt" DESC);

CREATE TABLE "EmailIntegration" (
  "id" TEXT NOT NULL,
  "schoolId" TEXT,
  "provider" "CommunicationProviderType" NOT NULL,
  "integrationType" "CommunicationEmailIntegrationType" NOT NULL,
  "mailboxEmail" VARCHAR(254) NOT NULL,
  "displayName" VARCHAR(120) NOT NULL,
  "oauthSecretRef" VARCHAR(120),
  "scopes" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  "aliases" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  "enabled" BOOLEAN NOT NULL DEFAULT false,
  "healthStatus" VARCHAR(32) NOT NULL DEFAULT 'DISCONNECTED',
  "lastSyncAt" TIMESTAMP(3),
  "lastError" VARCHAR(500),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "EmailIntegration_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "EmailIntegration_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "School"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "EmailIntegration_schoolId_mailboxEmail_key" ON "EmailIntegration"("schoolId", "mailboxEmail");
CREATE INDEX "EmailIntegration_provider_enabled_idx" ON "EmailIntegration"("provider", "enabled");

CREATE TABLE "EmailThread" (
  "id" TEXT NOT NULL,
  "schoolId" TEXT NOT NULL,
  "provider" "CommunicationProviderType" NOT NULL,
  "externalThreadId" VARCHAR(200) NOT NULL,
  "lastMessageId" VARCHAR(240),
  "subject" VARCHAR(240) NOT NULL,
  "senderEmailHash" VARCHAR(128) NOT NULL,
  "senderEmailMask" VARCHAR(160) NOT NULL,
  "supportTicketId" TEXT,
  "status" VARCHAR(32) NOT NULL DEFAULT 'OPEN',
  "spamScore" INTEGER NOT NULL DEFAULT 0,
  "needsReview" BOOLEAN NOT NULL DEFAULT false,
  "messageCount" INTEGER NOT NULL DEFAULT 1,
  "lastInboundAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "lastOutboundAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "EmailThread_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "EmailThread_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "School"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "EmailThread_provider_externalThreadId_key" ON "EmailThread"("provider", "externalThreadId");
CREATE INDEX "EmailThread_schoolId_status_updatedAt_idx" ON "EmailThread"("schoolId", "status", "updatedAt" DESC);
CREATE INDEX "EmailThread_schoolId_supportTicketId_idx" ON "EmailThread"("schoolId", "supportTicketId");
