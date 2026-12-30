CREATE TABLE `dodo_webhook_receipt` (
	`webhookId` text PRIMARY KEY NOT NULL,
	`eventType` text NOT NULL,
	`workspaceId` text,
	`processedAt` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL
);
--> statement-breakpoint
CREATE TABLE `email_delivery_log` (
	`id` text PRIMARY KEY NOT NULL,
	`dedupeKey` text NOT NULL,
	`emailType` text NOT NULL,
	`recipientEmail` text NOT NULL,
	`userId` text,
	`workspaceId` text,
	`widgetId` text,
	`status` text DEFAULT 'SENT' NOT NULL,
	`providerMessageId` text,
	`errorMessage` text,
	`sentAt` text,
	`createdAt` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	FOREIGN KEY (`userId`) REFERENCES `user`(`id`) ON UPDATE cascade ON DELETE set null,
	FOREIGN KEY (`workspaceId`) REFERENCES `workspace`(`id`) ON UPDATE cascade ON DELETE set null,
	FOREIGN KEY (`widgetId`) REFERENCES `widget`(`id`) ON UPDATE cascade ON DELETE set null
);
--> statement-breakpoint
CREATE UNIQUE INDEX `email_delivery_log_dedupeKey_key` ON `email_delivery_log` (`dedupeKey`);--> statement-breakpoint
CREATE INDEX `email_delivery_log_userId_emailType_idx` ON `email_delivery_log` (`userId`,`emailType`);--> statement-breakpoint
CREATE INDEX `email_delivery_log_workspaceId_emailType_idx` ON `email_delivery_log` (`workspaceId`,`emailType`);--> statement-breakpoint
CREATE TABLE `workspace_subscription` (
	`id` text PRIMARY KEY NOT NULL,
	`workspaceId` text NOT NULL,
	`plan` text DEFAULT 'NONE' NOT NULL,
	`status` text DEFAULT 'INACTIVE' NOT NULL,
	`interval` text,
	`dodoCustomerId` text,
	`dodoSubscriptionId` text,
	`dodoProductId` text,
	`currentPeriodStart` text,
	`currentPeriodEnd` text,
	`pastDueEndsAt` text,
	`cancelAtPeriodEnd` integer DEFAULT false NOT NULL,
	`lastEventAt` text,
	`checkoutIntentId` text,
	`checkoutPlan` text,
	`checkoutInterval` text,
	`checkoutUrl` text,
	`checkoutSessionId` text,
	`checkoutUrlExpiresAt` text,
	`checkoutCreationStartedAt` text,
	`checkoutPendingUntil` text,
	`createdAt` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	`updatedAt` text NOT NULL,
	FOREIGN KEY (`workspaceId`) REFERENCES `workspace`(`id`) ON UPDATE cascade ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `workspace_subscription_workspaceId_key` ON `workspace_subscription` (`workspaceId`);--> statement-breakpoint
CREATE INDEX `workspace_subscription_dodoSubscriptionId_idx` ON `workspace_subscription` (`dodoSubscriptionId`);--> statement-breakpoint
ALTER TABLE `user` ADD `marketingEmailsOptOut` integer DEFAULT false NOT NULL;