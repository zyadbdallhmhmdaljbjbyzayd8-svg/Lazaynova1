import {
  pgTable,
  text,
  integer,
  bigint,
  boolean,
  timestamp,
  jsonb,
  real,
  index,
  uniqueIndex,
} from "drizzle-orm/pg-core";

/* ------------------------------------------------------------------ *
 * LAZAYNOVA Control Plane — persistence schema
 * Native-first: every AI artifact records its provenance (native vs
 * external bridge) and its integrity hash. Nothing claims to be a
 * LAZAYNOVA weight unless `source = 'native'` and `verifiedAt` is set.
 * ------------------------------------------------------------------ */

export const users = pgTable(
  "lz_users",
  {
    id: text("id").primaryKey(),
    email: text("email").notNull(),
    name: text("name").notNull(),
    passwordHash: text("password_hash").notNull(),
    role: text("role").notNull().default("operator"),
    locale: text("locale").notNull().default("ar"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("lz_users_email_uidx").on(t.email)],
);

export const apiKeys = pgTable(
  "lz_api_keys",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    prefix: text("prefix").notNull(),
    keyHash: text("key_hash").notNull(),
    label: text("label").notNull(),
    scopes: text("scopes").notNull().default("dispatch:read dispatch:write"),
    lastUsedAt: timestamp("last_used_at", { withTimezone: true }),
    revokedAt: timestamp("revoked_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("lz_api_keys_user_idx").on(t.userId)],
);

export const refreshTokens = pgTable(
  "lz_refresh_tokens",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    tokenHash: text("token_hash").notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    revokedAt: timestamp("revoked_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("lz_refresh_user_idx").on(t.userId)],
);

/* ----------------------------- Registry ---------------------------- */

export const datasets = pgTable(
  "lz_datasets",
  {
    id: text("id").primaryKey(),
    slug: text("slug").notNull(),
    version: text("version").notNull(),
    language: text("language").notNull().default("mixed"),
    samples: integer("samples").notNull().default(0),
    chars: integer("chars").notNull().default(0),
    license: text("license").notNull().default("UNSPECIFIED"),
    origin: text("origin").notNull().default("local"),
    sha256: text("sha256"),
    quality: jsonb("quality"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("lz_datasets_slug_version_uidx").on(t.slug, t.version)],
);

export const models = pgTable("lz_models", {
  id: text("id").primaryKey(),
  slug: text("slug").notNull(),
  displayName: text("display_name").notNull(),
  layer: text("layer").notNull(), // L3 | L4 | L5 | GATEWAY
  family: text("family").notNull().default("decoder_only_transformer"),
  source: text("source").notNull().default("native"), // native | external_bridge
  status: text("status").notNull().default("draft"), // draft|training|ready|degraded|retired
  version: text("version").notNull().default("0.0.0"),
  params: integer("params").notNull().default(0),
  config: jsonb("config").notNull(),
  license: text("license").notNull().default("Apache-2.0"),
  hfRepo: text("hf_repo"),
  externalWeights: boolean("external_weights").notNull().default(false),
  notes: text("notes"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const checkpoints = pgTable(
  "lz_checkpoints",
  {
    id: text("id").primaryKey(),
    modelId: text("model_id")
      .notNull()
      .references(() => models.id, { onDelete: "cascade" }),
    runId: text("run_id"),
    version: text("version").notNull(),
    sha256: text("sha256").notNull(),
    sizeBytes: integer("size_bytes").notNull().default(0),
    params: integer("params").notNull().default(0),
    storage: text("storage").notNull().default("postgres"), // postgres | local | hf_hub
    status: text("status").notNull().default("unverified"), // unverified|verified|corrupt
    payload: text("payload"),
    metrics: jsonb("metrics"),
    verifiedAt: timestamp("verified_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("lz_checkpoints_model_idx").on(t.modelId)],
);

export const trainingRuns = pgTable("lz_training_runs", {
  id: text("id").primaryKey(),
  modelId: text("model_id")
    .notNull()
    .references(() => models.id, { onDelete: "cascade" }),
  datasetId: text("dataset_id"),
  kind: text("kind").notNull().default("pretrain"),
  status: text("status").notNull().default("running"), // running|completed|failed|dry_run
  steps: integer("steps").notNull().default(0),
  seed: integer("seed").notNull().default(42),
  trainLoss: real("train_loss"),
  valLoss: real("val_loss"),
  perplexity: real("perplexity"),
  lr: real("lr"),
  batchTokens: integer("batch_tokens"),
  durationMs: integer("duration_ms"),
  resumedFrom: text("resumed_from"),
  config: jsonb("config"),
  curve: jsonb("curve"),
  error: text("error"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

/* ------------------------- Unified engine -------------------------- */

export const dispatchLogs = pgTable(
  "lz_dispatch_logs",
  {
    id: text("id").primaryKey(),
    requestId: text("request_id").notNull(),
    userId: text("user_id"),
    intent: text("intent").notNull().default("chat"),
    route: text("route").notNull(),
    engine: text("engine").notNull(),
    modelSlug: text("model_slug"),
    native: boolean("native").notNull().default(true),
    source: text("source").notNull().default("native"),
    status: text("status").notNull().default("ok"), // ok|fallback|error
    fallbackReason: text("fallback_reason"),
    latencyMs: integer("latency_ms").notNull().default(0),
    inputTokens: integer("input_tokens").notNull().default(0),
    outputTokens: integer("output_tokens").notNull().default(0),
    promptPreview: text("prompt_preview"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("lz_dispatch_created_idx").on(t.createdAt)],
);

export const conversations = pgTable("lz_conversations", {
  id: text("id").primaryKey(),
  userId: text("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  title: text("title").notNull().default("محادثة جديدة"),
  engine: text("engine").notNull().default("l3-native"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const messages = pgTable(
  "lz_messages",
  {
    id: text("id").primaryKey(),
    conversationId: text("conversation_id")
      .notNull()
      .references(() => conversations.id, { onDelete: "cascade" }),
    role: text("role").notNull(), // user | assistant | system
    content: text("content").notNull(),
    engine: text("engine"),
    native: boolean("native"),
    latencyMs: integer("latency_ms"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("lz_messages_conv_idx").on(t.conversationId)],
);

export const usageDaily = pgTable(
  "lz_usage_daily",
  {
    id: text("id").primaryKey(),
    userId: text("user_id").notNull(),
    day: text("day").notNull(), // YYYY-MM-DD (UTC)
    requests: integer("requests").notNull().default(0),
    tokensIn: integer("tokens_in").notNull().default(0),
    tokensOut: integer("tokens_out").notNull().default(0),
    fallbacks: integer("fallbacks").notNull().default(0),
    errors: integer("errors").notNull().default(0),
  },
  (t) => [uniqueIndex("lz_usage_user_day_uidx").on(t.userId, t.day)],
);

/* ---------------------- L4 code intelligence ----------------------- */

export const l4Files = pgTable("lz_l4_files", {
  id: text("id").primaryKey(),
  runId: text("run_id").notNull(),
  path: text("path").notNull(),
  language: text("language").notNull(),
  bytes: integer("bytes").notNull().default(0),
  lines: integer("lines").notNull().default(0),
  symbols: integer("symbols").notNull().default(0),
  parseStatus: text("parse_status").notNull().default("ok"), // ok|heuristic|error|skipped
  error: text("error"),
  indexedAt: timestamp("indexed_at", { withTimezone: true }).notNull().defaultNow(),
});

export const l4Symbols = pgTable(
  "lz_l4_symbols",
  {
    id: text("id").primaryKey(),
    runId: text("run_id").notNull(),
    fileId: text("file_id").notNull(),
    path: text("path").notNull(),
    name: text("name").notNull(),
    kind: text("kind").notNull(), // function|class|method|route|const|test
    language: text("language").notNull(),
    line: integer("line").notNull().default(0),
    signature: text("signature"),
    deps: jsonb("deps"),
    doc: text("doc"),
    tf: real("tf").notNull().default(0),
  },
  (t) => [index("lz_l4_symbols_run_idx").on(t.runId), index("lz_l4_symbols_name_idx").on(t.name)],
);

export const l4Runs = pgTable("lz_l4_runs", {
  id: text("id").primaryKey(),
  scope: text("scope").notNull().default("repo"),
  files: integer("files").notNull().default(0),
  symbols: integer("symbols").notNull().default(0),
  skipped: integer("skipped").notNull().default(0),
  errors: integer("errors").notNull().default(0),
  durationMs: integer("duration_ms").notNull().default(0),
  report: jsonb("report"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

/* --------------------- L5 research & evolution --------------------- */

export const l5Runs = pgTable("lz_l5_runs", {
  id: text("id").primaryKey(),
  kind: text("kind").notNull().default("research"), // research | evolution | plan
  query: text("query").notNull(),
  status: text("status").notNull().default("completed"),
  stepsUsed: integer("steps_used").notNull().default(0),
  stepsBudget: integer("steps_budget").notNull().default(6),
  confidence: real("confidence"),
  grounded: boolean("grounded").notNull().default(true),
  findings: jsonb("findings"),
  trace: jsonb("trace"),
  guardrails: jsonb("guardrails"),
  durationMs: integer("duration_ms").notNull().default(0),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

/* ------------------- Security / release / audit -------------------- */

export const auditEvents = pgTable(
  "lz_audit_events",
  {
    id: text("id").primaryKey(),
    actor: text("actor").notNull().default("anonymous"),
    action: text("action").notNull(),
    resource: text("resource"),
    result: text("result").notNull().default("allow"), // allow|deny|error
    ip: text("ip"),
    meta: jsonb("meta"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("lz_audit_created_idx").on(t.createdAt)],
);

export const releaseChecks = pgTable("lz_release_checks", {
  id: text("id").primaryKey(),
  section: text("section").notNull(),
  name: text("name").notNull(),
  batch: text("batch"),
  status: text("status").notNull().default("pending"), // pass|warn|fail|pending|blocked
  maxScore: integer("max_score").notNull().default(0),
  score: integer("score").notNull().default(0),
  evidence: text("evidence"),
  command: text("command"),
  verifiedAt: timestamp("verified_at", { withTimezone: true }),
});

export const repoFindings = pgTable("lz_repo_findings", {
  id: text("id").primaryKey(),
  batch: text("batch").notNull().default("batch-1"),
  area: text("area").notNull(),
  severity: text("severity").notNull().default("info"), // critical|high|medium|low|info
  title: text("title").notNull(),
  path: text("path"),
  detail: text("detail").notNull(),
  action: text("action"),
  state: text("state").notNull().default("open"), // open|fixed|accepted
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});
