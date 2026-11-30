"use client";

import React, { useState } from "react";
import {
  Badge,
  Bar,
  Btn,
  CodeBlock,
  Empty,
  Field,
  Icons,
  Json,
  KV,
  Notice,
  Panel,
  Spinner,
  Stat,
  api,
  formatBytes,
  getToken,
  num,
  shortHash,
  timeAgo,
  usePoll,
} from "./ui";

/* ================================ registry =============================== */

interface RegistryPayload {
  models: { id: string; slug: string; displayName: string; layer: string; family: string; source: string; status: string; version: string; params: number; license: string; hfRepo: string | null; externalWeights: boolean; notes: string | null; createdAt: string }[];
  checkpoints: { id: string; version: string; sha256: string; sizeBytes: number; params: number; storage: string; status: string; verifiedAt: string | null; createdAt: string }[];
  trainingRuns: { id: string; kind: string; status: string; steps: number; seed: number; valLoss: number | null; perplexity: number | null; durationMs: number | null; createdAt: string }[];
  datasets: { id: string; slug: string; version: string; language: string; samples: number; chars: number; license: string; origin: string; sha256: string | null }[];
  integrity: { verified: number; unverified: number; corrupt: number };
}

export function RegistryView() {
  const reg = usePoll<RegistryPayload>("/api/v1/models");
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat label="models" value={reg.data?.models.length ?? 0} tone="nova" />
        <Stat label="verified checkpoints" value={reg.data?.integrity.verified ?? 0} tone="signal" />
        <Stat label="unverified" value={reg.data?.integrity.unverified ?? 0} tone="warn" />
        <Stat label="corrupt" value={reg.data?.integrity.corrupt ?? 0} tone={reg.data?.integrity.corrupt ? "danger" : "default"} />
      </div>

      <Panel title="سجل النماذج" subtitle="المصدر (native / external_bridge) مُعلن لكل نموذج" icon={<Icons.box className="h-4 w-4" />} dense>
        {(reg.data?.models ?? []).length === 0 ? <Empty text="السجل فارغ — شغّل Bootstrap." /> : (
          <div className="overflow-x-auto">
            <table className="lz-table" dir="ltr">
              <thead><tr><th>slug</th><th>layer</th><th>family</th><th>source</th><th>status</th><th>params</th><th>license</th><th>version</th></tr></thead>
              <tbody>
                {(reg.data?.models ?? []).map((m) => (
                  <tr key={m.id}>
                    <td className="lz-mono text-white">{m.slug}</td>
                    <td><Badge value={m.layer} /></td>
                    <td className="lz-mono text-[#8b93ab]">{m.family}</td>
                    <td><Badge value={m.source} /></td>
                    <td><Badge value={m.status} /></td>
                    <td className="lz-mono">{m.params > 0 ? m.params.toLocaleString("en") : "—"}</td>
                    <td className="lz-mono text-[#5d6580]">{m.license}</td>
                    <td className="lz-mono">{m.version}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {(reg.data?.models ?? []).some((m) => m.notes) && (
          <ul className="mt-3 space-y-1.5">
            {(reg.data?.models ?? []).filter((m) => m.notes).map((m) => (
              <li key={m.id} className="text-[0.72rem] leading-relaxed text-[#8b93ab]"><span className="lz-mono text-[#ff8f74]" dir="ltr">{m.slug}</span>: {m.notes}</li>
            ))}
          </ul>
        )}
      </Panel>

      <div className="grid gap-4 lg:grid-cols-2">
        <Panel title="Checkpoints" subtitle="التخزين والبصمة وحالة التحقق" icon={<Icons.lock className="h-4 w-4" />} dense>
          {(reg.data?.checkpoints ?? []).length === 0 ? <Empty text="لا checkpoints." /> : (
            <table className="lz-table" dir="ltr">
              <thead><tr><th>version</th><th>params</th><th>size</th><th>storage</th><th>sha256</th><th>status</th></tr></thead>
              <tbody>
                {(reg.data?.checkpoints ?? []).map((c) => (
                  <tr key={c.id}>
                    <td className="lz-mono">{c.version}</td>
                    <td className="lz-mono">{c.params.toLocaleString("en")}</td>
                    <td className="lz-mono">{formatBytes(c.sizeBytes)}</td>
                    <td className="lz-mono text-[#8b93ab]">{c.storage}</td>
                    <td className="lz-mono text-[#5d6580]">{shortHash(c.sha256, 14)}</td>
                    <td><Badge value={c.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Panel>

        <Panel title="البيانات وعمليات التدريب" icon={<Icons.clipboard className="h-4 w-4" />} dense>
          <div className="mb-3">
            <div className="mb-1.5 text-[0.68rem] uppercase tracking-[0.1em] text-[#5d6580]">datasets</div>
            {(reg.data?.datasets ?? []).length === 0 ? <Empty text="لا توجد بيانات مسجّلة." /> : (
              <table className="lz-table" dir="ltr">
                <thead><tr><th>slug</th><th>samples</th><th>language</th><th>license</th><th>sha256</th></tr></thead>
                <tbody>
                  {(reg.data?.datasets ?? []).map((d) => (
                    <tr key={d.id}>
                      <td className="lz-mono">{d.slug}</td>
                      <td className="lz-mono">{d.samples}</td>
                      <td className="lz-mono text-[#8b93ab]">{d.language}</td>
                      <td className="lz-mono text-[#5d6580]">{d.license}</td>
                      <td className="lz-mono text-[#5d6580]">{shortHash(d.sha256, 12)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
          <div className="text-[0.68rem] uppercase tracking-[0.1em] text-[#5d6580]">training runs</div>
          {(reg.data?.trainingRuns ?? []).length === 0 ? <Empty text="لا عمليات." /> : (
            <table className="lz-table" dir="ltr">
              <thead><tr><th>kind</th><th>status</th><th>steps</th><th>val loss</th><th>ppl</th><th>when</th></tr></thead>
              <tbody>
                {(reg.data?.trainingRuns ?? []).map((r) => (
                  <tr key={r.id}>
                    <td className="lz-mono">{r.kind}</td>
                    <td><Badge value={r.status} /></td>
                    <td className="lz-mono">{r.steps}</td>
                    <td className="lz-mono">{num(r.valLoss, 4)}</td>
                    <td className="lz-mono">{num(r.perplexity, 2)}</td>
                    <td className="text-[#5d6580]">{timeAgo(r.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Panel>
      </div>
    </div>
  );
}

/* ================================== chat ================================= */

interface ChatPayload {
  conversationId: string;
  dispatch: { provenance: { engine: string; source: string }; status: string; latencyMs: number; intent: string; honesty: string };
  history: { id: string; role: string; content: string; engine: string | null; native: boolean | null; latencyMs: number | null; createdAt: string }[];
}

export function ChatView() {
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [convId, setConvId] = useState("");
  const [thread, setThread] = useState<ChatPayload["history"]>([]);
  const [meta, setMeta] = useState<ChatPayload["dispatch"] | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  const send = async () => {
    if (!text.trim()) return;
    setBusy(true);
    setMsg(null);
    const res = await api<ChatPayload>("/api/v1/chat", { method: "POST", body: { message: text, conversationId: convId || undefined } });
    setBusy(false);
    if (res.ok) {
      setConvId(res.data.conversationId);
      setThread(res.data.history);
      setMeta(res.data.dispatch);
      setText("");
    } else setMsg(`${res.code}: ${res.message}`);
  };

  return (
    <div className="space-y-4">
      <Panel title="محادثة عبر المحرك الموحّد" subtitle="كل رد يُخزَّن مع اسم المحرك وعلامة native" icon={<Icons.chat className="h-4 w-4" />}>
        {msg && <div className="mb-3"><Notice tone="danger">{msg}</Notice></div>}
        {!getToken() && <div className="mb-3"><Notice tone="warn">يلزم توكن: شغّل Bootstrap من تبويب «نظرة عامة» ثم أعد المحاولة.</Notice></div>}
        <div className="flex gap-2">
          <input value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => e.key === "Enter" && send()} placeholder="اكتب رسالتك…" className="lz-input" />
          <Btn variant="primary" onClick={send} disabled={busy || !text.trim()}>{busy ? <Spinner label="…" /> : "إرسال"}</Btn>
        </div>
        {meta && (
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <Badge value={meta.provenance.engine} /><Badge value={meta.provenance.source} /><Badge value={meta.status} />
            <span className="lz-mono text-[0.66rem] text-[#5d6580]" dir="ltr">{meta.latencyMs} ms · intent {meta.intent}</span>
          </div>
        )}
      </Panel>

      <Panel title={convId ? `المحادثة ${shortHash(convId, 14)}` : "المحادثة"} dense>
        {thread.length === 0 ? <Empty text="لا رسائل بعد." /> : (
          <ul className="space-y-3">
            {thread.map((m) => (
              <li key={m.id} className={m.role === "user" ? "flex justify-start" : "flex justify-end"}>
                <div className={m.role === "user" ? "lz-panel-flat max-w-[85%] px-3 py-2" : "max-w-[85%] rounded-[12px] border border-[#ff6b4a44] bg-[#ff6b4a12] px-3 py-2"}>
                  <div className="whitespace-pre-wrap text-[0.8rem] leading-relaxed text-[#e3e8f5]">{m.content}</div>
                  <div className="lz-mono mt-1 text-[0.62rem] text-[#5d6580]" dir="ltr">
                    {m.role}{m.engine ? ` · ${m.engine}` : ""}{m.native === false ? " · external" : ""}{m.latencyMs ? ` · ${m.latencyMs}ms` : ""}
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </div>
  );
}

/* ================================= audit ================================= */

interface AuditPayload {
  repoFacts: { key: string; value: string }[];
  summary: { total: number; bySeverity: Record<string, number>; open: number; fixed: number; accepted: number };
  findings: { id: string; batch: string; area: string; severity: string; title: string; path?: string | null; detail: string; action: string; state: string }[];
  securityEvents: { id: string; actor: string; action: string; result: string; resource: string | null; createdAt: string }[];
  method: string;
}

export function AuditView() {
  const audit = usePoll<AuditPayload>("/api/v1/audit");
  const [sev, setSev] = useState("");
  const items = (audit.data?.findings ?? []).filter((f) => !sev || f.severity === sev);

  return (
    <div className="space-y-4">
      <Notice tone="info">منهجية التدقيق: {audit.data?.method ?? "…"}</Notice>

      <div className="grid gap-4 lg:grid-cols-3">
        <Panel title="حقائق المستودع" subtitle="قِيست من نسخة حقيقية للفرع المستهدف" icon={<Icons.scope className="h-4 w-4" />} className="lg:col-span-2" dense>
          <div className="grid gap-1.5 md:grid-cols-2">
            {(audit.data?.repoFacts ?? []).map((f) => (
              <div key={f.key} className="lz-panel-flat px-3 py-2">
                <div className="text-[0.64rem] uppercase tracking-[0.1em] text-[#5d6580]">{f.key}</div>
                <div className="lz-mono mt-0.5 break-words text-[0.72rem] text-[#dfe4f2]" dir="ltr">{f.value}</div>
              </div>
            ))}
          </div>
        </Panel>
        <Panel title="ملخّص" icon={<Icons.clipboard className="h-4 w-4" />}>
          <div className="space-y-2">
            <Stat label="total findings" value={audit.data?.summary.total ?? 0} tone="nova" />
            <div className="flex flex-wrap gap-1.5">
              {Object.entries(audit.data?.summary.bySeverity ?? {}).map(([k, v]) => <span key={k} className="lz-chip"><Badge value={k} /> {v}</span>)}
            </div>
            <KV rows={[["open", audit.data?.summary.open ?? 0], ["fixed", audit.data?.summary.fixed ?? 0], ["accepted", audit.data?.summary.accepted ?? 0]]} />
            <div className="flex flex-wrap gap-1.5 pt-2">
              {["", "critical", "high", "medium", "low", "info"].map((s) => (
                <button key={s || "all"} type="button" onClick={() => setSev(s)} className={sev === s ? "lz-chip border-[#ff6b4a88] text-white" : "lz-chip hover:text-white"}>{s || "الكل"}</button>
              ))}
            </div>
          </div>
        </Panel>
      </div>

      <Panel title="النتائج" subtitle={`${items.length} نتيجة معروضة`} icon={<Icons.alert className="h-4 w-4" />}>
        <div className="space-y-2">
          {items.map((f) => (
            <article key={f.id} className="lz-panel-flat p-3">
              <div className="flex flex-wrap items-center gap-2">
                <span className="lz-mono text-[0.68rem] text-[#5d6580]">{f.id}</span>
                <Badge value={f.severity} />
                <Badge value={f.state} />
                <span className="lz-chip lz-mono">{f.batch}</span>
                <span className="lz-chip">{f.area}</span>
              </div>
              <h3 className="mt-1.5 text-[0.86rem] font-semibold text-white">{f.title}</h3>
              {f.path ? <div className="lz-mono mt-0.5 text-[0.68rem] text-[#8b6cff]" dir="ltr">{f.path}</div> : null}
              <p className="mt-1.5 text-[0.76rem] leading-relaxed text-[#a8b0c6]">{f.detail}</p>
              <p className="mt-1.5 text-[0.74rem] leading-relaxed text-[#7dffcf]"><span className="text-[#5d6580]">الإجراء: </span>{f.action}</p>
            </article>
          ))}
        </div>
      </Panel>
    </div>
  );
}

/* ================================ security =============================== */

interface SecurityPayload {
  principal: { id: string; email: string; role: string };
  apiKeys: { id: string; prefix: string; label: string; scopes: string; lastUsedAt: string | null; createdAt: string }[];
  usage: { day: string; requests: number; tokensIn: number; tokensOut: number; fallbacks: number; errors: number }[];
}

interface LogsPayload {
  dispatch: { total: number; nativeShare: number; byStatus: { status: string; n: number }[]; recent: { requestId: string; engine: string; source: string; status: string; latencyMs: number; promptPreview: string | null; createdAt: string; fallbackReason: string | null }[] };
  securityEvents: { id: string; actor: string; action: string; result: string; resource: string | null; ip: string | null; createdAt: string }[];
}

export function SecurityView() {
  const me = usePoll<SecurityPayload>("/api/v1/auth/me");
  const logs = usePoll<LogsPayload>("/api/v1/logs");
  const [busy, setBusy] = useState(false);
  const [issued, setIssued] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  const createKey = async () => {
    setBusy(true);
    setMsg(null);
    const res = await api<{ plaintext: string; prefix: string }>("/api/v1/keys", { method: "POST", body: { label: "termux" } });
    setBusy(false);
    if (res.ok) { setIssued(res.data.plaintext); me.reload(); } else setMsg(`${res.code}: ${res.message}`);
  };

  const posture: { label: string; value: string; tone: string }[] = [
    { label: "كلمات المرور", value: "scrypt N=16384,r=8,p=1 + salt عشوائي", tone: "pass" },
    { label: "التوكنات", value: "HS256 JWT؛ مفتاح صريح LZ_JWT_SECRET أو مشتق من DATABASE_URL، وفشل مغلق في الإنتاج بدونهما", tone: "pass" },
    { label: "مفاتيح API", value: "يُخزَّن sha256 فقط ويُعرض المفتاح مرة واحدة", tone: "pass" },
    { label: "تحديد المعدل", value: "token bucket لكل نطاق (auth/dispatch/train/index/read)", tone: "pass" },
    { label: "حجم الحمولة", value: "حد أقصى 256 KiB لكل طلب (8 KiB للمصادقة)", tone: "pass" },
    { label: "الجسر الخارجي", value: "معطّل ما لم يُضبط LZ_EXTERNAL_BRIDGE_URL + KEY", tone: "pass" },
    { label: "الأوزان في Git", value: "*.pt/*.gguf/*.bin/*.safetensors مستثناة (تم التحقق)", tone: "pass" },
    { label: "ملفات .env", value: "مستثناة في كل المستويات؛ لا تُطبع قيمها إطلاقاً", tone: "pass" },
  ];

  return (
    <div className="space-y-4">
      <div className="grid gap-4 lg:grid-cols-3">
        <Panel title="الجلسة الحالية" icon={<Icons.lock className="h-4 w-4" />}>
          {me.data ? (
            <>
              <KV rows={[["user", me.data.principal.email], ["role", me.data.principal.role], ["id", shortHash(me.data.principal.id, 18)], ["token", getToken() ? "present (local)" : "missing"]]} />
              <div className="mt-3"><Btn variant="plasma" size="sm" onClick={createKey} disabled={busy}>{busy ? <Spinner /> : "إصدار مفتاح API"}</Btn></div>
              {issued && <div className="mt-2"><Notice tone="warn"><span className="lz-mono" dir="ltr">{issued}</span> — يُعرض مرة واحدة؛ لا يُخزَّن سوى sha256.</Notice></div>}
              {msg && <div className="mt-2"><Notice tone="danger">{msg}</Notice></div>}
            </>
          ) : (
            <Notice tone="warn">لا توجد جلسة. شغّل Bootstrap من تبويب «نظرة عامة».</Notice>
          )}
        </Panel>

        <Panel title="مفاتيح API" icon={<Icons.clipboard className="h-4 w-4" />} className="lg:col-span-2" dense>
          {(me.data?.apiKeys ?? []).length === 0 ? <Empty text="لا مفاتيح صادرة." /> : (
            <table className="lz-table" dir="ltr">
              <thead><tr><th>prefix</th><th>label</th><th>scopes</th><th>last used</th><th>created</th></tr></thead>
              <tbody>
                {(me.data?.apiKeys ?? []).map((k) => (
                  <tr key={k.id}>
                    <td className="lz-mono text-white">{k.prefix}…</td>
                    <td>{k.label}</td>
                    <td className="lz-mono text-[#5d6580]">{k.scopes}</td>
                    <td className="text-[#5d6580]">{k.lastUsedAt ? timeAgo(k.lastUsedAt) : "never"}</td>
                    <td className="text-[#5d6580]">{timeAgo(k.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Panel>
      </div>

      <Panel title="الوضعية الأمنية" subtitle="ما هو مُطبَّق فعلياً في الكود" icon={<Icons.shield className="h-4 w-4" />}>
        <div className="grid gap-2 md:grid-cols-2 xl:grid-cols-4">
          {posture.map((p) => (
            <div key={p.label} className="lz-panel-flat p-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[0.78rem] text-white">{p.label}</span>
                <Badge value={p.tone} label="enforced" />
              </div>
              <div className="mt-1 text-[0.7rem] leading-relaxed text-[#8b93ab]">{p.value}</div>
            </div>
          ))}
        </div>
      </Panel>

      <div className="grid gap-4 lg:grid-cols-2">
        <Panel title="سجل الأحداث الأمنية" icon={<Icons.scope className="h-4 w-4" />} dense>
          {(logs.data?.securityEvents ?? []).length === 0 ? <Empty text="لا أحداث بعد." /> : (
            <table className="lz-table" dir="ltr">
              <thead><tr><th>actor</th><th>action</th><th>result</th><th>resource</th><th>when</th></tr></thead>
              <tbody>
                {(logs.data?.securityEvents ?? []).slice(0, 15).map((e) => (
                  <tr key={e.id}>
                    <td className="lz-mono text-[#8b93ab]">{e.actor}</td>
                    <td className="lz-mono text-white">{e.action}</td>
                    <td><Badge value={e.result === "allow" ? "allow" : e.result === "deny" ? "denied" : "error"} label={e.result} /></td>
                    <td className="lz-mono text-[#5d6580]">{e.resource ?? "—"}</td>
                    <td className="text-[#5d6580]">{timeAgo(e.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Panel>

        <Panel title="الاستخدام اليومي" subtitle="الحصة الفعلية المسجّلة في قاعدة البيانات" icon={<Icons.gauge className="h-4 w-4" />} dense>
          {(me.data?.usage ?? []).length === 0 ? <Empty text="لا استخدام مسجّل." /> : (
            <table className="lz-table" dir="ltr">
              <thead><tr><th>day</th><th>requests</th><th>tokens in</th><th>tokens out</th><th>fallbacks</th><th>errors</th></tr></thead>
              <tbody>
                {(me.data?.usage ?? []).map((u) => (
                  <tr key={u.day}>
                    <td className="lz-mono">{u.day}</td>
                    <td className="lz-mono">{u.requests}</td>
                    <td className="lz-mono text-[#8b93ab]">{u.tokensIn}</td>
                    <td className="lz-mono text-[#8b93ab]">{u.tokensOut}</td>
                    <td className="lz-mono text-[#ffdf9e]">{u.fallbacks}</td>
                    <td className="lz-mono text-[#ffa8b8]">{u.errors}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          <div className="mt-3 text-[0.7rem] text-[#5d6580]">
            نسبة الخدمة الأصلية: <span className="lz-mono text-[#7dffcf]">{((logs.data?.dispatch.nativeShare ?? 0) * 100).toFixed(1)}%</span> من {logs.data?.dispatch.total ?? 0} طلب
          </div>
        </Panel>
      </div>
    </div>
  );
}

/* ================================ release ================================ */

interface ReleasePayload {
  generatedAt: string;
  total: number;
  maxTotal: number;
  verdict: string;
  blockers: string[];
  honesty: string;
  sections: { id: string; title: string; maxScore: number; score: number; checks: { name: string; status: string; points: number; maxPoints: number; evidence: string; command?: string }[] }[];
}

export function ReleaseView() {
  const rel = usePoll<ReleasePayload>("/api/v1/release");
  const [open, setOpen] = useState<string | null>(null);
  const pct = rel.data ? Math.round((rel.data.total / rel.data.maxTotal) * 100) : 0;

  return (
    <div className="space-y-4">
      <div className="lz-panel p-4">
        <div className="flex flex-col items-start justify-between gap-4 md:flex-row md:items-center">
          <div>
            <div className="text-[0.68rem] uppercase tracking-[0.18em] text-[#5d6580]">release readiness</div>
            <div className="mt-1 flex items-baseline gap-2">
              <span className="lz-mono text-[2.4rem] font-bold text-white">{rel.data?.total ?? 0}</span>
              <span className="lz-mono text-[1rem] text-[#5d6580]">/ {rel.data?.maxTotal ?? 100}</span>
              <span className="lz-chip border-[#ff6b4a66] text-[#ff8f74]">{rel.data?.verdict ?? "…"}</span>
            </div>
            <p className="mt-2 max-w-3xl text-[0.76rem] leading-relaxed text-[#a8b0c6]">{rel.data?.honesty}</p>
          </div>
          <div className="w-full md:w-72">
            <Bar value={pct} max={100} tone={pct >= 90 ? "signal" : pct >= 50 ? "nova" : "plasma"} />
            <div className="lz-mono mt-1 text-[0.68rem] text-[#5d6580]" dir="ltr">{pct}% · generated {rel.data ? new Date(rel.data.generatedAt).toLocaleString("en") : "—"}</div>
            <div className="mt-3"><Btn size="sm" onClick={rel.reload}><Icons.refresh className="h-3.5 w-3.5" /> إعادة الحساب</Btn></div>
          </div>
        </div>
      </div>

      {rel.data && rel.data.blockers.length > 0 && (
        <Panel title="العوائق" subtitle="لا تُحتسب البنود المتعثرة ناجحة أبداً" icon={<Icons.alert className="h-4 w-4" />}>
          <ul className="space-y-1.5">
            {rel.data.blockers.map((b) => <li key={b} className="text-[0.76rem] leading-relaxed text-[#ffc0cb]">• {b}</li>)}
          </ul>
        </Panel>
      )}

      <div className="space-y-3">
        {(rel.data?.sections ?? []).map((s) => (
          <Panel key={s.id} title={s.title} subtitle={`${s.score}/${s.maxScore} نقطة`} icon={<Icons.clipboard className="h-4 w-4" />} dense
            actions={<Btn size="sm" onClick={() => setOpen(open === s.id ? null : s.id)}>{open === s.id ? "إخفاء" : "تفاصيل"}</Btn>}>
            <Bar value={s.score} max={s.maxScore} tone={s.score >= s.maxScore ? "signal" : s.score > 0 ? "nova" : "plasma"} />
            {open === s.id && (
              <div className="mt-3 overflow-x-auto">
                <table className="lz-table">
                  <thead><tr><th className="w-[34%]">البند</th><th>الحالة</th><th>النقاط</th><th>الدليل</th></tr></thead>
                  <tbody>
                    {s.checks.map((c) => (
                      <tr key={c.name}>
                        <td className="text-[0.78rem] text-white">{c.name}</td>
                        <td><Badge value={c.status} /></td>
                        <td className="lz-mono">{c.points}/{c.maxPoints}</td>
                        <td className="text-[0.72rem] leading-relaxed text-[#8b93ab]">
                          {c.evidence}
                          {c.command ? <div className="lz-mono mt-1 text-[0.66rem] text-[#8b6cff]" dir="ltr">$ {c.command}</div> : null}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Panel>
        ))}
      </div>
    </div>
  );
}

/* ================================ termux ================================= */

interface Batch {
  id: string;
  n: number;
  title: string;
  objective: string;
  files: string[];
  scriptPath: string;
  howToRun: string;
  verification: string;
  expected: string;
  upload: { target: string; command: string }[];
  dependsOn: string[];
  script?: string | null;
}

export function TermuxView() {
  const res = usePoll<{ count: number; delivery: Record<string, string>; batches: Batch[] }>("/api/v1/termux?scripts=1");
  const [openId, setOpenId] = useState<string>("batch-01-audit");
  const [all, setAll] = useState<string | null>(null);

  const loadAll = async () => {
    if (all) { setAll(null); return; }
    const r = await fetch("/api/v1/termux?format=runbook");
    setAll(await r.text());
  };

  const batch = (res.data?.batches ?? []).find((b) => b.id === openId);

  return (
    <div className="space-y-4">
      <Panel title="نظام الدفعات الموحّد" subtitle="10 دفعات مترابطة — لا تبدأ دفعة قبل سلامة السابقة" icon={<Icons.terminal className="h-4 w-4" />}
        actions={<Btn size="sm" variant="plasma" onClick={loadAll}>{all ? "إخفاء الملف الكامل" : "تنزيل Runbook كامل"}</Btn>}>
        <KV rows={Object.entries(res.data?.delivery ?? {}).map(([k, v]) => [k, v] as [string, React.ReactNode])} />
        <div className="mt-3 flex flex-wrap gap-1.5">
          {(res.data?.batches ?? []).map((b) => (
            <button key={b.id} type="button" onClick={() => setOpenId(b.id)} className={openId === b.id ? "lz-chip border-[#ff6b4a88] text-white" : "lz-chip hover:text-white"} dir="ltr">
              Batch {b.n}
            </button>
          ))}
        </div>
      </Panel>

      {all && <Panel title="Runbook كامل" subtitle="كل الدفعات بترتيب التنفيذ" icon={<Icons.clipboard className="h-4 w-4" />} dense><CodeBlock code={all} title="lazaynova-runbook.sh" maxHeight={520} /></Panel>}

      {batch && (
        <div className="grid gap-4 lg:grid-cols-3">
          <Panel title={`Batch ${batch.n} — ${batch.title}`} icon={<Icons.play className="h-4 w-4" />} className="lg:col-span-1">
            <p className="text-[0.78rem] leading-relaxed text-[#c3cadf]">{batch.objective}</p>
            <div className="mt-3 space-y-2">
              <div>
                <div className="text-[0.66rem] uppercase tracking-[0.1em] text-[#5d6580]">الملفات</div>
                <ul className="mt-1 space-y-0.5">{batch.files.map((f) => <li key={f} className="lz-mono text-[0.7rem] text-[#8b93ab]" dir="ltr">• {f}</li>)}</ul>
              </div>
              <KV rows={[
                ["التشغيل", <span className="lz-mono text-[#7dffcf]" dir="ltr">{batch.howToRun}</span>],
                ["يعتمد على", batch.dependsOn.length ? batch.dependsOn.join(", ") : "—"],
                ["مسار السكربت", <span dir="ltr">{batch.scriptPath}</span>],
              ]} />
              <div>
                <div className="text-[0.66rem] uppercase tracking-[0.1em] text-[#5d6580]">التحقق</div>
                <p className="mt-1 text-[0.74rem] leading-relaxed text-[#a8b0c6]">{batch.verification}</p>
              </div>
              <div>
                <div className="text-[0.66rem] uppercase tracking-[0.1em] text-[#5d6580]">النتيجة المتوقعة</div>
                <p className="mt-1 text-[0.74rem] leading-relaxed text-[#a8b0c6]">{batch.expected}</p>
              </div>
              <div>
                <div className="text-[0.66rem] uppercase tracking-[0.1em] text-[#5d6580]">أوامر الرفع</div>
                <div className="mt-1 space-y-1.5">
                  {batch.upload.map((u) => (
                    <div key={u.target} className="lz-panel-flat px-2.5 py-2">
                      <div className="text-[0.66rem] text-[#ff8f74]">{u.target}</div>
                      <div className="lz-mono mt-0.5 break-all text-[0.68rem] text-[#c3cadf]" dir="ltr">{u.command}</div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </Panel>

          <Panel title="كود Termux" subtitle="انسخ والصق — يعمل على Termux كما هو" icon={<Icons.terminal className="h-4 w-4" />} className="lg:col-span-2" dense>
            {batch.script ? <CodeBlock code={batch.script} title={batch.scriptPath} maxHeight={620} /> : <Notice tone="warn">السكربت غير موجود على القرص في هذا النشر.</Notice>}
          </Panel>
        </div>
      )}

      <Panel title="قواعد التسليم" icon={<Icons.shield className="h-4 w-4" />}>
        <div className="grid gap-2 md:grid-cols-2 xl:grid-cols-3">
          {[
            "لا git reset --hard ولا git clean -fd ولا حذف عشوائي للمصادر",
            "النسخ الاحتياطية تُنقَل ولا تُحذف (.trash/، android-backups/)",
            "main محميّ: العمل يبقى على fix/l3-dataset-preflight",
            "لا يُطلب أي توكن أو كلمة مرور أو محتوى .env",
            "huggingface-cli login وvercel login تفاعليان ولا يُطبعان",
            "لا push ولا نشر Production دون علم صريح (--push / --prod)",
            "الأوزان إلى Hugging Face فقط، ولا تُرفع إلى GitHub",
            "كل مرحلة تطبع PASS/WARN/FAIL وتتوقف عند الخطأ الحقيقي",
            "لا تُطلب أوزان ضخمة إلى الهاتف",
          ].map((t) => (
            <div key={t} className="lz-panel-flat flex items-start gap-2 p-3 text-[0.74rem] leading-relaxed text-[#c3cadf]">
              <Icons.check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#2fe0ac]" />{t}
            </div>
          ))}
        </div>
      </Panel>
    </div>
  );
}

/* ================================= usage ================================= */

export function UsageView() {
  const logs = usePoll<LogsPayload>("/api/v1/logs");
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat label="total dispatches" value={logs.data?.dispatch.total ?? 0} tone="nova" />
        <Stat label="native share" value={`${((logs.data?.dispatch.nativeShare ?? 0) * 100).toFixed(1)}%`} tone="signal" />
        <Stat label="statuses" value={logs.data?.dispatch.byStatus.length ?? 0} tone="plasma" />
        <Stat label="audit events" value={logs.data?.securityEvents.length ?? 0} tone="warn" />
      </div>
      <Panel title="سجل التوجيه" subtitle="كل طلب مع محركه ومصدره وحالته" icon={<Icons.gauge className="h-4 w-4" />} dense>
        {(logs.data?.dispatch.recent ?? []).length === 0 ? <Empty text="لا سجلات." /> : (
          <div className="overflow-x-auto">
            <table className="lz-table" dir="ltr">
              <thead><tr><th>request</th><th>engine</th><th>source</th><th>status</th><th>ms</th><th>fallback</th><th>prompt</th><th>when</th></tr></thead>
              <tbody>
                {(logs.data?.dispatch.recent ?? []).map((r) => (
                  <tr key={r.requestId}>
                    <td className="lz-mono text-[#5d6580]">{shortHash(r.requestId, 12)}</td>
                    <td className="lz-mono text-white">{r.engine}</td>
                    <td><Badge value={r.source} /></td>
                    <td><Badge value={r.status} /></td>
                    <td className="lz-mono">{r.latencyMs}</td>
                    <td className="lz-mono text-[#5d6580]">{r.fallbackReason ?? "—"}</td>
                    <td className="max-w-[220px] truncate" dir="rtl">{r.promptPreview ?? "—"}</td>
                    <td className="text-[#5d6580]">{timeAgo(r.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>
      <Panel title="استجابة /api/v1/logs الخام" icon={<Icons.clipboard className="h-4 w-4" />} dense>
        <Json value={logs.data ?? {}} maxHeight={300} title="logs payload" />
      </Panel>
    </div>
  );
}
