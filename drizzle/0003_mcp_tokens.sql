CREATE TABLE `mcp_token` (
	`id` text PRIMARY KEY NOT NULL,
	`workspaceId` text NOT NULL,
	`name` text NOT NULL,
	`tokenHash` text NOT NULL,
	`tokenPrefix` text NOT NULL,
	`scopes` text DEFAULT '["read"]' NOT NULL,
	`createdByUserId` text NOT NULL,
	`lastUsedAt` text,
	`expiresAt` text,
	`revokedAt` text,
	`createdAt` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	FOREIGN KEY (`workspaceId`) REFERENCES `workspace`(`id`) ON UPDATE cascade ON DELETE cascade,
	FOREIGN KEY (`createdByUserId`) REFERENCES `user`(`id`) ON UPDATE cascade ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `mcp_token_tokenHash_key` ON `mcp_token` (`tokenHash`);--> statement-breakpoint
CREATE INDEX `mcp_token_workspaceId_revokedAt_idx` ON `mcp_token` (`workspaceId`,`revokedAt`);--> statement-breakpoint
CREATE INDEX `mcp_token_createdByUserId_idx` ON `mcp_token` (`createdByUserId`);
