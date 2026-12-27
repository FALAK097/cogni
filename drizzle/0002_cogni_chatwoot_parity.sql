CREATE TABLE `automation_rule` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`trigger` text DEFAULT 'MESSAGE_RECEIVED' NOT NULL,
	`conditions` text DEFAULT '[]' NOT NULL,
	`actions` text DEFAULT '[]' NOT NULL,
	`active` integer DEFAULT true NOT NULL,
	`lastRunAt` text,
	`createdAt` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	`updatedAt` text NOT NULL,
	`workspaceId` text NOT NULL,
	FOREIGN KEY (`workspaceId`) REFERENCES `workspace`(`id`) ON UPDATE cascade ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `automation_rule_workspace_active_idx` ON `automation_rule` (`workspaceId`,`active`);--> statement-breakpoint
CREATE INDEX `automation_rule_workspace_trigger_idx` ON `automation_rule` (`workspaceId`,`trigger`);--> statement-breakpoint
CREATE TABLE `csat_response` (
	`id` text PRIMARY KEY NOT NULL,
	`rating` integer NOT NULL,
	`comment` text,
	`createdAt` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	`workspaceId` text NOT NULL,
	`conversationId` text NOT NULL,
	FOREIGN KEY (`workspaceId`) REFERENCES `workspace`(`id`) ON UPDATE cascade ON DELETE cascade,
	FOREIGN KEY (`conversationId`) REFERENCES `conversation`(`id`) ON UPDATE cascade ON DELETE cascade,
	CONSTRAINT "csat_response_rating_check" CHECK("csat_response"."rating" between 1 and 5)
);
--> statement-breakpoint
CREATE UNIQUE INDEX `csat_response_workspace_conversation_key` ON `csat_response` (`workspaceId`,`conversationId`);--> statement-breakpoint
CREATE INDEX `csat_response_workspace_createdAt_idx` ON `csat_response` (`workspaceId`,`createdAt`);--> statement-breakpoint
PRAGMA foreign_keys=OFF;--> statement-breakpoint
CREATE TABLE `__new_conversation_qa_evaluation` (
	`id` text PRIMARY KEY NOT NULL,
	`workspaceId` text NOT NULL,
	`conversationId` text NOT NULL,
	`version` integer NOT NULL,
	`status` text DEFAULT 'QUEUED' NOT NULL,
	`trigger` text NOT NULL,
	`publicMessageAt` text NOT NULL,
	`helpfulness` integer,
	`grounding` integer,
	`sentiment` text,
	`topics` text DEFAULT '[]' NOT NULL,
	`escalationOutcome` text,
	`reasonCodes` text DEFAULT '[]' NOT NULL,
	`lowScore` integer,
	`modelProvider` text,
	`modelName` text,
	`inputTokens` integer,
	`outputTokens` integer,
	`errorCode` text,
	`createdAt` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	`completedAt` text,
	FOREIGN KEY (`workspaceId`) REFERENCES `workspace`(`id`) ON UPDATE cascade ON DELETE cascade,
	FOREIGN KEY (`workspaceId`,`conversationId`) REFERENCES `conversation`(`workspaceId`,`id`) ON UPDATE cascade ON DELETE cascade,
	CONSTRAINT "conversation_qa_evaluation_version_check" CHECK("__new_conversation_qa_evaluation"."version" > 0),
	CONSTRAINT "conversation_qa_evaluation_status_check" CHECK("__new_conversation_qa_evaluation"."status" in ('QUEUED', 'RUNNING', 'COMPLETED', 'FAILED', 'SKIPPED', 'STALE')),
	CONSTRAINT "conversation_qa_evaluation_trigger_check" CHECK("__new_conversation_qa_evaluation"."trigger" in ('CLOSED', 'INACTIVE')),
	CONSTRAINT "conversation_qa_evaluation_scores_check" CHECK(("__new_conversation_qa_evaluation"."helpfulness" is null or "__new_conversation_qa_evaluation"."helpfulness" between 1 and 5) and ("__new_conversation_qa_evaluation"."grounding" is null or "__new_conversation_qa_evaluation"."grounding" between 1 and 5)),
	CONSTRAINT "conversation_qa_evaluation_result_check" CHECK(("__new_conversation_qa_evaluation"."status" <> 'COMPLETED' or ("__new_conversation_qa_evaluation"."helpfulness" is not null and "__new_conversation_qa_evaluation"."grounding" is not null and "__new_conversation_qa_evaluation"."sentiment" is not null and "__new_conversation_qa_evaluation"."escalationOutcome" is not null and "__new_conversation_qa_evaluation"."lowScore" in (0, 1) and "__new_conversation_qa_evaluation"."lowScore" = (case when "__new_conversation_qa_evaluation"."grounding" < 3 or "__new_conversation_qa_evaluation"."escalationOutcome" = 'MISSED' or "__new_conversation_qa_evaluation"."helpfulness" + "__new_conversation_qa_evaluation"."grounding" < 6 then 1 else 0 end)))),
	CONSTRAINT "conversation_qa_evaluation_sentiment_check" CHECK("__new_conversation_qa_evaluation"."sentiment" is null or "__new_conversation_qa_evaluation"."sentiment" in ('positive', 'neutral', 'negative', 'mixed')),
	CONSTRAINT "conversation_qa_evaluation_escalation_check" CHECK("__new_conversation_qa_evaluation"."escalationOutcome" is null or "__new_conversation_qa_evaluation"."escalationOutcome" in ('NONE', 'RESOLVED', 'PENDING', 'MISSED', 'NOT_APPLICABLE')),
	CONSTRAINT "conversation_qa_evaluation_topics_check" CHECK(json_valid("__new_conversation_qa_evaluation"."topics") = 1 and json_type("__new_conversation_qa_evaluation"."topics") = 'array' and json_array_length("__new_conversation_qa_evaluation"."topics") <= 3),
	CONSTRAINT "conversation_qa_evaluation_reason_codes_check" CHECK(json_valid("__new_conversation_qa_evaluation"."reasonCodes") = 1 and json_type("__new_conversation_qa_evaluation"."reasonCodes") = 'array' and json_array_length("__new_conversation_qa_evaluation"."reasonCodes") <= 4),
	CONSTRAINT "conversation_qa_evaluation_model_check" CHECK(("__new_conversation_qa_evaluation"."modelProvider" is null or "__new_conversation_qa_evaluation"."modelProvider" in ('OPENAI', 'OPENROUTER')) and ("__new_conversation_qa_evaluation"."modelName" is null or length("__new_conversation_qa_evaluation"."modelName") between 1 and 256)),
	CONSTRAINT "conversation_qa_evaluation_usage_check" CHECK(("__new_conversation_qa_evaluation"."inputTokens" is null or "__new_conversation_qa_evaluation"."inputTokens" >= 0) and ("__new_conversation_qa_evaluation"."outputTokens" is null or "__new_conversation_qa_evaluation"."outputTokens" >= 0)),
	CONSTRAINT "conversation_qa_evaluation_error_code_check" CHECK("__new_conversation_qa_evaluation"."errorCode" is null or "__new_conversation_qa_evaluation"."errorCode" = 'EVALUATION_FAILED')
);
--> statement-breakpoint
INSERT INTO `__new_conversation_qa_evaluation`("id", "workspaceId", "conversationId", "version", "status", "trigger", "publicMessageAt", "helpfulness", "grounding", "sentiment", "topics", "escalationOutcome", "reasonCodes", "lowScore", "modelProvider", "modelName", "inputTokens", "outputTokens", "errorCode", "createdAt", "completedAt") SELECT "id", "workspaceId", "conversationId", "version", "status", "trigger", "publicMessageAt", "helpfulness", "grounding", "sentiment", "topics", "escalationOutcome", "reasonCodes", "lowScore", "modelProvider", "modelName", "inputTokens", "outputTokens", "errorCode", "createdAt", "completedAt" FROM `conversation_qa_evaluation`;--> statement-breakpoint
DROP TABLE `conversation_qa_evaluation`;--> statement-breakpoint
ALTER TABLE `__new_conversation_qa_evaluation` RENAME TO `conversation_qa_evaluation`;--> statement-breakpoint
PRAGMA foreign_keys=ON;--> statement-breakpoint
CREATE UNIQUE INDEX `conversation_qa_evaluation_workspace_conversation_version_key` ON `conversation_qa_evaluation` (`workspaceId`,`conversationId`,`version`);--> statement-breakpoint
CREATE INDEX `conversation_qa_evaluation_workspace_createdAt_idx` ON `conversation_qa_evaluation` (`workspaceId`,`createdAt`);--> statement-breakpoint
CREATE INDEX `conversation_qa_evaluation_workspace_status_createdAt_idx` ON `conversation_qa_evaluation` (`workspaceId`,`status`,`createdAt`);--> statement-breakpoint
CREATE TABLE `__new_widget` (
	`id` text PRIMARY KEY NOT NULL,
	`publicKey` text NOT NULL,
	`displayName` text DEFAULT 'Support' NOT NULL,
	`welcomeMessage` text DEFAULT 'Hi! How can we help?' NOT NULL,
	`inputPlaceholder` text DEFAULT 'Ask a question…' NOT NULL,
	`primaryColor` text DEFAULT '#2d6a4f' NOT NULL,
	`backgroundColor` text DEFAULT '#ffffff' NOT NULL,
	`textColor` text DEFAULT '#171717' NOT NULL,
	`borderColor` text DEFAULT '#EAECF0' NOT NULL,
	`fontFamily` text DEFAULT 'Inter' NOT NULL,
	`fontSize` text DEFAULT '14px' NOT NULL,
	`position` text DEFAULT 'bottom-right' NOT NULL,
	`launcherSize` text DEFAULT 'md' NOT NULL,
	`panelWidth` integer DEFAULT 380 NOT NULL,
	`panelHeight` integer DEFAULT 640 NOT NULL,
	`borderRadius` integer DEFAULT 20 NOT NULL,
	`borderRadiusStyle` text DEFAULT 'default' NOT NULL,
	`logoUrl` text,
	`instructions` text DEFAULT 'Answer clearly and only use information you know is reliable. If you are unsure, say so.' NOT NULL,
	`escalationKeywords` text DEFAULT 'human,agent,person,representative,support team' NOT NULL,
	`modelProvider` text DEFAULT 'OPENAI' NOT NULL,
	`modelName` text DEFAULT 'gpt-4o-mini' NOT NULL,
	`bookingEnabled` integer DEFAULT false NOT NULL,
	`bookingTimezone` text DEFAULT 'UTC' NOT NULL,
	`bookingDurationMinutes` integer DEFAULT 30 NOT NULL,
	`bookingMinimumNoticeMinutes` integer DEFAULT 60 NOT NULL,
	`bookingWorkingHours` text DEFAULT '{"start":"09:00","end":"17:00","weekdays":[1,2,3,4,5]}' NOT NULL,
	`isEnabled` integer DEFAULT true NOT NULL,
	`theme` text DEFAULT 'light' NOT NULL,
	`userBubbleColor` text DEFAULT '#2d6a4f' NOT NULL,
	`userBubbleTextColor` text DEFAULT '#ffffff' NOT NULL,
	`botBubbleColor` text DEFAULT '#f2f2f8' NOT NULL,
	`botBubbleTextColor` text DEFAULT '#171717' NOT NULL,
	`headerGradientFrom` text DEFAULT '#2d6a4f' NOT NULL,
	`headerGradientTo` text DEFAULT '#2d6a4f' NOT NULL,
	`shadowSize` text DEFAULT 'md' NOT NULL,
	`suggestions` text DEFAULT '["What services do you offer?","How can I get started?","Tell me more about pricing"]' NOT NULL,
	`hideSuggestionsOnInteract` integer DEFAULT true NOT NULL,
	`previewMessages` text DEFAULT '["Hi there! 👋","Need help with anything?"]' NOT NULL,
	`autoShowPreviewDelay` integer DEFAULT 3000 NOT NULL,
	`showBranding` integer DEFAULT true NOT NULL,
	`privacyPolicyUrl` text DEFAULT '/privacy-policy' NOT NULL,
	`enableLeadCapture` integer DEFAULT false NOT NULL,
	`leadCaptureKeywords` text DEFAULT '["contact","contact me","call me","reach me","get in touch"]' NOT NULL,
	`leadCaptureMinutesThreshold` integer DEFAULT 5 NOT NULL,
	`leadCaptureMessageThreshold` integer DEFAULT 4 NOT NULL,
	`enableBrochure` integer DEFAULT false NOT NULL,
	`brochureSuggestionText` text DEFAULT 'Receive Brochure' NOT NULL,
	`openUiEnabled` integer DEFAULT true NOT NULL,
	`avatarStyle` text DEFAULT 'WINKFOLD' NOT NULL,
	`avatarVariant` text DEFAULT 'bauhaus' NOT NULL,
	`defaultCountryCode` text DEFAULT 'US' NOT NULL,
	`emergencyPhone` text,
	`starterPrompts` text DEFAULT '[]' NOT NULL,
	`visitorCaptureConfig` text DEFAULT '{"triggerMode":"ON_FIRST_CONVO","messageThreshold":2,"intentKeywords":["quote","estimate","book","schedule","emergency","callback"],"fields":{"name":{"enabled":true,"required":true},"email":{"enabled":true,"required":true},"phone":{"enabled":true,"required":false},"address":{"enabled":false,"required":false},"zipCode":{"enabled":false,"required":false}},"customFields":[]}' NOT NULL,
	`authorizedDomains` text DEFAULT '[]' NOT NULL,
	`publishedVersion` integer DEFAULT 0 NOT NULL,
	`createdAt` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	`updatedAt` text NOT NULL,
	`workspaceId` text NOT NULL,
	FOREIGN KEY (`workspaceId`) REFERENCES `workspace`(`id`) ON UPDATE cascade ON DELETE cascade
);
--> statement-breakpoint
INSERT INTO `__new_widget`("id", "publicKey", "displayName", "welcomeMessage", "inputPlaceholder", "primaryColor", "backgroundColor", "textColor", "borderColor", "fontFamily", "fontSize", "position", "launcherSize", "panelWidth", "panelHeight", "borderRadius", "borderRadiusStyle", "logoUrl", "instructions", "escalationKeywords", "modelProvider", "modelName", "bookingEnabled", "bookingTimezone", "bookingDurationMinutes", "bookingMinimumNoticeMinutes", "bookingWorkingHours", "isEnabled", "theme", "userBubbleColor", "userBubbleTextColor", "botBubbleColor", "botBubbleTextColor", "headerGradientFrom", "headerGradientTo", "shadowSize", "suggestions", "hideSuggestionsOnInteract", "previewMessages", "autoShowPreviewDelay", "showBranding", "privacyPolicyUrl", "enableLeadCapture", "leadCaptureKeywords", "leadCaptureMinutesThreshold", "leadCaptureMessageThreshold", "enableBrochure", "brochureSuggestionText", "openUiEnabled", "avatarStyle", "avatarVariant", "defaultCountryCode", "emergencyPhone", "starterPrompts", "visitorCaptureConfig", "authorizedDomains", "publishedVersion", "createdAt", "updatedAt", "workspaceId") SELECT "id", "publicKey", "displayName", "welcomeMessage", "inputPlaceholder", "primaryColor", "backgroundColor", "textColor", "borderColor", "fontFamily", "fontSize", "position", "launcherSize", "panelWidth", "panelHeight", "borderRadius", "borderRadiusStyle", "logoUrl", "instructions", "escalationKeywords", "modelProvider", "modelName", "bookingEnabled", "bookingTimezone", "bookingDurationMinutes", "bookingMinimumNoticeMinutes", "bookingWorkingHours", "isEnabled", "theme", "userBubbleColor", "userBubbleTextColor", "botBubbleColor", "botBubbleTextColor", "headerGradientFrom", "headerGradientTo", "shadowSize", "suggestions", "hideSuggestionsOnInteract", "previewMessages", "autoShowPreviewDelay", "showBranding", "privacyPolicyUrl", "enableLeadCapture", "leadCaptureKeywords", "leadCaptureMinutesThreshold", "leadCaptureMessageThreshold", "enableBrochure", "brochureSuggestionText", "openUiEnabled", "avatarStyle", "avatarVariant", "defaultCountryCode", "emergencyPhone", "starterPrompts", "visitorCaptureConfig", "authorizedDomains", "publishedVersion", "createdAt", "updatedAt", "workspaceId" FROM `widget`;--> statement-breakpoint
DROP TABLE `widget`;--> statement-breakpoint
ALTER TABLE `__new_widget` RENAME TO `widget`;--> statement-breakpoint
CREATE UNIQUE INDEX `widget_workspaceId_key` ON `widget` (`workspaceId`);--> statement-breakpoint
CREATE UNIQUE INDEX `widget_publicKey_key` ON `widget` (`publicKey`);--> statement-breakpoint
ALTER TABLE `inbox_macro` ADD `actions` text DEFAULT '{}' NOT NULL;--> statement-breakpoint
ALTER TABLE `workspace` ADD `awayMessageEnabled` integer DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE `workspace` ADD `awayMessage` text DEFAULT 'We''re currently outside business hours. Leave your details and our team will follow up first thing.' NOT NULL;--> statement-breakpoint
ALTER TABLE `workspace` ADD `businessDays` text DEFAULT '[1,2,3,4,5]' NOT NULL;--> statement-breakpoint
ALTER TABLE `workspace` ADD `businessHoursStart` text DEFAULT '09:00' NOT NULL;--> statement-breakpoint
ALTER TABLE `workspace` ADD `businessHoursEnd` text DEFAULT '17:00' NOT NULL;