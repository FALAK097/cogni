#!/usr/bin/env node

import { spawnSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";
import process from "node:process";
import { createInterface } from "node:readline/promises";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const PROD_ACCOUNT_ID = "598a393819cd44e21ef2145dabea9a2f";
const PROD_DATABASE_ID = "752d0d66-9897-4fb9-a8b2-fe40ca1a8071";
const D1_NAME = "cogni-db";
const R2_BUCKET = "cogni-uploads";
const VECTOR_INDEX = "cogni-kb-vectors";
const QUEUE_NAME = "cogni-ingestion";
const DLQ_NAME = "cogni-ingestion-dlq";

const rl = createInterface({ input: process.stdin, output: process.stdout });

function log(message) {
  console.log(`\n${message}`);
}

function fail(message) {
  console.error(`\n✖ ${message}`);
  process.exit(1);
}

async function ask(question, defaultValue = "", validate) {
  while (true) {
    const suffix = defaultValue ? ` [${defaultValue}]` : "";
    const raw = (await rl.question(`${question}${suffix}: `)).trim();
    const value = raw || defaultValue;
    if (!value) {
      console.log("  Please enter a value.");
      continue;
    }
    const error = validate?.(value);
    if (error) {
      console.log(`  ${error}`);
      continue;
    }
    return value;
  }
}

function hostnameError(value) {
  const host = value
    .toLowerCase()
    .replace(/^https?:\/\//, "")
    .replace(/\/.*$/, "");
  if (!host || host.includes("/") || host.includes(" ")) {
    return "Enter a hostname without a path, like support.yourdomain.com.";
  }
  if (!/^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+$/.test(host)) {
    return "Enter a valid hostname, like support.yourdomain.com.";
  }
  return null;
}

function emailError(value) {
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) return "Enter a valid email address.";
  return null;
}

function normalizeHost(value) {
  return value
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, "")
    .replace(/\/.*$/, "");
}

function run(command, args, { capture = false, allowFail = false, input, env } = {}) {
  const result = spawnSync(command, args, {
    cwd: ROOT,
    env: { ...process.env, ...env },
    encoding: "utf8",
    input,
    stdio: capture
      ? ["pipe", "pipe", "pipe"]
      : [input !== undefined ? "pipe" : "inherit", "inherit", "inherit"],
  });

  if (result.error) {
    if (allowFail) return { ok: false, status: 1, stdout: "", stderr: String(result.error) };
    fail(`Could not run ${command}: ${result.error.message}`);
  }
  if (result.status !== 0 && !allowFail) {
    fail(`${command} ${args.join(" ")} failed (exit ${result.status}).`);
  }
  return {
    ok: result.status === 0,
    status: result.status ?? 1,
    stdout: result.stdout ?? "",
    stderr: result.stderr ?? "",
  };
}

function wrangler(args, options = {}) {
  return run("npx", ["wrangler", ...args], options);
}

function printCommand(args) {
  console.log(`  $ npx wrangler ${args.join(" ")}`);
}

function findJson(value, matcher) {
  if (Array.isArray(value)) {
    for (const item of value) {
      const found = findJson(item, matcher);
      if (found) return found;
    }
    return null;
  }
  if (value && typeof value === "object") {
    if (matcher(value)) return value;
    for (const item of Object.values(value)) {
      const found = findJson(item, matcher);
      if (found) return found;
    }
  }
  return null;
}

function detectAccountId(whoamiJson) {
  try {
    const parsed = JSON.parse(whoamiJson);
    const account = findJson(
      parsed,
      (entry) =>
        typeof entry.id === "string" &&
        /^[0-9a-f]{32}$/i.test(entry.id) &&
        (typeof entry.name === "string" || "account" in entry),
    );
    if (account?.id) return account.id;
    const match = /"id"\s*:\s*"([0-9a-f]{32})"/i.exec(whoamiJson);
    return match?.[1] ?? "";
  } catch {
    const match = /\b([0-9a-f]{32})\b/i.exec(whoamiJson);
    return match?.[1] ?? "";
  }
}

function readD1List(env) {
  const result = wrangler(["d1", "list", "--json"], { capture: true, allowFail: true, env });
  if (!result.ok) return [];
  try {
    const parsed = JSON.parse(result.stdout);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function replaceRequired(content, pattern, replacement, label) {
  if (!pattern.test(content)) {
    console.log(`  ! Could not find ${label} to update; check it manually.`);
    return content;
  }
  return content.replace(pattern, replacement);
}

function patchConfig({ accountId, appDomain, adminEmail, replyEmail, mailDomain, databaseId }) {
  const wranglerPath = path.join(ROOT, "wrangler.jsonc");
  const cfConfigPath = path.join(ROOT, "cloudflare.config.ts");

  let wrangler = readFileSync(wranglerPath, "utf8");
  wrangler = replaceRequired(
    wrangler,
    /"account_id":\s*"[^"]*"/,
    `"account_id": "${accountId}"`,
    "wrangler account_id",
  );
  wrangler = wrangler.replaceAll(PROD_ACCOUNT_ID, accountId);
  wrangler = wrangler.replaceAll(PROD_DATABASE_ID, databaseId);
  wrangler = wrangler.replaceAll("widget-prod-uploads", R2_BUCKET);
  wrangler = replaceRequired(
    wrangler,
    /"pattern":\s*"[^"]*"/,
    `"pattern": "${appDomain}"`,
    "wrangler route pattern",
  );
  wrangler = replaceRequired(
    wrangler,
    /"BETTER_AUTH_URL":\s*"https:\/\/[^"]*"/,
    `"BETTER_AUTH_URL": "https://${appDomain}"`,
    "wrangler BETTER_AUTH_URL",
  );
  wrangler = replaceRequired(
    wrangler,
    /"APP_ROOT_DOMAIN":\s*"[^"]*"/g,
    `"APP_ROOT_DOMAIN": "${appDomain}"`,
    "wrangler APP_ROOT_DOMAIN",
  );
  wrangler = wrangler.replaceAll(/("APP_ROOT_DOMAIN":\s*)"[^"]*"/g, `$1"${appDomain}"`);
  wrangler = wrangler.replaceAll(/("ADMIN_ALLOWLIST_EMAILS":\s*)"[^"]*"/g, `$1"${adminEmail}"`);
  wrangler = wrangler.replaceAll(
    /("AUTH_EMAIL_FROM":\s*)"[^"]*"/g,
    `$1"Cogni <no-reply@${mailDomain}>"`,
  );
  wrangler = wrangler.replaceAll(/("PLATFORM_EMAIL_REPLY_TO":\s*)"[^"]*"/g, `$1"${replyEmail}"`);
  wrangler = wrangler.replaceAll(/"SELF_HOSTED":\s*"false"/g, '"SELF_HOSTED": "true"');
  writeFileSync(wranglerPath, wrangler);

  let cfConfig = readFileSync(cfConfigPath, "utf8");
  cfConfig = cfConfig.replaceAll(PROD_ACCOUNT_ID, accountId);
  cfConfig = cfConfig.replaceAll(PROD_DATABASE_ID, databaseId);
  cfConfig = cfConfig.replaceAll("widget-prod-uploads", R2_BUCKET);
  cfConfig = replaceRequired(
    cfConfig,
    /domains:\s*isDev \? undefined : \["[^"]*"\]/,
    `domains: isDev ? undefined : ["${appDomain}"]`,
    "Cloudflare config domains",
  );
  cfConfig = replaceRequired(
    cfConfig,
    /BETTER_AUTH_URL:\s*bindings\.text\(\s*isDev \? "http:\/\/127\.0\.0\.1:3000" : "https:\/\/[^"]*",?\s*\)/,
    `BETTER_AUTH_URL: bindings.text(\n          isDev ? "http://127.0.0.1:3000" : "https://${appDomain}",\n        )`,
    "Cloudflare config BETTER_AUTH_URL",
  );
  cfConfig = cfConfig.replaceAll(
    /APP_ROOT_DOMAIN:\s*bindings\.text\("[^"]*"\)/g,
    `APP_ROOT_DOMAIN: bindings.text("${appDomain}")`,
  );
  cfConfig = cfConfig.replaceAll(
    /ADMIN_ALLOWLIST_EMAILS:\s*bindings\.text\("[^"]*"\)/g,
    `ADMIN_ALLOWLIST_EMAILS: bindings.text("${adminEmail}")`,
  );
  cfConfig = cfConfig.replaceAll(
    /AUTH_EMAIL_FROM:\s*bindings\.text\("[^"]*"\)/g,
    `AUTH_EMAIL_FROM: bindings.text("Cogni <no-reply@${mailDomain}>")`,
  );
  cfConfig = cfConfig.replaceAll(
    /PLATFORM_EMAIL_REPLY_TO:\s*bindings\.text\("[^"]*"\)/g,
    `PLATFORM_EMAIL_REPLY_TO: bindings.text("${replyEmail}")`,
  );
  cfConfig = cfConfig.replaceAll(
    /SELF_HOSTED:\s*bindings\.text\("false"\)/g,
    'SELF_HOSTED: bindings.text("true")',
  );
  writeFileSync(cfConfigPath, cfConfig);
}

function putSecret(name, value, accountId) {
  const result = wrangler(["secret", "put", name], {
    input: `${value}\n`,
    allowFail: true,
    env: { CLOUDFLARE_ACCOUNT_ID: accountId },
  });
  return result.ok;
}

async function main() {
  log("Cogni self-host setup");
  console.log("This provisions Cloudflare resources, configures the Worker, and deploys Cogni.");

  log("1/6 · Cloudflare login");
  let whoami = wrangler(["whoami", "--json"], { capture: true, allowFail: true });
  if (!whoami.ok) {
    console.log("Logging in to Cloudflare...");
    wrangler(["login"]);
    whoami = wrangler(["whoami", "--json"], { capture: true, allowFail: true });
  }
  if (!whoami.ok) {
    fail("Cloudflare login failed. Run `npx wrangler login` and try again.");
  }
  const detectedAccountId = detectAccountId(whoami.stdout);

  log("2/6 · Deployment settings");
  const rootDomain = normalizeHost(
    await ask("Root domain managed in Cloudflare DNS (for example yourdomain.com)", "", (value) => {
      const normalized = normalizeHost(value);
      return (
        hostnameError(normalized) ||
        (normalized.split(".").length < 2 ? "Enter a full domain." : null)
      );
    }),
  );
  const appDomain = normalizeHost(
    await ask("Cogni app hostname", `support.${rootDomain}`, hostnameError),
  );
  const mailDomain = normalizeHost(
    await ask("Email sending subdomain", `mail.${rootDomain}`, hostnameError),
  );
  const adminEmail = (
    await ask("Admin account email", `admin@${rootDomain}`, emailError)
  ).toLowerCase();
  const replyEmail = (
    await ask("Reply-to email shown on platform emails", `hello@${rootDomain}`, emailError)
  ).toLowerCase();
  const accountId = await ask("Cloudflare account ID", detectedAccountId, (value) =>
    /^[0-9a-f]{32}$/i.test(value) ? null : "Enter a 32-character Cloudflare account ID.",
  );
  const openaiKey = await ask("OpenAI API key", "", (value) =>
    value.length > 10 ? null : "Enter your OpenAI API key.",
  );
  const openrouterKey = (
    await rl.question("OpenRouter API key (optional, press Enter to skip): ")
  ).trim();

  const env = { CLOUDFLARE_ACCOUNT_ID: accountId };

  log("3/6 · Provisioning Cloudflare resources");
  let databases = readD1List(env);
  let database = databases.find((entry) => entry.name === D1_NAME);
  if (!database) {
    printCommand(["d1", "create", D1_NAME]);
    wrangler(["d1", "create", D1_NAME], { env });
    databases = readD1List(env);
    database = databases.find((entry) => entry.name === D1_NAME);
  }
  const databaseId = database?.uuid ?? database?.id ?? database?.database_id;
  if (!databaseId) {
    fail(`Could not read the D1 database ID for ${D1_NAME}. Create it with wrangler and re-run.`);
  }
  console.log(`  ✓ D1 ${D1_NAME}`);

  console.log(`  Creating R2 bucket ${R2_BUCKET} (if needed)...`);
  wrangler(["r2", "bucket", "create", R2_BUCKET], { env, allowFail: true });

  console.log(`  Creating Vectorize index ${VECTOR_INDEX} (if needed)...`);
  wrangler(["vectorize", "create", VECTOR_INDEX, "--dimensions=1024", "--metric=cosine"], {
    env,
    allowFail: true,
  });

  console.log(`  Creating queues ${QUEUE_NAME} and ${DLQ_NAME} (if needed)...`);
  wrangler(["queues", "create", QUEUE_NAME], { env, allowFail: true });
  wrangler(["queues", "create", DLQ_NAME], { env, allowFail: true });

  console.log("  Configuring Cloudflare Email Sending (if cf CLI is authenticated)...");
  const cfWhoami = run("npx", ["cf", "auth", "whoami"], { capture: true, allowFail: true });
  if (cfWhoami.ok) {
    const emailResult = run(
      "npx",
      ["cf", "email-sending", "subdomains", "create", "-z", rootDomain, "--name", mailDomain],
      { allowFail: true },
    );
    if (!emailResult.ok) {
      console.log(
        `  ! Email subdomain not created automatically. Run: npx cf email-sending subdomains create -z ${rootDomain} --name ${mailDomain}`,
      );
    }
  } else {
    console.log(
      `  ! cf CLI is not logged in. After setup, run: npx cf auth login && npx cf email-sending subdomains create -z ${rootDomain} --name ${mailDomain}`,
    );
  }

  log("4/6 · Updating Cogni configuration");
  patchConfig({
    accountId,
    appDomain,
    adminEmail,
    replyEmail,
    mailDomain,
    databaseId,
  });
  console.log(
    `  ✓ SELF_HOSTED=true and ${appDomain} written to wrangler.jsonc and cloudflare.config.ts`,
  );

  log("5/6 · Setting Worker secrets");
  const secrets = new Map([
    ["BETTER_AUTH_SECRET", randomBytes(32).toString("base64url")],
    ["OPENAI_API_KEY", openaiKey],
  ]);
  if (openrouterKey) secrets.set("OPENROUTER_API_KEY", openrouterKey);
  const pendingSecrets = [];
  for (const [name, value] of secrets) {
    console.log(`  Setting ${name}...`);
    const ok = putSecret(name, value, accountId);
    if (!ok) pendingSecrets.push([name, value]);
  }

  log("6/6 · Migrating D1 and deploying");
  printCommand(["d1", "migrations", "apply", D1_NAME, "--remote"]);
  wrangler(["d1", "migrations", "apply", D1_NAME, "--remote"], { env });

  console.log("  Deploying Cogni to Cloudflare...");
  run("pnpm", ["deploy"], { env });

  if (pendingSecrets.length > 0) {
    console.log("  Finishing Worker secrets after the first deploy...");
    for (const [name, value] of pendingSecrets) {
      console.log(`  Setting ${name}...`);
      const ok = putSecret(name, value, accountId);
      if (!ok) {
        console.log(`  ! Set ${name} manually with: npx wrangler secret put ${name}`);
      }
    }
  }

  log("✓ Cogni is deployed");
  console.log(`  App:       https://${appDomain}`);
  console.log(`  MCP:       https://${appDomain}/api/mcp`);
  console.log(`  Admin:     ${adminEmail}`);
  console.log(`  Agent docs: https://${appDomain}/agent-instructions.md`);
  console.log("");
  console.log("Next steps:");
  console.log("  • Confirm your email sending DNS status is ready:");
  console.log(`    npx cf email-sending subdomains dns status <SUBDOMAIN_ID> -z ${rootDomain}`);
  console.log("  • Sign in with your admin email using Email OTP.");
  console.log("  • Optional: configure Google OAuth redirect URI:");
  console.log(`    https://${appDomain}/api/auth/callback/google`);
  console.log("  • Deploy updates later with:");
  console.log(
    "    git pull && pnpm install && npx wrangler d1 migrations apply cogni-db --remote && pnpm deploy",
  );
  rl.close();
}

main().catch((error) => {
  rl.close();
  fail(error instanceof Error ? error.message : "Self-host setup failed.");
});
