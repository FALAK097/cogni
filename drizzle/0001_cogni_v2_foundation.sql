CREATE TABLE `integration_tool_policy` (
	`id` text PRIMARY KEY NOT NULL,
	`workspaceId` text NOT NULL,
	`provider` text NOT NULL,
	`toolName` text NOT NULL,
	`enabled` integer DEFAULT true NOT NULL,
	`executionMode` text DEFAULT 'AUTO' NOT NULL,
	`config` text DEFAULT '{}' NOT NULL,
	`updatedAt` text NOT NULL,
	FOREIGN KEY (`workspaceId`) REFERENCES `workspace`(`id`) ON UPDATE cascade ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `integration_tool_policy_workspace_provider_tool_key` ON `integration_tool_policy` (`workspaceId`,`provider`,`toolName`);--> statement-breakpoint
CREATE INDEX `integration_tool_policy_workspaceId_idx` ON `integration_tool_policy` (`workspaceId`);--> statement-breakpoint
CREATE TABLE `qa_pair` (
	`id` text PRIMARY KEY NOT NULL,
	`workspaceId` text NOT NULL,
	`question` text NOT NULL,
	`answer` text NOT NULL,
	`category` text DEFAULT 'GENERAL' NOT NULL,
	`enabled` integer DEFAULT true NOT NULL,
	`createdAt` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	`updatedAt` text NOT NULL,
	FOREIGN KEY (`workspaceId`) REFERENCES `workspace`(`id`) ON UPDATE cascade ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `qa_pair_workspaceId_enabled_idx` ON `qa_pair` (`workspaceId`,`enabled`);--> statement-breakpoint
CREATE TABLE `workspace_webhook` (
	`id` text PRIMARY KEY NOT NULL,
	`workspaceId` text NOT NULL,
	`url` text NOT NULL,
	`events` text DEFAULT '[]' NOT NULL,
	`secretHash` text NOT NULL,
	`enabled` integer DEFAULT true NOT NULL,
	`lastStatus` integer,
	`lastError` text,
	`createdAt` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	`updatedAt` text NOT NULL,
	FOREIGN KEY (`workspaceId`) REFERENCES `workspace`(`id`) ON UPDATE cascade ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `workspace_webhook_workspaceId_enabled_idx` ON `workspace_webhook` (`workspaceId`,`enabled`);--> statement-breakpoint
ALTER TABLE `widget` ADD `openUiEnabled` integer DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE `widget` ADD `avatarStyle` text DEFAULT 'WINKFOLD' NOT NULL;--> statement-breakpoint
ALTER TABLE `widget` ADD `avatarVariant` text DEFAULT 'bauhaus' NOT NULL;--> statement-breakpoint
ALTER TABLE `widget` ADD `defaultCountryCode` text DEFAULT 'US' NOT NULL;--> statement-breakpoint
ALTER TABLE `widget` ADD `emergencyPhone` text;--> statement-breakpoint
ALTER TABLE `widget` ADD `starterPrompts` text DEFAULT '[]' NOT NULL;--> statement-breakpoint
ALTER TABLE `widget` ADD `visitorCaptureConfig` text DEFAULT '{"triggerMode":"ON_FIRST_CONVO","messageThreshold":2,"intentKeywords":["quote","estimate","book","schedule","emergency","callback"],"fields":{"name":{"enabled":true,"required":true},"email":{"enabled":true,"required":true},"phone":{"enabled":true,"required":false},"address":{"enabled":false,"required":false},"zipCode":{"enabled":false,"required":false}},"customFields":[]}' NOT NULL;--> statement-breakpoint
ALTER TABLE `workspace` ADD `status` text DEFAULT 'DEMO' NOT NULL;--> statement-breakpoint
ALTER TABLE `workspace` ADD `tradeVertical` text DEFAULT 'GENERAL_SERVICE' NOT NULL;--> statement-breakpoint
ALTER TABLE `workspace` ADD `websiteUrl` text;--> statement-breakpoint
ALTER TABLE `workspace` ADD `phone` text;--> statement-breakpoint
ALTER TABLE `workspace` ADD `serviceAreas` text DEFAULT '[]' NOT NULL;--> statement-breakpoint
ALTER TABLE `workspace` ADD `businessHours` text;--> statement-breakpoint
ALTER TABLE `workspace` ADD `demoSlug` text;--> statement-breakpoint
ALTER TABLE `workspace` ADD `avatarSeed` text;--> statement-breakpoint
CREATE UNIQUE INDEX `workspace_demoSlug_key` ON `workspace` (`demoSlug`);--> statement-breakpoint
ALTER TABLE `contact` ADD `address` text;--> statement-breakpoint
ALTER TABLE `contact` ADD `zipCode` text;--> statement-breakpoint
ALTER TABLE `contact` ADD `urgency` text DEFAULT 'NORMAL' NOT NULL;--> statement-breakpoint
ALTER TABLE `contact` ADD `leadStatus` text DEFAULT 'NEW' NOT NULL;--> statement-breakpoint
ALTER TABLE `contact` ADD `serviceType` text;--> statement-breakpoint
ALTER TABLE `contact` ADD `customFields` text DEFAULT '{}' NOT NULL;--> statement-breakpoint
ALTER TABLE `conversation` ADD `priority` text DEFAULT 'NORMAL' NOT NULL;--> statement-breakpoint
ALTER TABLE `conversation` ADD `isDemo` integer DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE `document` ADD `syncIntervalHours` integer;--> statement-breakpoint
ALTER TABLE `document` ADD `lastSyncedAt` text;--> statement-breakpoint
ALTER TABLE `document` ADD `nextSyncAt` text;--> statement-breakpoint
ALTER TABLE `document` ADD `pageCount` integer DEFAULT 1 NOT NULL;--> statement-breakpoint
CREATE VIRTUAL TABLE IF NOT EXISTS `document_chunk_fts` USING fts5(chunk_id UNINDEXED, workspace_id UNINDEXED, document_id UNINDEXED, title, content);