import assert from "node:assert/strict";
import { test } from "node:test";
import { build } from "esbuild";
import { resolve } from "node:path";

const state = {
  membershipRole: "MEMBER",
  sideEffects: 0,
  parseAttempts: 0,
  caseOperations: [],
  toolRequiresApproval: false,
  conversationLookups: 0,
  conversationScopes: [],
  actionExecutions: [],
  approvalCreations: [],
  requireDashboardContext: async () => ({
    db: {
      testDatabase: true,
      query: {
        conversation: {
          findFirst: async ({ where }) => {
            const state = globalThis.__privilegedRoutePermissionTest;
            state.conversationLookups += 1;
            state.conversationScopes.push(
              where(
                { id: "conversation.id", workspaceId: "conversation.workspaceId" },
                { eq: (field, value) => [field, value], and: (...conditions) => conditions },
              ),
            );
            return { id: "conversation-1" };
          },
        },
      },
    },
    workspace: { id: "workspace-1" },
    membership: { id: "member-1", role: state.membershipRole },
    session: { user: { id: "user-1" } },
  }),
};
globalThis.__privilegedRoutePermissionTest = state;

const stubs = {
  "server-only": `export {};`,
  "next/server": `export const NextResponse = { json: (value, init = {}) => new Response(JSON.stringify(value), { ...init, headers: { "content-type": "application/json", ...init.headers } }) };`,
  "@/lib/auth/dashboard-context": `export const requireDashboardContext = () => globalThis.__privilegedRoutePermissionTest.requireDashboardContext();`,
  "@/lib/auth/permissions": `export const canManageWorkspace = (role) => role === "OWNER";`,
  "@/lib/workflows/runner": `export const createWorkflowWithSteps = (...args) => { globalThis.__privilegedRoutePermissionTest.sideEffects += 1; return args; }; export const completeWorkflowRun = () => {}; export const updateWorkflowStep = () => {};`,
  "@/features/integrations/server/approval-service": `export const createApprovalRequest = async (input) => { const state = globalThis.__privilegedRoutePermissionTest; state.sideEffects += 1; state.approvalCreations.push(input); return { approval: { id: "approval-1", actionType: input.actionType, riskLevel: "LOW", summary: input.summary, status: "PENDING", expiresAt: "2026-10-07T00:00:00.000Z" }, token: "approval-token" }; }; export const getApprovalToken = () => "approval-token"; export const decideApprovalRequest = async (input) => { globalThis.__privilegedRoutePermissionTest.sideEffects += 1; return { id: input.approvalId, status: input.decision, actionType: "contact.update", payload: "{}", workflowRunId: null, workflowStepId: null }; };`,
  "@/features/integrations/server/tool-executor": `export const executeApprovedTool = async (input) => { const state = globalThis.__privilegedRoutePermissionTest; state.sideEffects += 1; state.actionExecutions.push(input); return { id: "action-1", result: {} }; };`,
  "@/features/integrations/server/tool-registry": `export const parseToolInput = (actionType, input) => ({ tool: { actionType, requiresApproval: globalThis.__privilegedRoutePermissionTest.toolRequiresApproval }, input });`,
  "@/features/agent-tests/input": `export const agentTestCaseInputSchema = { safeParse: (value) => ({ success: true, data: value }) };`,
  "@/features/agent-tests/server/cases": `export const createAgentTestCase = () => { globalThis.__privilegedRoutePermissionTest.sideEffects += 1; }; export const listAgentTestCases = () => []; export const updateAgentTestCase = async (...args) => { const state = globalThis.__privilegedRoutePermissionTest; state.sideEffects += 1; state.caseOperations.push({ operation: "update", args }); return { id: args[1] }; }; export const deleteAgentTestCase = async (...args) => { const state = globalThis.__privilegedRoutePermissionTest; state.sideEffects += 1; state.caseOperations.push({ operation: "delete", args }); return true; }; export class AgentTestCaseTitleConflictError extends Error {}; export class AgentTestSourceUnavailableError extends Error {}`,
  "@/lib/jobs/ingestion": `export const enqueueDocumentProcessing = () => { globalThis.__privilegedRoutePermissionTest.sideEffects += 1; };`,
  "@/features/knowledge/server/mime": `export const inferKnowledgeMimeType = () => "text/plain"; export const knowledgeSourceTypeFromMime = () => "TEXT";`,
  "@/lib/storage/index": `export const isAllowedKnowledgeUpload = () => true; export const saveObject = () => { globalThis.__privilegedRoutePermissionTest.sideEffects += 1; };`,
  "@/lib/storage": `export const deleteObject = () => { globalThis.__privilegedRoutePermissionTest.sideEffects += 1; };`,
  "@/features/integrations/server/composio-connections": `export const COMPOSIO_PROVIDER_SLUGS = {}; export const COMPOSIO_TOOLKITS = {}; export const createComposioClient = () => { globalThis.__privilegedRoutePermissionTest.sideEffects += 1; }; export const getComposioProviderBySlug = () => null; export const getOrCreateAuthConfig = () => {}; export const getComposioProviderKeyBySlug = () => null; export const getComposioToolkitSlug = () => null; export const getComposioIntegrationSlug = () => null; export const getOrCreateManagedAuthConfig = () => {}; export const createWorkspaceAuthConfig = () => {}; export const parseComposioIntegrationConfig = () => ({});`,
  "@/lib/db/schema": `const column = (name) => ({ name: String(name) }); const table = () => new Proxy({}, { get: (_target, prop) => (typeof prop === "symbol" ? undefined : column(prop)) }); export const integration = { workspaceId: "workspaceId", provider: "provider" }; export const approvalRequest = { id: "id", workspaceId: "workspaceId" }; export const workflowRun = { id: "id", workspaceId: "workspaceId", name: "name", idempotencyKey: "idempotencyKey", status: "status" }; export const document = { id: "id", workspaceId: "workspaceId" }; export const widget = { id: "id" }; export const workspace = table(); export const conversation = table(); export const conversationEvent = table(); export const conversationQaEvaluation = table(); export const conversationQaState = table(); export const contact = table(); export const domainEvent = table(); export const visitorSession = table();`,
  "@/features/widget/domain": `export const normalizeHostname = () => null; export const normalizeLauncherSize = () => "md"; export const normalizePosition = () => "right"; export const normalizeFontFamily = () => "system"; export const normalizeFontSize = () => "md"; export const normalizeLogoUrl = () => null; export const stringifyJsonArray = () => "[]";`,
  "@/features/widget/server/widget-service": `export const ensureWorkspaceWidget = () => ({}); export const getWidgetPublicationStatus = () => ({}); export const toWidgetSettings = () => ({});`,
  "@/lib/env/server": `export const env = {};`,
  "drizzle-orm": `export const and = (...args) => args; export const eq = (...args) => args; export const like = (...args) => args; export const inArray = (...args) => args; export const asc = (value) => value; export const desc = (value) => value; export const gt = (...args) => args; export const gte = (...args) => args; export const lt = (...args) => args; export const lte = (...args) => args; export const ne = (...args) => args; export const or = (...args) => args; export const isNotNull = (value) => value; export const isNull = (value) => value; export const sql = (...args) => args;`,
  "@/features/workflows/progression": `export const getWorkflowProgression = () => ({ kind: "complete" });`,
};

async function loadRoute(entryPoint) {
  const compiled = await build({
    entryPoints: [entryPoint],
    bundle: true,
    write: false,
    format: "esm",
    platform: "node",
    alias: { "@": resolve("src") },
    plugins: [
      {
        name: "privileged-route-permission-test",
        setup(buildContext) {
          buildContext.onResolve(
            { filter: /^(next\/server|server-only|drizzle-orm|@\/.*)$/ },
            (args) =>
              args.path in stubs
                ? { path: args.path, namespace: "privileged-route-permission-test" }
                : undefined,
          );
          buildContext.onLoad(
            { filter: /.*/, namespace: "privileged-route-permission-test" },
            (args) => ({ contents: stubs[args.path], loader: "js" }),
          );
        },
      },
    ],
  });
  return import(
    `data:text/javascript;base64,${Buffer.from(compiled.outputFiles[0].text).toString("base64")}`
  );
}

const integrationRoutes = await loadRoute("src/app/api/dashboard/integrations/route.ts");
const workflowRoutes = await loadRoute("src/app/api/dashboard/workflows/route.ts");
const advanceWorkflowRoute = await loadRoute(
  "src/app/api/dashboard/workflows/[workflow_id]/advance/route.ts",
);
const agentTestRoutes = await loadRoute("src/app/api/dashboard/agent-test-cases/route.ts");
const agentTestCaseRoute = await loadRoute(
  "src/app/api/dashboard/agent-test-cases/[case_id]/route.ts",
);
const knowledgeUploadRoute = await loadRoute(
  "src/app/api/dashboard/knowledge-base/upload/route.ts",
);
const knowledgeWebsiteRoute = await loadRoute(
  "src/app/api/dashboard/knowledge-base/sources/website/route.ts",
);
const knowledgeSourceRoute = await loadRoute(
  "src/app/api/dashboard/knowledge-base/sources/[source_id]/route.ts",
);
const widgetSettingsRoutes = await loadRoute("src/app/api/dashboard/widget/route.ts");
const approvalRoute = await loadRoute("src/app/api/dashboard/actions/[approval_id]/route.ts");
const actionRoutes = await loadRoute("src/app/api/dashboard/actions/route.ts");

const request = new Request("https://cogni.test/api/dashboard/mutation", {
  method: "POST",
  headers: { "content-type": "application/json" },
  body: "{}",
});

async function expectMemberDenied(handler, args = [request]) {
  state.membershipRole = "MEMBER";
  state.sideEffects = 0;
  const response = await handler(...args);
  assert.equal(response.status, 403);
  assert.equal(state.sideEffects, 0);
}

test("members cannot create or disconnect workspace integrations", async () => {
  await expectMemberDenied(integrationRoutes.POST);
  await expectMemberDenied(integrationRoutes.DELETE, [
    new Request("https://cogni.test/api/dashboard/integrations?slug=slack", {
      method: "DELETE",
    }),
  ]);
});

test("members cannot create or advance workflows", async () => {
  await expectMemberDenied(workflowRoutes.POST);
  await expectMemberDenied(advanceWorkflowRoute.POST, [
    request,
    { params: Promise.resolve({ workflow_id: "workflow-1" }) },
  ]);
});

test("members cannot create agent evaluation cases", async () => {
  await expectMemberDenied(agentTestRoutes.POST);
});

function actionProposalRequest() {
  return new Request("https://cogni.test/api/dashboard/actions", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      actionType: "contact.update",
      input: { contactId: "contact-1" },
      summary: "Update the customer contact",
      conversationId: "conversation-1",
    }),
  });
}

test("members cannot directly execute actions that do not require approval", async () => {
  state.membershipRole = "MEMBER";
  state.toolRequiresApproval = false;
  state.sideEffects = 0;
  state.conversationLookups = 0;
  state.conversationScopes = [];
  state.actionExecutions = [];
  state.approvalCreations = [];

  const response = await actionRoutes.POST(actionProposalRequest());

  assert.equal(response.status, 403);
  assert.equal(state.conversationLookups, 1);
  assert.deepEqual(state.conversationScopes, [
    [
      ["conversation.id", "conversation-1"],
      ["conversation.workspaceId", "workspace-1"],
    ],
  ]);
  assert.equal(state.sideEffects, 0);
  assert.deepEqual(state.actionExecutions, []);
  assert.deepEqual(state.approvalCreations, []);
});

test("owners may run direct actions while approval-required actions remain pending", async () => {
  state.membershipRole = "OWNER";
  state.toolRequiresApproval = false;
  state.sideEffects = 0;
  state.conversationLookups = 0;
  state.conversationScopes = [];
  state.actionExecutions = [];
  state.approvalCreations = [];

  const directResponse = await actionRoutes.POST(actionProposalRequest());
  assert.equal(directResponse.status, 200);
  assert.equal((await directResponse.json()).approval, null);
  assert.equal(state.actionExecutions.length, 1);
  assert.equal(state.actionExecutions[0].workspaceId, "workspace-1");
  assert.equal(state.actionExecutions[0].requestedById, "user-1");
  assert.equal(state.approvalCreations.length, 0);

  state.membershipRole = "MEMBER";
  state.toolRequiresApproval = true;
  state.sideEffects = 0;
  state.actionExecutions = [];
  state.approvalCreations = [];

  const approvalResponse = await actionRoutes.POST(actionProposalRequest());
  assert.equal(approvalResponse.status, 200);
  assert.equal((await approvalResponse.json()).approval.status, "PENDING");
  assert.equal(state.actionExecutions.length, 0);
  assert.equal(state.approvalCreations.length, 1);
  assert.equal(state.approvalCreations[0].workspaceId, "workspace-1");
  assert.equal(state.approvalCreations[0].conversationId, "conversation-1");
  assert.equal(state.sideEffects, 1);
});

test("members cannot parse or decide pending action approvals", async () => {
  state.parseAttempts = 0;
  const malformedRequest = new Request("https://cogni.test/api/dashboard/actions/approval-1", {
    method: "PATCH",
    body: "{",
  });
  malformedRequest.json = async () => {
    state.parseAttempts += 1;
    throw new Error("A denied approval request must not be parsed.");
  };

  await expectMemberDenied(approvalRoute.PATCH, [
    malformedRequest,
    { params: Promise.resolve({ approval_id: "approval-1" }) },
  ]);
  assert.equal(state.parseAttempts, 0);
});

test("owners can reject approvals without executing the approved action", async () => {
  state.membershipRole = "OWNER";
  state.sideEffects = 0;
  const response = await approvalRoute.PATCH(
    new Request("https://cogni.test/api/dashboard/actions/approval-1", {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ token: "approval-token", decision: "REJECTED" }),
    }),
    { params: Promise.resolve({ approval_id: "approval-1" }) },
  );

  assert.equal(response.status, 200);
  assert.deepEqual((await response.json()).action, null);
  assert.equal(state.sideEffects, 1);
});

test("members cannot parse or change legacy widget settings", async () => {
  for (const handler of [widgetSettingsRoutes.PUT, widgetSettingsRoutes.POST]) {
    state.parseAttempts = 0;
    const malformedRequest = new Request("https://cogni.test/api/dashboard/widget", {
      method: handler === widgetSettingsRoutes.PUT ? "PUT" : "POST",
      body: "{",
    });
    malformedRequest.json = async () => {
      state.parseAttempts += 1;
      throw new Error("A denied settings request must not be parsed.");
    };

    await expectMemberDenied(handler, [malformedRequest]);
    assert.equal(state.parseAttempts, 0);
  }
});

test("members cannot upload, add, retry, or delete knowledge sources", async () => {
  const uploadRequest = new Request("https://cogni.test/api/dashboard/knowledge-base/upload", {
    method: "POST",
    body: "not multipart",
  });
  uploadRequest.formData = async () => {
    state.sideEffects += 1;
    throw new Error("A denied upload request must not be parsed.");
  };

  await expectMemberDenied(knowledgeUploadRoute.POST, [uploadRequest]);
  await expectMemberDenied(knowledgeWebsiteRoute.POST);
  await expectMemberDenied(knowledgeSourceRoute.PATCH, [
    request,
    { params: Promise.resolve({ source_id: "source-1" }) },
  ]);
  await expectMemberDenied(knowledgeSourceRoute.DELETE, [
    request,
    { params: Promise.resolve({ source_id: "source-1" }) },
  ]);
});

const agentTestCaseId = "c0000000-0000-4000-8000-000000000001";
const agentTestCaseParams = { params: Promise.resolve({ case_id: agentTestCaseId }) };

test("members cannot update or delete agent evaluation cases", async () => {
  state.parseAttempts = 0;
  const malformedRequest = new Request("https://cogni.test/api/dashboard/agent-test-cases/case-1", {
    method: "PATCH",
    body: "{",
  });
  malformedRequest.json = async () => {
    state.parseAttempts += 1;
    throw new Error("A denied agent test update must not be parsed.");
  };

  await expectMemberDenied(agentTestCaseRoute.PATCH, [malformedRequest, agentTestCaseParams]);
  assert.equal(state.parseAttempts, 0);
  await expectMemberDenied(agentTestCaseRoute.DELETE, [
    new Request("https://cogni.test/api/dashboard/agent-test-cases/case-1", { method: "DELETE" }),
    agentTestCaseParams,
  ]);
  assert.deepEqual(state.caseOperations, []);
});

test("owners update and delete agent test cases using the active workspace and validated case id", async () => {
  state.membershipRole = "OWNER";
  state.sideEffects = 0;
  state.caseOperations = [];
  const updateRequest = new Request("https://cogni.test/api/dashboard/agent-test-cases/case-1", {
    method: "PATCH",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      title: "Refund policy",
      prompt: "Can I get a refund?",
      expectedOutcome: "Explains policy",
    }),
  });
  const updateResponse = await agentTestCaseRoute.PATCH(updateRequest, agentTestCaseParams);
  assert.equal(updateResponse.status, 200);
  assert.deepEqual(state.caseOperations[0], {
    operation: "update",
    args: [
      "workspace-1",
      agentTestCaseId,
      { title: "Refund policy", prompt: "Can I get a refund?", expectedOutcome: "Explains policy" },
    ],
  });

  const deleteResponse = await agentTestCaseRoute.DELETE(
    new Request("https://cogni.test/api/dashboard/agent-test-cases/case-1", { method: "DELETE" }),
    agentTestCaseParams,
  );
  assert.equal(deleteResponse.status, 200);
  assert.deepEqual(state.caseOperations[1], {
    operation: "delete",
    args: ["workspace-1", agentTestCaseId],
  });
});

test("owner case writes reject oversized bodies before saving and disable caching", async () => {
  state.membershipRole = "OWNER";
  state.caseOperations = [];
  for (const [handler, args] of [
    [agentTestRoutes.POST, []],
    [agentTestCaseRoute.PATCH, [agentTestCaseParams]],
  ]) {
    const response = await handler(
      new Request("https://cogni.test/api/dashboard/agent-test-cases", {
        method: args.length ? "PATCH" : "POST",
        body: JSON.stringify({ prompt: "x".repeat(20_000) }),
      }),
      ...args,
    );
    assert.equal(response.status, 413);
    assert.equal(response.headers.get("cache-control"), "private, no-store, max-age=0");
  }
  assert.deepEqual(state.caseOperations, []);
});
