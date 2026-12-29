import { z } from "zod";

export const toolRiskLevels = ["LOW", "MEDIUM", "HIGH"] as const;
export type ToolRiskLevel = (typeof toolRiskLevels)[number];

export const toolProviders = [
  "INTERNAL",
  "RESEND",
  "GMAIL",
  "GOOGLE_CALENDAR",
  "GOOGLE_SHEETS",
  "SLACK",
  "WHATSAPP",
  "DISCORD",
  "HUBSPOT",
  "NOTION",
  "AIRTABLE",
  "LINEAR",
  "TYPEFORM",
  "CAL",
] as const;
export type ToolProvider = (typeof toolProviders)[number];

const conversationIdSchema = z.string().uuid();
const messageSchema = z.string().trim().min(1).max(10_000);

const conversationAssignSchema = z.object({
  conversationId: conversationIdSchema,
  membershipId: z.string().uuid(),
});

const conversationNoteSchema = z.object({
  conversationId: conversationIdSchema,
  message: messageSchema,
});

const conversationStatusSchema = z.object({
  conversationId: conversationIdSchema,
  status: z.enum(["OPEN", "ASSIGNED", "RESOLVED", "CLOSED"]),
});

const conversationAiStateSchema = z.object({
  conversationId: conversationIdSchema,
  paused: z.boolean(),
});

const contactUpdateSchema = z
  .object({
    conversationId: conversationIdSchema,
    name: z.string().trim().min(1).max(120).optional(),
    email: z.email().optional(),
    phone: z.string().trim().min(6).max(30).optional(),
  })
  .refine(
    (value) => value.name !== undefined || value.email !== undefined || value.phone !== undefined,
    { message: "Provide a name, email, or phone number to update." },
  );

const contactTagSchema = z.object({
  conversationId: conversationIdSchema,
  tag: z
    .string()
    .trim()
    .min(1)
    .max(50)
    .regex(/^[\p{L}\p{N}][\p{L}\p{N} ._-]*$/u),
});

const emailSchema = z.object({
  conversationId: conversationIdSchema,
  to: z.email(),
  subject: z.string().trim().min(1).max(200),
  text: z.string().trim().min(1).max(100_000),
});

const resendEmailSchema = z.object({
  conversationId: conversationIdSchema,
  to: z.email(),
  subject: z.string().trim().min(1).max(200),
  text: z.string().trim().min(1).max(100_000),
  from: z.string().trim().min(3).max(320).optional(),
  replyTo: z.email().optional(),
});

const calendarAvailabilityFields = {
  startAt: z.iso.datetime(),
  endAt: z.iso.datetime(),
  timezone: z.string().trim().min(1).max(80),
};

const calendarAvailabilityRefinement = [
  (value: { startAt: string; endAt: string }) => new Date(value.endAt) > new Date(value.startAt),
  { message: "The availability end time must be after the start time." },
] as const;

const calendarAvailabilitySchema = z
  .object({
    conversationId: conversationIdSchema,
    ...calendarAvailabilityFields,
    calendarIds: z.array(z.string().trim().min(1)).min(1).max(10).default(["primary"]),
  })
  .refine(...calendarAvailabilityRefinement);

const calendarAvailabilityWidgetSchema = z
  .object(calendarAvailabilityFields)
  .refine(...calendarAvailabilityRefinement);

const calendarCreateFields = {
  title: z.string().trim().min(1).max(200),
  startAt: z.iso.datetime(),
  endAt: z.iso.datetime(),
  attendeeEmail: z.email(),
  timezone: z.string().trim().min(1).max(80),
  description: z.string().trim().max(5_000).optional(),
};

const calendarCreateRefinement = [
  (value: { startAt: string; endAt: string }) => new Date(value.endAt) > new Date(value.startAt),
  { message: "The event end time must be after the start time." },
] as const;

const calendarCreateSchema = z
  .object({
    conversationId: conversationIdSchema,
    ...calendarCreateFields,
    createMeetingRoom: z.boolean().default(true),
  })
  .refine(...calendarCreateRefinement);

const calendarCreateWidgetSchema = z
  .object(calendarCreateFields)
  .refine(...calendarCreateRefinement);

const slackNotifySchema = z.object({
  conversationId: conversationIdSchema,
  channel: z.string().trim().min(1).max(100),
  message: messageSchema,
  threadId: z.string().trim().min(1).max(100).optional(),
});

const whatsappSendSchema = z.object({
  conversationId: conversationIdSchema,
  phoneNumberId: z.string().trim().min(1).max(100),
  to: z.string().regex(/^\d{7,15}$/, "Use an international phone number without '+'."),
  message: z.string().trim().min(1).max(4_096),
  replyToMessageId: z.string().trim().min(1).max(500).optional(),
});

const whatsappTemplateSchema = z.object({
  conversationId: conversationIdSchema,
  phoneNumberId: z.string().trim().min(1).max(100),
  to: z.string().regex(/^\d{7,15}$/, "Use an international phone number without '+'."),
  templateName: z.string().trim().min(1).max(512),
  languageCode: z.string().trim().min(2).max(10).default("en_US"),
});

const discordMessageSchema = z.object({
  conversationId: conversationIdSchema,
  channelId: z.string().trim().regex(/^\d+$/, "Discord channel ID must be numeric."),
  message: z.string().trim().min(1).max(2_000),
  replyToMessageId: z.string().trim().regex(/^\d+$/).optional(),
});

const sheetsAppendRowSchema = z.object({
  conversationId: conversationIdSchema,
  spreadsheetId: z.string().trim().min(1).max(200),
  range: z.string().trim().min(1).max(200),
  values: z
    .array(
      z
        .array(z.union([z.string(), z.number(), z.boolean()]))
        .min(1)
        .max(100),
    )
    .min(1)
    .max(100),
  valueInputOption: z.enum(["USER_ENTERED", "RAW"]).default("USER_ENTERED"),
  insertDataOption: z.enum(["INSERT_ROWS", "OVERWRITE"]).default("INSERT_ROWS"),
});

const sheetsFindRowSchema = z.object({
  conversationId: conversationIdSchema,
  spreadsheetId: z.string().trim().min(1).max(200),
  query: z.string().trim().min(1).max(500),
  range: z.string().trim().min(1).max(200).optional(),
  caseSensitive: z.boolean().optional(),
});

const hubspotSearchContactsSchema = z.object({
  conversationId: conversationIdSchema,
  query: z.string().trim().min(1).max(200).optional(),
  limit: z.number().int().min(1).max(50).default(5),
});

const hubspotCreateContactSchema = z.object({
  conversationId: conversationIdSchema,
  email: z.email(),
  firstname: z.string().trim().min(1).max(100).optional(),
  lastname: z.string().trim().min(1).max(100).optional(),
  phone: z.string().trim().min(6).max(30).optional(),
  company: z.string().trim().min(1).max(200).optional(),
  message: z.string().trim().min(1).max(5_000).optional(),
});

const notionSearchSchema = z.object({
  conversationId: conversationIdSchema,
  query: z.string().trim().max(200).optional(),
  pageSize: z.number().int().min(1).max(50).optional(),
});

const notionCreatePageSchema = z.object({
  conversationId: conversationIdSchema,
  parentId: z.string().trim().min(1).max(200),
  title: z.string().trim().min(1).max(200),
});

const airtableListRecordsSchema = z.object({
  conversationId: conversationIdSchema,
  baseId: z.string().trim().min(1).max(100),
  tableIdOrName: z.string().trim().min(1).max(200),
  maxRecords: z.number().int().min(1).max(100).optional(),
  pageSize: z.number().int().min(1).max(100).optional(),
  filterByFormula: z.string().trim().min(1).max(1_000).optional(),
  view: z.string().trim().min(1).max(200).optional(),
});

const airtableCreateRecordSchema = z.object({
  conversationId: conversationIdSchema,
  baseId: z.string().trim().min(1).max(100),
  tableIdOrName: z.string().trim().min(1).max(200),
  fields: z.record(z.string().trim().min(1), z.unknown()),
});

const linearListIssuesSchema = z.object({
  conversationId: conversationIdSchema,
  first: z.number().int().min(1).max(50).optional(),
  projectId: z.string().trim().min(1).max(100).optional(),
  assigneeId: z.string().trim().min(1).max(100).optional(),
});

const linearListTeamsSchema = z.object({
  conversationId: conversationIdSchema,
});

const linearCreateIssueSchema = z.object({
  conversationId: conversationIdSchema,
  teamId: z.string().trim().min(1).max(100),
  title: z.string().trim().min(1).max(200),
  description: z.string().trim().max(5_000).optional(),
  priority: z.number().int().min(0).max(4).optional(),
  projectId: z.string().trim().min(1).max(100).optional(),
  assigneeId: z.string().trim().min(1).max(100).optional(),
});

const typeformListFormsSchema = z.object({
  conversationId: conversationIdSchema,
  search: z.string().trim().max(200).optional(),
  pageSize: z.number().int().min(1).max(200).optional(),
});

const typeformGetResponsesSchema = z.object({
  conversationId: conversationIdSchema,
  formId: z.string().trim().min(1).max(200),
  pageSize: z.number().int().min(1).max(200).optional(),
  query: z.string().trim().max(200).optional(),
  since: z.iso.datetime().optional(),
  until: z.iso.datetime().optional(),
});

const calListBookingsSchema = z.object({
  conversationId: conversationIdSchema,
  take: z.number().int().min(1).max(100).optional(),
  skip: z.number().int().min(0).optional(),
  status: z.array(z.string().trim().min(1).max(30)).max(10).optional(),
  attendeeEmail: z.email().optional(),
});

const calListEventTypesSchema = z.object({
  conversationId: conversationIdSchema,
  username: z.string().trim().min(1).max(100).optional(),
  eventSlug: z.string().trim().min(1).max(200).optional(),
});

const toolSchemas = {
  "conversation.assign": conversationAssignSchema,
  "conversation.note": conversationNoteSchema,
  "conversation.set_status": conversationStatusSchema,
  "conversation.set_ai_paused": conversationAiStateSchema,
  "contact.update": contactUpdateSchema,
  "contact.add_tag": contactTagSchema,
  "email.send": resendEmailSchema,
  "gmail.create_draft": emailSchema,
  "gmail.send_email": emailSchema,
  "calendar.find_availability": calendarAvailabilitySchema,
  "calendar.create": calendarCreateSchema,
  "slack.notify": slackNotifySchema,
  "whatsapp.send_message": whatsappSendSchema,
  "whatsapp.send_template": whatsappTemplateSchema,
  "discord.send_message": discordMessageSchema,
  "sheets.append_row": sheetsAppendRowSchema,
  "sheets.find_row": sheetsFindRowSchema,
  "hubspot.search_contacts": hubspotSearchContactsSchema,
  "hubspot.create_contact": hubspotCreateContactSchema,
  "notion.search": notionSearchSchema,
  "notion.create_page": notionCreatePageSchema,
  "airtable.list_records": airtableListRecordsSchema,
  "airtable.create_record": airtableCreateRecordSchema,
  "linear.list_teams": linearListTeamsSchema,
  "linear.list_issues": linearListIssuesSchema,
  "linear.create_issue": linearCreateIssueSchema,
  "typeform.list_forms": typeformListFormsSchema,
  "typeform.get_responses": typeformGetResponsesSchema,
  "cal.list_event_types": calListEventTypesSchema,
  "cal.list_bookings": calListBookingsSchema,
} as const;

export type ToolActionType = keyof typeof toolSchemas;

export type IntegrationToolDefinition = {
  actionType: ToolActionType;
  provider: ToolProvider;
  label: string;
  description: string;
  riskLevel: ToolRiskLevel;
  requiresConnection: boolean;
  requiresApproval: boolean;
  composioToolSlug: string | null;
  /** Whether the action can change state outside Cogni. */
  mutatesExternalState: boolean;
  inputSchema: z.ZodType<Record<string, unknown>>;
};

function defineTool(
  definition: Omit<IntegrationToolDefinition, "inputSchema"> & {
    inputSchema: z.ZodType;
  },
): IntegrationToolDefinition {
  return definition as IntegrationToolDefinition;
}

export const integrationTools: IntegrationToolDefinition[] = [
  defineTool({
    actionType: "conversation.assign",
    provider: "INTERNAL",
    label: "Assign conversation",
    description: "Assign this conversation to a workspace teammate.",
    riskLevel: "LOW",
    requiresConnection: false,
    requiresApproval: false,
    composioToolSlug: null,
    mutatesExternalState: false,
    inputSchema: conversationAssignSchema,
  }),
  defineTool({
    actionType: "conversation.note",
    provider: "INTERNAL",
    label: "Add internal note",
    description: "Add a private note to the conversation timeline.",
    riskLevel: "LOW",
    requiresConnection: false,
    requiresApproval: false,
    composioToolSlug: null,
    mutatesExternalState: false,
    inputSchema: conversationNoteSchema,
  }),
  defineTool({
    actionType: "conversation.set_status",
    provider: "INTERNAL",
    label: "Update conversation status",
    description: "Open, assign, resolve, or close a conversation.",
    riskLevel: "MEDIUM",
    requiresConnection: false,
    requiresApproval: true,
    composioToolSlug: null,
    mutatesExternalState: false,
    inputSchema: conversationStatusSchema,
  }),
  defineTool({
    actionType: "conversation.set_ai_paused",
    provider: "INTERNAL",
    label: "Control Spark replies",
    description: "Pause or resume automatic Spark replies for a conversation.",
    riskLevel: "MEDIUM",
    requiresConnection: false,
    requiresApproval: true,
    composioToolSlug: null,
    mutatesExternalState: false,
    inputSchema: conversationAiStateSchema,
  }),
  defineTool({
    actionType: "contact.update",
    provider: "INTERNAL",
    label: "Update contact",
    description: "Update customer identity details.",
    riskLevel: "MEDIUM",
    requiresConnection: false,
    requiresApproval: true,
    composioToolSlug: null,
    mutatesExternalState: false,
    inputSchema: contactUpdateSchema,
  }),
  defineTool({
    actionType: "contact.add_tag",
    provider: "INTERNAL",
    label: "Tag contact",
    description: "Add a normalized tag to the customer profile.",
    riskLevel: "LOW",
    requiresConnection: false,
    requiresApproval: false,
    composioToolSlug: null,
    mutatesExternalState: false,
    inputSchema: contactTagSchema,
  }),
  defineTool({
    actionType: "email.send",
    provider: "RESEND",
    label: "Send support email",
    description: "Send a customer email through the connected Resend account.",
    riskLevel: "HIGH",
    requiresConnection: true,
    requiresApproval: true,
    composioToolSlug: "RESEND_SEND_EMAIL",
    mutatesExternalState: true,
    inputSchema: resendEmailSchema,
  }),
  defineTool({
    actionType: "gmail.create_draft",
    provider: "GMAIL",
    label: "Create Gmail draft",
    description: "Create an editable Gmail draft for a customer follow-up.",
    riskLevel: "MEDIUM",
    requiresConnection: true,
    requiresApproval: true,
    composioToolSlug: "GMAIL_CREATE_EMAIL_DRAFT",
    mutatesExternalState: true,
    inputSchema: emailSchema,
  }),
  defineTool({
    actionType: "gmail.send_email",
    provider: "GMAIL",
    label: "Send Gmail message",
    description: "Send a customer email using the connected Gmail account.",
    riskLevel: "HIGH",
    requiresConnection: true,
    requiresApproval: true,
    composioToolSlug: "GMAIL_SEND_EMAIL",
    mutatesExternalState: true,
    inputSchema: emailSchema,
  }),
  defineTool({
    actionType: "calendar.find_availability",
    provider: "GOOGLE_CALENDAR",
    label: "Check calendar availability",
    description: "Read busy periods from connected Google calendars.",
    riskLevel: "LOW",
    requiresConnection: true,
    requiresApproval: false,
    composioToolSlug: "GOOGLECALENDAR_FIND_FREE_SLOTS",
    mutatesExternalState: false,
    inputSchema: calendarAvailabilitySchema,
  }),
  defineTool({
    actionType: "calendar.create",
    provider: "GOOGLE_CALENDAR",
    label: "Create meeting",
    description: "Create a Google Calendar event and optionally a Meet room.",
    riskLevel: "HIGH",
    requiresConnection: true,
    requiresApproval: true,
    composioToolSlug: "GOOGLECALENDAR_CREATE_EVENT",
    mutatesExternalState: true,
    inputSchema: calendarCreateSchema,
  }),
  defineTool({
    actionType: "slack.notify",
    provider: "SLACK",
    label: "Notify Slack",
    description: "Post a workspace notification to Slack.",
    riskLevel: "MEDIUM",
    requiresConnection: true,
    requiresApproval: true,
    composioToolSlug: "SLACK_SEND_MESSAGE",
    mutatesExternalState: true,
    inputSchema: slackNotifySchema,
  }),
  defineTool({
    actionType: "whatsapp.send_message",
    provider: "WHATSAPP",
    label: "Send WhatsApp message",
    description: "Send a text message inside WhatsApp's customer-service window.",
    riskLevel: "HIGH",
    requiresConnection: true,
    requiresApproval: true,
    composioToolSlug: "WHATSAPP_SEND_MESSAGE",
    mutatesExternalState: true,
    inputSchema: whatsappSendSchema,
  }),
  defineTool({
    actionType: "whatsapp.send_template",
    provider: "WHATSAPP",
    label: "Send WhatsApp template",
    description: "Send an approved WhatsApp template outside the customer-service window.",
    riskLevel: "HIGH",
    requiresConnection: true,
    requiresApproval: true,
    composioToolSlug: "WHATSAPP_SEND_TEMPLATE_MESSAGE",
    mutatesExternalState: true,
    inputSchema: whatsappTemplateSchema,
  }),
  defineTool({
    actionType: "discord.send_message",
    provider: "DISCORD",
    label: "Send Discord message",
    description: "Post a message through the connected Discord Bot without triggering mentions.",
    riskLevel: "HIGH",
    requiresConnection: true,
    requiresApproval: true,
    composioToolSlug: "DISCORDBOT_CREATE_MESSAGE",
    mutatesExternalState: true,
    inputSchema: discordMessageSchema,
  }),
  defineTool({
    actionType: "sheets.find_row",
    provider: "GOOGLE_SHEETS",
    label: "Look up sheet row",
    description: "Find a row in a Google Sheet by an exact cell value.",
    riskLevel: "LOW",
    requiresConnection: true,
    requiresApproval: false,
    composioToolSlug: "GOOGLESHEETS_LOOKUP_SPREADSHEET_ROW",
    mutatesExternalState: false,
    inputSchema: sheetsFindRowSchema,
  }),
  defineTool({
    actionType: "sheets.append_row",
    provider: "GOOGLE_SHEETS",
    label: "Append sheet row",
    description: "Append values to the end of a Google Sheet range.",
    riskLevel: "MEDIUM",
    requiresConnection: true,
    requiresApproval: true,
    composioToolSlug: "GOOGLESHEETS_SPREADSHEETS_VALUES_APPEND",
    mutatesExternalState: true,
    inputSchema: sheetsAppendRowSchema,
  }),
  defineTool({
    actionType: "hubspot.search_contacts",
    provider: "HUBSPOT",
    label: "Search HubSpot contacts",
    description: "Search HubSpot CRM contacts by name, email, or company.",
    riskLevel: "LOW",
    requiresConnection: true,
    requiresApproval: false,
    composioToolSlug: "HUBSPOT_SEARCH_CONTACTS_BY_CRITERIA",
    mutatesExternalState: false,
    inputSchema: hubspotSearchContactsSchema,
  }),
  defineTool({
    actionType: "hubspot.create_contact",
    provider: "HUBSPOT",
    label: "Create HubSpot contact",
    description: "Create a contact in the connected HubSpot CRM.",
    riskLevel: "MEDIUM",
    requiresConnection: true,
    requiresApproval: true,
    composioToolSlug: "HUBSPOT_CREATE_CONTACT",
    mutatesExternalState: true,
    inputSchema: hubspotCreateContactSchema,
  }),
  defineTool({
    actionType: "notion.search",
    provider: "NOTION",
    label: "Search Notion",
    description: "Search Notion pages and databases.",
    riskLevel: "LOW",
    requiresConnection: true,
    requiresApproval: false,
    composioToolSlug: "NOTION_SEARCH_NOTION_PAGE",
    mutatesExternalState: false,
    inputSchema: notionSearchSchema,
  }),
  defineTool({
    actionType: "notion.create_page",
    provider: "NOTION",
    label: "Create Notion page",
    description: "Create a page under a Notion page or database.",
    riskLevel: "MEDIUM",
    requiresConnection: true,
    requiresApproval: true,
    composioToolSlug: "NOTION_CREATE_NOTION_PAGE",
    mutatesExternalState: true,
    inputSchema: notionCreatePageSchema,
  }),
  defineTool({
    actionType: "airtable.list_records",
    provider: "AIRTABLE",
    label: "List Airtable records",
    description: "Read records from an Airtable table.",
    riskLevel: "LOW",
    requiresConnection: true,
    requiresApproval: false,
    composioToolSlug: "AIRTABLE_LIST_RECORDS",
    mutatesExternalState: false,
    inputSchema: airtableListRecordsSchema,
  }),
  defineTool({
    actionType: "airtable.create_record",
    provider: "AIRTABLE",
    label: "Create Airtable record",
    description: "Add a record to an Airtable table.",
    riskLevel: "MEDIUM",
    requiresConnection: true,
    requiresApproval: true,
    composioToolSlug: "AIRTABLE_CREATE_RECORD",
    mutatesExternalState: true,
    inputSchema: airtableCreateRecordSchema,
  }),
  defineTool({
    actionType: "linear.list_teams",
    provider: "LINEAR",
    label: "List Linear teams",
    description: "List teams in the connected Linear workspace.",
    riskLevel: "LOW",
    requiresConnection: true,
    requiresApproval: false,
    composioToolSlug: "LINEAR_GET_ALL_LINEAR_TEAMS",
    mutatesExternalState: false,
    inputSchema: linearListTeamsSchema,
  }),
  defineTool({
    actionType: "linear.list_issues",
    provider: "LINEAR",
    label: "List Linear issues",
    description: "List recent Linear issues, optionally filtered by project or assignee.",
    riskLevel: "LOW",
    requiresConnection: true,
    requiresApproval: false,
    composioToolSlug: "LINEAR_LIST_LINEAR_ISSUES",
    mutatesExternalState: false,
    inputSchema: linearListIssuesSchema,
  }),
  defineTool({
    actionType: "linear.create_issue",
    provider: "LINEAR",
    label: "Create Linear issue",
    description: "Create a Linear issue from a support conversation.",
    riskLevel: "MEDIUM",
    requiresConnection: true,
    requiresApproval: true,
    composioToolSlug: "LINEAR_CREATE_LINEAR_ISSUE",
    mutatesExternalState: true,
    inputSchema: linearCreateIssueSchema,
  }),
  defineTool({
    actionType: "typeform.list_forms",
    provider: "TYPEFORM",
    label: "List Typeform forms",
    description: "List forms in the connected Typeform account.",
    riskLevel: "LOW",
    requiresConnection: true,
    requiresApproval: false,
    composioToolSlug: "TYPEFORM_LIST_FORMS",
    mutatesExternalState: false,
    inputSchema: typeformListFormsSchema,
  }),
  defineTool({
    actionType: "typeform.get_responses",
    provider: "TYPEFORM",
    label: "Read Typeform responses",
    description: "Read recent responses for a Typeform form.",
    riskLevel: "LOW",
    requiresConnection: true,
    requiresApproval: false,
    composioToolSlug: "TYPEFORM_GET_FORM_RESPONSES",
    mutatesExternalState: false,
    inputSchema: typeformGetResponsesSchema,
  }),
  defineTool({
    actionType: "cal.list_event_types",
    provider: "CAL",
    label: "List Cal.com event types",
    description: "List booking event types from the connected Cal.com account.",
    riskLevel: "LOW",
    requiresConnection: true,
    requiresApproval: false,
    composioToolSlug: "CAL_LIST_EVENT_TYPES",
    mutatesExternalState: false,
    inputSchema: calListEventTypesSchema,
  }),
  defineTool({
    actionType: "cal.list_bookings",
    provider: "CAL",
    label: "List Cal.com bookings",
    description: "List bookings from the connected Cal.com account.",
    riskLevel: "LOW",
    requiresConnection: true,
    requiresApproval: false,
    composioToolSlug: "CAL_FETCH_ALL_BOOKINGS",
    mutatesExternalState: false,
    inputSchema: calListBookingsSchema,
  }),
];

export function getIntegrationTool(actionType: string) {
  return integrationTools.find((tool) => tool.actionType === actionType) ?? null;
}

export function parseToolInput(actionType: string, input: unknown) {
  const tool = getIntegrationTool(actionType);
  if (!tool) throw new Error("Unknown tool action.");
  return { tool, input: tool.inputSchema.parse(input) };
}

/**
 * Widget tools omit the Cogni-only conversationId field; the caller injects it
 * from the active conversation before validation and approval.
 */
export function getWidgetToolInputSchema(
  tool: IntegrationToolDefinition,
): z.ZodType<Record<string, unknown>> {
  if (tool.actionType === "calendar.find_availability") return calendarAvailabilityWidgetSchema;
  if (tool.actionType === "calendar.create") return calendarCreateWidgetSchema;
  if (tool.inputSchema instanceof z.ZodObject) {
    const { conversationId: _conversationId, ...shape } = tool.inputSchema.shape as Record<
      string,
      z.ZodType
    >;
    return z.object(shape) as unknown as z.ZodType<Record<string, unknown>>;
  }
  throw new Error(`No widget input schema available for ${tool.actionType}.`);
}

function compactRecord(record: Record<string, unknown>) {
  return Object.fromEntries(Object.entries(record).filter(([, value]) => value !== undefined));
}

export function toComposioArguments(actionType: ToolActionType, input: Record<string, unknown>) {
  if (actionType === "calendar.find_availability") {
    return compactRecord({
      time_min: input.startAt,
      time_max: input.endAt,
      timezone: input.timezone,
      items: input.calendarIds,
    });
  }
  if (actionType === "calendar.create") {
    return compactRecord({
      summary: input.title,
      start_datetime: input.startAt,
      end_datetime: input.endAt,
      timezone: input.timezone,
      attendees: [input.attendeeEmail],
      description: input.description,
      create_meeting_room: input.createMeetingRoom,
      calendar_id: "primary",
      send_updates: "all",
    });
  }
  if (actionType === "gmail.create_draft" || actionType === "gmail.send_email") {
    return compactRecord({
      recipient_email: input.to,
      subject: input.subject,
      body: input.text,
      is_html: false,
      user_id: "me",
    });
  }
  if (actionType === "email.send") {
    return compactRecord({
      from: input.from,
      to: input.to,
      subject: input.subject,
      text: input.text,
      reply_to: input.replyTo,
    });
  }
  if (actionType === "slack.notify") {
    return compactRecord({
      channel: input.channel,
      markdown_text: input.message,
      thread_ts: input.threadId,
    });
  }
  if (actionType === "whatsapp.send_message") {
    return compactRecord({
      phone_number_id: input.phoneNumberId,
      to_number: input.to,
      text: input.message,
      message_id: input.replyToMessageId,
      preview_url: false,
    });
  }
  if (actionType === "whatsapp.send_template") {
    return compactRecord({
      phone_number_id: input.phoneNumberId,
      to_number: input.to,
      template_name: input.templateName,
      language_code: input.languageCode,
    });
  }
  if (actionType === "discord.send_message") {
    return compactRecord({
      channel_id: input.channelId,
      content: input.message,
      allowed_mentions: { parse: [] },
      message_reference: input.replyToMessageId
        ? {
            message_id: input.replyToMessageId,
            channel_id: input.channelId,
            fail_if_not_exists: false,
          }
        : undefined,
    });
  }
  if (actionType === "sheets.append_row") {
    return compactRecord({
      spreadsheetId: input.spreadsheetId,
      range: input.range,
      values: input.values,
      valueInputOption: input.valueInputOption,
      insertDataOption: input.insertDataOption,
    });
  }
  if (actionType === "sheets.find_row") {
    return compactRecord({
      spreadsheet_id: input.spreadsheetId,
      query: input.query,
      range: input.range,
      case_sensitive: input.caseSensitive,
    });
  }
  if (actionType === "hubspot.search_contacts") {
    return compactRecord({
      query: input.query,
      limit: input.limit,
    });
  }
  if (actionType === "hubspot.create_contact") {
    return compactRecord({
      email: input.email,
      firstname: input.firstname,
      lastname: input.lastname,
      phone: input.phone,
      company: input.company,
      message: input.message,
    });
  }
  if (actionType === "notion.search") {
    return compactRecord({
      query: input.query,
      page_size: input.pageSize,
    });
  }
  if (actionType === "notion.create_page") {
    return compactRecord({
      parent_id: input.parentId,
      title: input.title,
    });
  }
  if (actionType === "airtable.list_records") {
    return compactRecord({
      baseId: input.baseId,
      tableIdOrName: input.tableIdOrName,
      maxRecords: input.maxRecords,
      pageSize: input.pageSize,
      filterByFormula: input.filterByFormula,
      view: input.view,
    });
  }
  if (actionType === "airtable.create_record") {
    return compactRecord({
      baseId: input.baseId,
      tableIdOrName: input.tableIdOrName,
      fields: input.fields,
    });
  }
  if (actionType === "linear.list_teams") {
    return {};
  }
  if (actionType === "linear.list_issues") {
    return compactRecord({
      first: input.first,
      project_id: input.projectId,
      assignee_id: input.assigneeId,
    });
  }
  if (actionType === "linear.create_issue") {
    return compactRecord({
      team_id: input.teamId,
      title: input.title,
      description: input.description,
      priority: input.priority,
      project_id: input.projectId,
      assignee_id: input.assigneeId,
    });
  }
  if (actionType === "typeform.list_forms") {
    return compactRecord({
      search: input.search,
      page_size: input.pageSize,
    });
  }
  if (actionType === "typeform.get_responses") {
    return compactRecord({
      form_id: input.formId,
      page_size: input.pageSize,
      query: input.query,
      since: input.since,
      until: input.until,
    });
  }
  if (actionType === "cal.list_event_types") {
    return compactRecord({
      username: input.username,
      eventSlug: input.eventSlug,
    });
  }
  if (actionType === "cal.list_bookings") {
    return compactRecord({
      take: input.take,
      skip: input.skip,
      status: input.status,
      attendeeEmail: input.attendeeEmail,
    });
  }
  throw new Error(`${actionType} is not a Composio tool.`);
}

export function summarizeToolInput(
  tool: IntegrationToolDefinition,
  input: Record<string, unknown>,
) {
  const text = (key: string, max = 80) => {
    const value = input[key];
    return typeof value === "string" ? value.slice(0, max) : null;
  };
  if (
    tool.actionType === "email.send" ||
    tool.actionType === "gmail.send_email" ||
    tool.actionType === "gmail.create_draft"
  ) {
    const to = text("to");
    const subject = text("subject");
    return [to ? `to ${to}` : null, subject ? `"${subject}"` : null].filter(Boolean).join(" · ");
  }
  if (tool.actionType === "calendar.create") {
    const title = text("title");
    const attendee = text("attendeeEmail");
    const start = text("startAt");
    return [title, attendee ? `with ${attendee}` : null, start ? `at ${start}` : null]
      .filter(Boolean)
      .join(" · ");
  }
  if (tool.actionType === "slack.notify") {
    const channel = text("channel");
    return channel ? `in ${channel}` : "";
  }
  if (tool.actionType === "discord.send_message") {
    const channel = text("channelId");
    return channel ? `in channel ${channel}` : "";
  }
  if (tool.actionType === "whatsapp.send_message" || tool.actionType === "whatsapp.send_template") {
    const to = text("to");
    return to ? `to ${to}` : "";
  }
  if (tool.actionType === "sheets.append_row") {
    const spreadsheetId = text("spreadsheetId", 30);
    return spreadsheetId ? `in ${spreadsheetId}` : "";
  }
  if (tool.actionType === "sheets.find_row") {
    const query = text("query", 60);
    return query ? `matching "${query}"` : "";
  }
  if (tool.actionType === "hubspot.create_contact") {
    const email = text("email");
    return email ? `for ${email}` : "";
  }
  if (tool.actionType === "notion.create_page") {
    const title = text("title", 80);
    return title ? `"${title}"` : "";
  }
  if (tool.actionType === "airtable.create_record") {
    const table = text("tableIdOrName", 60);
    return table ? `in ${table}` : "";
  }
  if (tool.actionType === "linear.create_issue") {
    const title = text("title", 80);
    return title ? `"${title}"` : "";
  }
  if (tool.actionType === "typeform.get_responses") {
    const formId = text("formId", 40);
    return formId ? `for ${formId}` : "";
  }
  return "";
}
