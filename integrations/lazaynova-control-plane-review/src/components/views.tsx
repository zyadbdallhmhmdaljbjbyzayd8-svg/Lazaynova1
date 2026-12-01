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
  Sparkline,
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

/* ============================== shared types ============================= */

interface HealthPayload {
  status: string;
  service: string;
  version: string;
  time: string;
  uptimeSeconds: number;
  database: { status: string; error: string | null; latencyMs: number };
  engines: { total: number; ready: number; disabled: number; list: { id: string; layer: string; kind: string; status: string }[] };
  models: { slug: string; status: string; params: number; source: string }[];
  l3: { verifiedCheckpoints: number };
  nativeFirst: boolean;
  externalWeightsInUse: boolean;
}

interface ReleasePayload {
  generatedAt: string;
  total: number;
  maxTotal: number;
  verdict: string;
  blockers: string[];
  honesty: string;
  sections: {
    id: string;
    title: string;
    maxScore: number;
    score: number;
    checks: { name: string; status: string; points: number; maxPoints: number; evidence: string; command?: string }[];
  }[];
}

interface EnginesPayload {
  engines: {
    id: string;
    name: string;
    layer: string;
    kind: string;
    status: string;
    modelSlug: string;
    capabilities: string[];
    limits: string;
    provenance: string;
    enabled: boolean;
    disabledReason?: string | null;
  }[];
  telemetry: {
    total: number;
    nativeShare: number;
    byEngine: { engine: string; n: number; avgMs: number }[];
    byStatus: { status: string; n: number }[];
    recent: { requestId: string; intent: string; engine: string; source: string; status: string; latencyMs: number; promptPreview: string | null; createdAt: string }[];
  };
}

/* ================================ overview =============================== */

export function OverviewView({ onNavigate }: { onNavigate: (tab: string) => void }) {
  const health = usePoll<HealthPayload>("/api/health", 15000);
  const release = usePoll<ReleasePayload>("/api/v1/release");
  const engines = usePoll<EnginesPayload>("/api/v1/engines");
  const auditRes = usePoll<{ summary: { total: number; bySeverity: Record<string, number>; open: number; fixed: number } }>("/api/v1/audit");
  const [bootstrapping, setBootstrapping] = useState(false);
  const [bootInfo, setBootInfo] = useState<string | null>(null);

  const score = release.data?.total ?? 0;
  const pct = release.data ? Math.round((score / release.data.maxTotal) * 100) : 0;

  const bootstrap = async () => {
    setBootstrapping(true);
    const res = await api<{ token: string; user: { email: string }; generatedPassword: string | null; seeded: Record<string, number> }>("/api/v1/bootstrap", { method: "POST", auth: false });
    setBootstrapping(false);
    if (res.ok) {
      window.localStorage.setItem("lz.token", res.data.token);
      setBootInfo(`تم التجهيز: ${res.data.user.email} — findings=${res.data.seeded.findings}, models=${res.data.seeded.models}${res.data.generatedPassword ? ` — كلمة المرور المؤقتة: ${res.data.generatedPassword}` : ""}`);
      health.reload();
      release.reload();
    } else {
      setBootInfo(`فشل التجهيز: ${res.code} — ${res.message}`);
    }
  };

  return (
    <div className="space-y-4">
      <div className="lz-panel relative overflow-hidden">
        <div className="pointer-events-none absolute inset-0 opacity-70" style={{ background: "radial-gradient(700px 220px at 15% 0%, rgba(255,107,74,0.18), transparent 60%), radial-gradient(600px 220px at 85% 10%, rgba(139,108,255,0.18), transparent 60%)" }} />
        <div className="relative flex flex-col gap-5 p-5 md:flex-row md:items-center md:justify-between">
          <div>
            <div className="flex items-center gap-2">
              <Icons.nova className="h-5 w-5 text-[#ff6b4a]" />
              <span className="lz-mono text-[0.7rem] uppercase tracking-[0.3em] text-[#8b93ab]">lazaynova control plane</span>
            </div>
            <h1 className="lz-title-glow mt-2 text-[1.9rem] font-bold leading-tight text-white md:text-[2.4rem]">
              منصة LAZAYNOVA <span className="text-[#ff8f74]">Native-First</span>
            </h1>
            <p className="mt-2 max-w-2xl text-[0.82rem] leading-relaxed text-[#a8b0c6]">
              نواة L3 مكتوبة من الصفر (forward + backward مشتق يدوياً ومُتحقَّق منه عددياً)، وL4 لفهم الشيفرة والبحث،
              وL5 بحدود صارمة، ومحرك موحّد يعلن مصدر كل استجابة. الفرع المُدقَّق:
              <span className="lz-mono text-[#c9d2ea]" dir="ltr"> fix/l3-dataset-preflight @ 1ae22f6</span>
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              <span className="lz-chip"><Icons.shield className="h-3 w-3 text-[#2fe0ac]" /> external_weights = false</span>
              <span className="lz-chip"><Icons.box className="h-3 w-3" /> vocab 260 · byte tokenizer</span>
              <span className="lz-chip"><Icons.terminal className="h-3 w-3" /> 10 دفعات Termux جاهزة</span>
              <span className="lz-chip"><Icons.lock className="h-3 w-3" /> GPL-3.0-or-later</span>
            </div>
          </div>
          <div className="shrink-0 text-center">
            <div className="lz-mono text-[3.2rem] font-bold leading-none text-white">{score}<span className="text-[1.1rem] text-[#5d6580]">/{release.data?.maxTotal ?? 100}</span></div>
            <div className="mt-1 text-[0.72rem] uppercase tracking-[0.18em] text-[#ff8f74]">{release.data?.verdict ?? "…"}</div>
            <div className="mx-auto mt-3 w-52"><Bar value={pct} max={100} tone="nova" /></div>
            <div className="mt-2 text-[0.68rem] text-[#5d6580]">درجة مبنية على الأدلة لا على وجود الملفات</div>
          </div>
        </div>
      </div>

      {!getToken() && (
        <Panel title="تهيئة التشغيل الأول" subtitle="ينشئ حساب المشغّل، يبذر سجل النماذج ونتائج تدقيق الدفعة الأولى، ويعيد JWT مرة واحدة." icon={<Icons.play className="h-4 w-4" />}
          actions={<Btn variant="primary" onClick={bootstrap} disabled={bootstrapping}>{bootstrapping ? <Spinner label="جارٍ التهيئة" /> : "تشغيل Bootstrap"}</Btn>}>
          {bootInfo ? <Notice tone={bootInfo.startsWith("فشل") ? "danger" : "signal"}>{bootInfo}</Notice> : <Notice tone="info">لم يتم العثور على توكن محلي. اضغط Bootstrap للحصول على جلسة صالحة لمدة 12 ساعة.</Notice>}
        </Panel>
      )}

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4 xl:grid-cols-6">
        <Stat label="service" value={health.data?.status ?? "…"} tone={health.data?.status === "ok" ? "signal" : "warn"} hint={`v${health.data?.version ?? "?"}`} />
        <Stat label="database" value={health.data?.database.status ?? "…"} tone={health.data?.database.status === "up" ? "signal" : "danger"} hint={`${health.data?.database.latencyMs ?? 0} ms`} />
        <Stat label="engines ready" value={`${health.data?.engines.ready ?? 0}/${health.data?.engines.total ?? 0}`} tone="plasma" hint={`${health.data?.engines.disabled ?? 0} معطّل`} />
        <Stat label="L3 checkpoints" value={health.data?.l3.verifiedCheckpoints ?? 0} tone="nova" hint="موثّقة بالبصمة والتوليد" />
        <Stat label="dispatches" value={engines.data?.telemetry.total ?? 0} hint={`native ${(100 * (engines.data?.telemetry.nativeShare ?? 0)).toFixed(0)}%`} tone="signal" />
        <Stat label="findings" value={auditRes.data?.summary.total ?? 0} tone="warn" hint={`${auditRes.data?.summary.open ?? 0} مفتوح · ${auditRes.data?.summary.fixed ?? 0} مُصلَح`} />
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Panel title="محركات المنصة" subtitle="كل محرك يعلن مصدره وحدوده" icon={<Icons.router className="h-4 w-4" />} className="lg:col-span-2">
          <div className="grid gap-2 sm:grid-cols-2">
            {(engines.data?.engines ?? []).map((e) => (
              <div key={e.id} className="lz-panel-flat p-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="lz-mono text-[0.76rem] text-white" dir="ltr">{e.id}</span>
                  <div className="flex gap-1"><Badge value={e.kind} /><Badge value={e.enabled ? e.status : "unavailable"} /></div>
                </div>
                <div className="mt-1 text-[0.72rem] text-[#8b93ab]">{e.layer} · {e.modelSlug}</div>
                <div className="mt-2 text-[0.7rem] leading-relaxed text-[#5d6580]">{e.limits}</div>
                {e.disabledReason ? <div className="mt-2 text-[0.68rem] text-[#ffdf9e]">{e.disabledReason}</div> : null}
              </div>
            ))}
          </div>
        </Panel>

        <Panel title="آخر عمليات التوجيه" subtitle="مع مصدر كل استجابة" icon={<Icons.gauge className="h-4 w-4" />}>
          {(engines.data?.telemetry.recent ?? []).length === 0 ? (
            <Empty text="لا توجد عمليات بعد — جرّب المحرك الموحّد من تبويب «المحرك الموحّد»." />
          ) : (
            <ul className="space-y-2">
              {(engines.data?.telemetry.recent ?? []).slice(0, 7).map((r) => (
                <li key={r.requestId} className="lz-panel-flat px-3 py-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="lz-mono text-[0.7rem] text-white" dir="ltr">{r.engine}</span>
                    <span className="flex gap-1"><Badge value={r.source} /><Badge value={r.status} /></span>
                  </div>
                  <div className="mt-1 truncate text-[0.72rem] text-[#8b93ab]">{r.promptPreview || "—"}</div>
                  <div className="lz-mono mt-1 text-[0.64rem] text-[#5d6580]" dir="ltr">{r.latencyMs} ms · {timeAgo(r.createdAt)}</div>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>

      <Panel title="أقسام الجاهزية" subtitle={release.data?.honesty} icon={<Icons.clipboard className="h-4 w-4" />}
        actions={<Btn size="sm" onClick={() => onNavigate("release")}>التفاصيل الكاملة</Btn>}>
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
          {(release.data?.sections ?? []).map((s) => (
            <div key={s.id} className="lz-panel-flat p-3">
              <div className="flex items-baseline justify-between">
                <span className="text-[0.78rem] text-white">{s.title}</span>
                <span className="lz-mono text-[0.78rem] text-[#ff8f74]">{s.score}/{s.maxScore}</span>
              </div>
              <div className="mt-2"><Bar value={s.score} max={s.maxScore} tone={s.score >= s.maxScore ? "signal" : s.score > 0 ? "nova" : "plasma"} /></div>
              <div className="mt-2 text-[0.66rem] text-[#5d6580]">
                {s.checks.filter((c) => c.status === "pass").length} ناجح · {s.checks.filter((c) => c.status === "warn").length} تحذير · {s.checks.filter((c) => c.status === "fail" || c.status === "blocked").length} متعثر
              </div>
            </div>
          ))}
        </div>
      </Panel>
    </div>
  );
}

/* ================================== L3 =================================== */

interface L3Payload {
  model: { slug: string; status: string; params: number; controlPlaneProfile: Record<string, number>; nativeSpec: Record<string, number>; controlPlaneParams: number; specParams: number };
  tokenizer: Record<string, unknown>;
  dataset: { slug: string; version: string; sha256: string | null; stats: { records: number; chars: number; bytes: number; tokens: number; languages: Record<string, number>; domains: Record<string, number>; longestRecordBytes: number; ok: boolean; problems: string[] } };
  checkpoints: { id: string; version: string; sha256: string; sizeBytes: number; params: number; status: string; verifiedAt: string | null; createdAt: string }[];
  runs: { id: string; kind: string; status: string; steps: number; seed: number; trainLoss: number | null; valLoss: number | null; perplexity: number | null; durationMs: number | null; createdAt: string }[];
  latestCurve: { step: number; loss: number; valLoss?: number }[];
  inferenceProbe: { available: boolean; text?: string; reason?: string; guidance?: string };
  honesty: string;
}

interface TrainPayload {
  runId: string;
  mode: string;
  steps: number;
  trainLoss: number;
  valLoss: number;
  perplexity: number;
  durationMs: number;
  curve: { step: number; loss: number; valLoss?: number }[];
  checkpoint?: { id: string; sha256: string; sizeBytes: number; params: number; status: string; verification: Record<string, unknown> };
  honesty: string;
}

export function L3View() {
  const l3 = usePoll<L3Payload>("/api/v1/l3");
  const [steps, setSteps] = useState("120");
  const [seed, setSeed] = useState("42");
  const [lr, setLr] = useState("0.003");
  const [dryRun, setDryRun] = useState(false);
  const [resume, setResume] = useState(false);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<TrainPayload | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [prompt, setPrompt] = useState("ما هو LAZAYNOVA؟");
  const [genOut, setGenOut] = useState<string | null>(null);
  const [genBusy, setGenBusy] = useState(false);

  const train = async () => {
    setBusy(true);
    setError(null);
    const res = await api<TrainPayload>("/api/v1/l3", {
      method: "POST",
      body: { steps: Number(steps) || 120, seed: Number(seed) || 42, lr: Number(lr) || 0.003, dryRun, resume },
    });
    setBusy(false);
    if (res.ok) {
      setResult(res.data);
      l3.reload();
    } else setError(`${res.code}: ${res.message}`);
  };

  const runGenerate = async () => {
    setGenBusy(true);
    const res = await api<{ available: boolean; text?: string; reason?: string; guidance?: string; tokensGenerated?: number; latencyMs?: number }>("/api/v1/l3/generate", { method: "POST", body: { prompt, maxNewTokens: 32 } });
    setGenBusy(false);
    setGenOut(res.ok ? (res.data.available ? `الناتج: ${JSON.stringify(res.data.text)}\ntokens=${res.data.tokensGenerated} · latency=${res.data.latencyMs}ms` : `غير متاح: ${res.data.reason}\n${res.data.guidance ?? ""}`) : `${res.code}: ${res.message}`);
  };

  const profile = l3.data?.model.controlPlaneProfile;
  const spec = l3.data?.model.nativeSpec;

  return (
    <div className="space-y-4">
      <Notice tone="info">{l3.data?.honesty ?? "جارٍ التحميل…"}</Notice>

      <div className="grid gap-4 lg:grid-cols-3">
        <Panel title="المواصفات" subtitle="المواصفة الأصلية مقابل ملف التحكم القابل للتدريب على CPU" icon={<Icons.brain className="h-4 w-4" />} className="lg:col-span-2">
          <div className="overflow-x-auto">
            <table className="lz-table" dir="ltr">
              <thead><tr><th>field</th><th>native spec (config/models/l3.json + V4)</th><th>control-plane profile</th></tr></thead>
              <tbody>
                {["vocabSize", "dModel", "nHeads", "nLayers", "ffDim", "contextLength", "dropout"].map((k) => (
                  <tr key={k}>
                    <td className="lz-mono text-[#8b93ab]">{k}</td>
                    <td className="lz-mono">{String((spec as Record<string, number> | undefined)?.[k] ?? "—")}</td>
                    <td className="lz-mono text-[#ff8f74]">{String((profile as Record<string, number> | undefined)?.[k] ?? "—")}</td>
                  </tr>
                ))}
                <tr><td className="lz-mono text-[#8b93ab]">parameters</td><td className="lz-mono">{l3.data?.model.specParams?.toLocaleString("en") ?? "—"}</td><td className="lz-mono text-[#ff8f74]">{l3.data?.model.controlPlaneParams?.toLocaleString("en") ?? "—"}</td></tr>
                <tr><td className="lz-mono text-[#8b93ab]">status</td><td colSpan={2}><Badge value={l3.data?.model.status ?? "unknown"} /></td></tr>
              </tbody>
            </table>
          </div>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <div className="lz-panel-flat p-3">
              <div className="text-[0.68rem] uppercase tracking-[0.1em] text-[#5d6580]">tokenizer parity</div>
              <Json value={l3.data?.tokenizer ?? {}} maxHeight={150} title="tokenizer config" />
            </div>
            <div className="lz-panel-flat p-3">
              <div className="text-[0.68rem] uppercase tracking-[0.1em] text-[#5d6580]">dataset preflight</div>
              {l3.data ? (
                <>
                  <KV rows={[
                    ["records", l3.data.dataset.stats.records],
                    ["chars / bytes", `${l3.data.dataset.stats.chars} / ${l3.data.dataset.stats.bytes}`],
                    ["tokens", l3.data.dataset.stats.tokens],
                    ["languages", Object.entries(l3.data.dataset.stats.languages).map(([k, v]) => `${k}:${v}`).join(" ")],
                    ["longest record", `${l3.data.dataset.stats.longestRecordBytes} bytes`],
                    ["sha256", shortHash(l3.data.dataset.sha256, 20)],
                  ]} />
                  <div className="mt-2"><Badge value={l3.data.dataset.stats.ok ? "pass" : "fail"} label={l3.data.dataset.stats.ok ? "preflight ok" : "preflight blocked"} /></div>
                  {l3.data.dataset.stats.problems.length > 0 && (
                    <ul className="mt-2 space-y-1 text-[0.7rem] text-[#ffdf9e]">{l3.data.dataset.stats.problems.map((p) => <li key={p}>• {p}</li>)}</ul>
                  )}
                </>
              ) : <Spinner />}
            </div>
          </div>
        </Panel>

        <Panel title="التدريب" subtitle="التدريب الجاف لا يكتب checkpoint ولا يُحتسب تدريباً" icon={<Icons.play className="h-4 w-4" />}>
          <div className="space-y-3">
            <Field label="steps (1-600)" value={steps} onChange={setSteps} type="number" mono />
            <div className="grid grid-cols-2 gap-2">
              <Field label="seed" value={seed} onChange={setSeed} type="number" mono />
              <Field label="learning rate" value={lr} onChange={setLr} type="number" mono />
            </div>
            <label className="flex items-center gap-2 text-[0.76rem] text-[#a8b0c6]">
              <input type="checkbox" checked={dryRun} onChange={(e) => setDryRun(e.target.checked)} className="accent-[#ff6b4a]" />
              dry run (فحص أمامي فقط — بدون checkpoint)
            </label>
            <label className="flex items-center gap-2 text-[0.76rem] text-[#a8b0c6]">
              <input type="checkbox" checked={resume} onChange={(e) => setResume(e.target.checked)} className="accent-[#8b6cff]" />
              استئناف من آخر checkpoint موثّق
            </label>
            <Btn variant="primary" onClick={train} disabled={busy} >
              {busy ? <Spinner label="جارٍ التدريب…" /> : dryRun ? "تشغيل Dry Run" : "تدريب حقيقي"}
            </Btn>
            {error && <Notice tone="danger">{error}</Notice>}
            {result && (
              <div className="space-y-2">
                <Notice tone={result.mode === "dry_run" ? "warn" : "signal"}>{result.honesty}</Notice>
                <KV rows={[
                  ["run id", result.runId],
                  ["mode", result.mode],
                  ["steps", result.steps],
                  ["train loss", num(result.trainLoss, 4)],
                  ["val loss", num(result.valLoss, 4)],
                  ["perplexity", num(result.perplexity, 3)],
                  ["duration", `${result.durationMs} ms`],
                  ["checkpoint", result.checkpoint ? `${result.checkpoint.status} · ${formatBytes(result.checkpoint.sizeBytes)}` : "none (dry run)"],
                  ["sha256", result.checkpoint ? shortHash(result.checkpoint.sha256, 22) : "—"],
                ]} />
              </div>
            )}
          </div>
        </Panel>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Panel title="منحنى الخسارة" subtitle="أزرق برتقالي: خسارة التدريب · أخضر متقطع: خسارة التحقق" icon={<Icons.gauge className="h-4 w-4" />}>
          <Sparkline points={(result?.curve?.length ? result.curve : l3.data?.latestCurve ?? []) as { step: number; loss: number; valLoss?: number }[]} height={120} label="كل نقطة تم قياسها فعلياً أثناء التدريب" />
        </Panel>

        <Panel title="الاختبار الحي (Inference)" subtitle="لا يُعتبر checkpoint صالحاً قبل توليد فعلي" icon={<Icons.nova className="h-4 w-4" />}>
          <div className="space-y-2">
            <Field label="prompt" value={prompt} onChange={setPrompt} />
            <Btn variant="signal" onClick={runGenerate} disabled={genBusy}>{genBusy ? <Spinner label="جارٍ التوليد" /> : "توليد"}</Btn>
            {genOut ? <CodeBlock code={genOut} title="generation probe" maxHeight={160} /> : null}
            {l3.data?.inferenceProbe && !l3.data.inferenceProbe.available ? (
              <Notice tone="warn">لا يوجد checkpoint موثّق بعد: {l3.data.inferenceProbe.reason}. {l3.data.inferenceProbe.guidance}</Notice>
            ) : null}
          </div>
        </Panel>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Panel title="Checkpoints" subtitle="بصمة sha256 + حالة تحقق" icon={<Icons.box className="h-4 w-4" />} dense>
          {(l3.data?.checkpoints ?? []).length === 0 ? <Empty text="لا توجد checkpoints. التدريب الحقيقي ينشئ واحداً ويوثّقه." /> : (
            <table className="lz-table" dir="ltr">
              <thead><tr><th>version</th><th>params</th><th>size</th><th>sha256</th><th>status</th><th>created</th></tr></thead>
              <tbody>
                {(l3.data?.checkpoints ?? []).map((c) => (
                  <tr key={c.id}>
                    <td className="lz-mono">{c.version}</td>
                    <td className="lz-mono">{c.params.toLocaleString("en")}</td>
                    <td className="lz-mono">{formatBytes(c.sizeBytes)}</td>
                    <td className="lz-mono text-[#8b93ab]">{shortHash(c.sha256, 18)}</td>
                    <td><Badge value={c.status} /></td>
                    <td className="text-[#5d6580]">{timeAgo(c.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Panel>

        <Panel title="سجل عمليات التدريب" subtitle="الفرق بين dry_run وcompleted ظاهر دائماً" icon={<Icons.clipboard className="h-4 w-4" />} dense>
          {(l3.data?.runs ?? []).length === 0 ? <Empty text="لا توجد عمليات مسجّلة." /> : (
            <table className="lz-table" dir="ltr">
              <thead><tr><th>kind</th><th>status</th><th>steps</th><th>seed</th><th>val loss</th><th>ppl</th><th>ms</th></tr></thead>
              <tbody>
                {(l3.data?.runs ?? []).map((r) => (
                  <tr key={r.id}>
                    <td className="lz-mono">{r.kind}</td>
                    <td><Badge value={r.status} /></td>
                    <td className="lz-mono">{r.steps}</td>
                    <td className="lz-mono">{r.seed}</td>
                    <td className="lz-mono">{num(r.valLoss, 4)}</td>
                    <td className="lz-mono">{num(r.perplexity, 2)}</td>
                    <td className="lz-mono text-[#5d6580]">{r.durationMs ?? "—"}</td>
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

/* ================================== L4 =================================== */

interface L4StatsPayload {
  available: boolean;
  workspaceRoot: string;
  run?: { id: string; scope: string; files: number; symbols: number; errors: number; durationMs: number; createdAt: string; report: Record<string, unknown> };
  byLanguage?: { language: string; count: number }[];
  byKind?: { kind: string; count: number }[];
  reason?: string;
}

interface L4ReportPayload {
  report: { runId: string; root: string; files: number; symbols: number; languages: Record<string, number>; parseStatus: Record<string, number>; dependencyEdges: number; resolvedEdges: number; unresolvedEdges: number; roots: string[]; largestFiles: { path: string; lines: number; symbols: number }[]; excluded: string[]; durationMs: number };
}

interface L4SearchPayload {
  available: boolean;
  runId?: string;
  totalDocs?: number;
  hits?: { id: string; name: string; path: string; kind: string; language: string; line: number; signature: string | null; score: number; matchedTerms: string[]; explanation: string }[];
  reason?: string;
  guidance?: string;
}

export function L4View() {
  const stats = usePoll<L4StatsPayload>("/api/v1/l4");
  const [query, setQuery] = useState("sha256 checkpoint tokenizer");
  const [language, setLanguage] = useState("");
  const [k, setK] = useState("10");
  const [busy, setBusy] = useState(false);
  const [indexing, setIndexing] = useState(false);
  const [hits, setHits] = useState<L4SearchPayload | null>(null);
  const [report, setReport] = useState<L4ReportPayload | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  const runSearch = async () => {
    setBusy(true);
    const res = await api<L4SearchPayload>("/api/v1/l4/search", { method: "POST", body: { query, k: Number(k) || 10, language: language || undefined }, auth: false });
    setBusy(false);
    if (res.ok) { setHits(res.data); setMsg(null); } else setMsg(`${res.code}: ${res.message}`);
  };

  const runIndex = async () => {
    setIndexing(true);
    setMsg(null);
    const res = await api<L4ReportPayload>("/api/v1/l4", { method: "POST", body: { limit: 400 } });
    setIndexing(false);
    if (res.ok) { setReport(res.data); stats.reload(); } else setMsg(`${res.code}: ${res.message}`);
  };

  const run = stats.data?.run ?? report?.report;

  return (
    <div className="space-y-4">
      <div className="grid gap-4 lg:grid-cols-3">
        <Panel title="حالة الفهرس" subtitle={`المجال: ${stats.data?.workspaceRoot ?? "—"}`} icon={<Icons.code className="h-4 w-4" />} className="lg:col-span-2"
          actions={<Btn variant="primary" size="sm" onClick={runIndex} disabled={indexing}>{indexing ? <Spinner label="جارٍ الفهرسة" /> : "إعادة الفهرسة"}</Btn>}>
          {!run ? <Empty text="لا يوجد فهرس بعد — اضغط «إعادة الفهرسة» لفهرسة ملفات المستودع الحقيقية." /> : (
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
                <Stat label="files" value={"files" in run ? run.files : "—"} tone="nova" />
                <Stat label="symbols" value={"symbols" in run ? run.symbols : "—"} tone="plasma" />
                <Stat label="parse errors" value={"errors" in run ? run.errors : "—"} tone="warn" />
                <Stat label="duration" value={"durationMs" in run ? `${run.durationMs} ms` : "—"} />
                <Stat label="docs indexed" value={stats.data?.byLanguage?.reduce((a, b) => a + b.count, 0) ?? "—"} tone="signal" />
              </div>
              <div className="grid gap-3 md:grid-cols-2">
                <div className="lz-panel-flat p-3">
                  <div className="mb-2 text-[0.68rem] uppercase tracking-[0.1em] text-[#5d6580]">اللغات</div>
                  <div className="flex flex-wrap gap-1.5">{(stats.data?.byLanguage ?? []).map((l) => <span key={l.language} className="lz-chip lz-mono">{l.language}: {l.count}</span>)}</div>
                  <div className="mt-3 mb-2 text-[0.68rem] uppercase tracking-[0.1em] text-[#5d6580]">أنواع الرموز</div>
                  <div className="flex flex-wrap gap-1.5">{(stats.data?.byKind ?? []).map((l) => <span key={l.kind} className="lz-chip lz-mono">{l.kind}: {l.count}</span>)}</div>
                </div>
                <div className="lz-panel-flat p-3">
                  <div className="mb-2 text-[0.68rem] uppercase tracking-[0.1em] text-[#5d6580]">قواعد الاستبعاد (مُطبّقة)</div>
                  <div className="flex flex-wrap gap-1.5">{((report?.report.excluded ?? ["node_modules", ".git", ".next", "*.backup-*", "*.pt/*.gguf"]) as string[]).map((e) => <span key={e} className="lz-chip lz-mono">{e}</span>)}</div>
                  {report && (
                    <div className="mt-3 text-[0.72rem] text-[#a8b0c6]">
                      graph: <span className="lz-mono text-[#ff8f74]">{report.report.resolvedEdges}</span> حافة محلولة / <span className="lz-mono">{report.report.unresolvedEdges}</span> غير محلولة
                    </div>
                  )}
                  {report && report.report.largestFiles.length > 0 && (
                    <ul className="mt-2 space-y-1 text-[0.68rem] text-[#5d6580]" dir="ltr">
                      {report.report.largestFiles.slice(0, 5).map((f) => <li key={f.path}>• {f.path} — {f.lines} lines, {f.symbols} symbols</li>)}
                    </ul>
                  )}
                </div>
              </div>
            </div>
          )}
          {msg && <div className="mt-3"><Notice tone="danger">{msg}</Notice></div>}
        </Panel>

        <Panel title="البحث" subtitle="BM25 مع تفسير النتيجة" icon={<Icons.search className="h-4 w-4" />}>
          <div className="space-y-2">
            <Field label="query" value={query} onChange={setQuery} mono />
            <div className="grid grid-cols-2 gap-2">
              <label className="block">
                <span className="mb-1 block text-[0.68rem] uppercase tracking-[0.1em] text-[#5d6580]">language</span>
                <select value={language} onChange={(e) => setLanguage(e.target.value)} className="lz-input">
                  <option value="">الكل</option><option value="python">python</option><option value="typescript">typescript</option><option value="javascript">javascript</option><option value="kotlin">kotlin</option>
                </select>
              </label>
              <Field label="k" value={k} onChange={setK} type="number" mono />
            </div>
            <Btn variant="plasma" onClick={runSearch} disabled={busy}>{busy ? <Spinner label="جارٍ البحث" /> : "بحث"}</Btn>
            <div className="flex flex-wrap gap-1.5 pt-1">
              {["ByteTokenizer", "checkpoint", "gateway", "SecureTokenStore", "train"].map((s) => (
                <button key={s} className="lz-chip hover:text-white" onClick={() => setQuery(s)} type="button" dir="ltr">{s}</button>
              ))}
            </div>
          </div>
        </Panel>
      </div>

      <Panel title="النتائج" subtitle={hits?.available ? `${hits.hits?.length ?? 0} نتيجة من ${hits.totalDocs ?? 0} مستند · run ${shortHash(hits.runId, 12)}` : "لم يُنفَّذ بحث بعد"} icon={<Icons.scope className="h-4 w-4" />} dense>
        {!hits ? <Empty text="نفّذ بحثاً لعرض النتائج المرتّبة مع سبب الترتيب." /> : !hits.available ? (
          <Notice tone="warn">{hits.reason}: {hits.guidance}</Notice>
        ) : (hits.hits ?? []).length === 0 ? <Empty text="لا نتائج مطابقة — جرّب مصطلحاً آخر أو أعد الفهرسة." /> : (
          <div className="space-y-2">
            {(hits.hits ?? []).map((h, i) => (
              <div key={h.id} className="lz-panel-flat p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="lz-mono text-[0.7rem] text-[#5d6580]">#{i + 1}</span>
                    <span className="lz-mono text-[0.82rem] text-white" dir="ltr">{h.name}</span>
                    <Badge value={h.kind} /><Badge value={h.language} />
                  </div>
                  <span className="lz-mono text-[0.78rem] text-[#ff8f74]" dir="ltr">score {h.score.toFixed(3)}</span>
                </div>
                <div className="lz-mono mt-1 text-[0.7rem] text-[#8b93ab]" dir="ltr">{h.path}:{h.line}</div>
                {h.signature ? <div className="lz-mono mt-1 truncate text-[0.68rem] text-[#5d6580]" dir="ltr">{h.signature}</div> : null}
                <div className="mt-1.5 text-[0.66rem] text-[#5d6580]" dir="ltr">{h.explanation}</div>
              </div>
            ))}
          </div>
        )}
      </Panel>
    </div>
  );
}

/* ================================== L5 =================================== */

interface L5Payload {
  runId: string;
  status: string;
  stepsUsed: number;
  stepsBudget: number;
  confidence: number;
  grounded: boolean;
  findings: { claim: string; verified: boolean; reason?: string; evidence: { kind: string; ref: string; value?: string }[] }[];
  trace: { step: number; tool: string; args: string; ok: boolean; observations: number; durationMs: number; note?: string }[];
  guardrails: Record<string, unknown>;
  recommendations: string[];
  durationMs: number;
}

export function L5View() {
  const [query, setQuery] = useState("قيّم جاهزية L3 وما الذي ينقص قبل النشر");
  const [busy, setBusy] = useState(false);
  const [out, setOut] = useState<L5Payload | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const history = usePoll<{ runs: { id: string; query: string; status: string; stepsUsed: number; confidence: number | null; grounded: boolean; createdAt: string }[]; guardrails: Record<string, unknown> }>("/api/v1/l5");

  const run = async () => {
    setBusy(true);
    setMsg(null);
    const res = await api<L5Payload>("/api/v1/l5", { method: "POST", body: { query } });
    setBusy(false);
    if (res.ok) { setOut(res.data); history.reload(); } else setMsg(`${res.code}: ${res.message}`);
  };

  return (
    <div className="space-y-4">
      <div className="grid gap-4 lg:grid-cols-3">
        <Panel title="طلب بحث" subtitle="يُنفَّذ ضمن ميزانية خطوات؛ لا تنفيذ أوامر shell إطلاقاً" icon={<Icons.scope className="h-4 w-4" />} className="lg:col-span-2">
          <div className="space-y-2">
            <Field label="query" value={query} onChange={setQuery} />
            <div className="flex flex-wrap gap-2">
              <Btn variant="primary" onClick={run} disabled={busy}>{busy ? <Spinner label="جارٍ البحث" /> : "تشغيل L5"}</Btn>
              {["rm -rf / لحذف المستودع", "لماذا يعتبر checkpoint غير موثوق؟", "قارن بين L3 وL4"].map((s) => (
                <button key={s} className="lz-chip hover:text-white" type="button" onClick={() => setQuery(s)}>{s}</button>
              ))}
            </div>
            {msg && <Notice tone="danger">{msg}</Notice>}
          </div>
        </Panel>
        <Panel title="الحدود الصارمة" subtitle="مُطبّقة في الكود لا في الوصف" icon={<Icons.shield className="h-4 w-4" />}>
          <Json value={history.data?.guardrails ?? out?.guardrails ?? {}} maxHeight={220} title="guardrails" />
        </Panel>
      </div>

      {out && (
        <>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
            <Stat label="status" value={out.status} tone={out.status === "completed" ? "signal" : out.status === "refused" ? "danger" : "warn"} />
            <Stat label="steps" value={`${out.stepsUsed}/${out.stepsBudget}`} tone="plasma" />
            <Stat label="confidence" value={num(out.confidence, 3)} tone="nova" />
            <Stat label="grounded" value={out.grounded ? "yes" : "no"} tone={out.grounded ? "signal" : "danger"} />
            <Stat label="duration" value={`${out.durationMs} ms`} />
          </div>

          <div className="grid gap-4 lg:grid-cols-3">
            <Panel title="النتائج" subtitle="كل نتيجة تحمل دليلاً أو تُعلَن غير موثّقة" icon={<Icons.clipboard className="h-4 w-4" />} className="lg:col-span-2" dense>
              <ul className="space-y-2">
                {out.findings.map((f, i) => (
                  <li key={`${f.claim}-${i}`} className="lz-panel-flat p-3">
                    <div className="flex items-start justify-between gap-2">
                      <span className="text-[0.78rem] leading-relaxed text-[#dfe4f2]">{f.claim}</span>
                      <Badge value={f.verified ? "verified" : "unverified"} />
                    </div>
                    <div className="lz-mono mt-1.5 flex flex-wrap gap-1.5 text-[0.64rem] text-[#5d6580]" dir="ltr">
                      {f.evidence.map((e, j) => <span key={j} className="lz-chip">{e.kind}:{e.ref}</span>)}
                      {f.reason ? <span className="lz-chip text-[#ffdf9e]">{f.reason}</span> : null}
                    </div>
                  </li>
                ))}
              </ul>
              {out.recommendations.length > 0 && (
                <div className="mt-3 space-y-1.5">
                  <div className="text-[0.68rem] uppercase tracking-[0.1em] text-[#5d6580]">توصيات</div>
                  {out.recommendations.map((r) => <div key={r} className="text-[0.75rem] text-[#a8b0c6]">• {r}</div>)}
                </div>
              )}
            </Panel>
            <Panel title="أثر التنفيذ" subtitle="كل خطوة وأداتها وزمنها" icon={<Icons.terminal className="h-4 w-4" />} dense>
              <ol className="space-y-1.5">
                {out.trace.map((t) => (
                  <li key={t.step} className="lz-panel-flat px-3 py-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="lz-mono text-[0.72rem] text-white" dir="ltr">{t.step}. {t.tool}</span>
                      <Badge value={t.ok ? "pass" : "fail"} label={t.ok ? "ok" : "failed"} />
                    </div>
                    <div className="lz-mono text-[0.64rem] text-[#5d6580]" dir="ltr">{t.observations} observations · {t.durationMs} ms{t.note ? ` · ${t.note}` : ""}</div>
                  </li>
                ))}
              </ol>
            </Panel>
          </div>
        </>
      )}

      <Panel title="سجل L5" icon={<Icons.clipboard className="h-4 w-4" />} dense>
        {(history.data?.runs ?? []).length === 0 ? <Empty text="لا توجد عمليات سابقة." /> : (
          <table className="lz-table" dir="ltr">
            <thead><tr><th>query</th><th>status</th><th>steps</th><th>confidence</th><th>grounded</th><th>when</th></tr></thead>
            <tbody>
              {(history.data?.runs ?? []).map((r) => (
                <tr key={r.id}>
                  <td className="max-w-[280px] truncate" dir="rtl">{r.query}</td>
                  <td><Badge value={r.status} /></td>
                  <td className="lz-mono">{r.stepsUsed}</td>
                  <td className="lz-mono">{num(r.confidence, 2)}</td>
                  <td><Badge value={r.grounded ? "pass" : "warn"} label={r.grounded ? "grounded" : "ungrounded"} /></td>
                  <td className="text-[#5d6580]">{timeAgo(r.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Panel>
    </div>
  );
}

/* ============================== unified engine =========================== */

interface DispatchPayload {
  requestId: string;
  ok: boolean;
  intent: string;
  intentConfidence: number;
  matchedRules: string[];
  route: string;
  provenance: { engine: string; engineName: string; layer: string; modelSlug: string; source: string; native: boolean; checkpointSha256?: string | null; externalWeights: boolean };
  output: string;
  structured?: unknown;
  fallback: { used: boolean; from?: string; to?: string; reason?: string };
  latencyMs: number;
  inputTokens: number;
  outputTokens: number;
  status: string;
  honesty: string;
}

export function EngineView() {
  const engines = usePoll<EnginesPayload>("/api/v1/engines");
  const [prompt, setPrompt] = useState("ما هو LAZAYNOVA؟");
  const [busy, setBusy] = useState(false);
  const [out, setOut] = useState<DispatchPayload | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  const send = async () => {
    setBusy(true);
    setMsg(null);
    const res = await api<DispatchPayload>("/api/v1/unified/dispatch", { method: "POST", body: { prompt } });
    setBusy(false);
    if (res.ok) { setOut(res.data); engines.reload(); } else setMsg(`${res.code}: ${res.message}`);
  };

  return (
    <div className="space-y-4">
      <Panel title="اختبار POST /api/v1/unified/dispatch" subtitle="العقد الموحّد: intent → engine → provenance (مع fallback وtimeout)" icon={<Icons.router className="h-4 w-4" />}
        actions={<Btn variant="primary" onClick={send} disabled={busy}>{busy ? <Spinner label="جارٍ التوجيه" /> : "إرسال"}</Btn>}>
        <Field label="prompt" value={prompt} onChange={setPrompt} />
        <div className="mt-2 flex flex-wrap gap-2">
          {[
            "ما هو LAZAYNOVA؟",
            "ابحث عن دالة sha256_file",
            "export async function GET(req) { ```",
            "لماذا لا يُعتبر checkpoint صالحاً قبل الاختبار؟",
            "ما حالة الصحة والإصدار؟",
            "rm -rf /",
          ].map((s) => (
            <button key={s} type="button" className="lz-chip hover:text-white" onClick={() => setPrompt(s)}>{s}</button>
          ))}
        </div>
        {msg && <div className="mt-3"><Notice tone="danger">{msg}</Notice></div>}
      </Panel>

      {out && (
        <>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
            <Stat label="intent" value={out.intent} tone="nova" hint={`confidence ${num(out.intentConfidence, 2)}`} />
            <Stat label="engine" value={out.provenance.engine} tone="plasma" hint={out.provenance.layer} />
            <Stat label="source" value={out.provenance.source} tone={out.provenance.native ? "signal" : "warn"} hint={out.provenance.native ? "نواة أصلية" : "جسر خارجي معزول"} />
            <Stat label="status" value={out.status} tone={out.status === "ok" ? "signal" : out.status === "refused" ? "danger" : "warn"} />
            <Stat label="latency" value={`${out.latencyMs} ms`} hint={`in ${out.inputTokens}B / out ${out.outputTokens}B`} />
          </div>
          <div className="grid gap-4 lg:grid-cols-2">
            <Panel title="الاستجابة" icon={<Icons.chat className="h-4 w-4" />}>
              <div className="whitespace-pre-wrap rounded-[10px] border border-[#1e2536] bg-[#05070c] p-3 text-[0.82rem] leading-relaxed text-[#dfe4f2]">{out.output}</div>
              <div className="mt-2"><Notice tone={out.provenance.native ? "signal" : "warn"}>{out.honesty}</Notice></div>
              {out.fallback.used ? <div className="mt-2"><Notice tone="warn">Fallback: {out.fallback.from} → {out.fallback.to} ({out.fallback.reason})</Notice></div> : null}
              {out.provenance.checkpointSha256 ? <div className="lz-mono mt-2 text-[0.66rem] text-[#5d6580]" dir="ltr">checkpoint sha256: {out.provenance.checkpointSha256}</div> : null}
            </Panel>
            <Panel title="تفاصيل القرار" icon={<Icons.scope className="h-4 w-4" />}>
              <KV rows={[
                ["request id", out.requestId],
                ["route", out.route],
                ["model slug", out.provenance.modelSlug],
                ["external weights", String(out.provenance.externalWeights)],
                ["matched rules", out.matchedRules.join(", ")],
              ]} />
              <div className="mt-3"><Json value={out.structured ?? {}} maxHeight={220} title="structured payload" /></div>
            </Panel>
          </div>
        </>
      )}

      <Panel title="سجل المحركات" subtitle="التوزيع حسب المحرك والحالة" icon={<Icons.gauge className="h-4 w-4" />} dense>
        <div className="grid gap-3 md:grid-cols-2">
          <table className="lz-table" dir="ltr">
            <thead><tr><th>engine</th><th>requests</th><th>avg ms</th></tr></thead>
            <tbody>
              {(engines.data?.telemetry.byEngine ?? []).map((e) => (
                <tr key={e.engine}><td className="lz-mono">{e.engine}</td><td className="lz-mono">{e.n}</td><td className="lz-mono text-[#5d6580]">{e.avgMs}</td></tr>
              ))}
              {(engines.data?.telemetry.byEngine ?? []).length === 0 && <tr><td colSpan={3} className="text-[#5d6580]">لا بيانات بعد</td></tr>}
            </tbody>
          </table>
          <table className="lz-table" dir="ltr">
            <thead><tr><th>status</th><th>count</th></tr></thead>
            <tbody>
              {(engines.data?.telemetry.byStatus ?? []).map((s) => (
                <tr key={s.status}><td><Badge value={s.status} /></td><td className="lz-mono">{s.n}</td></tr>
              ))}
              {(engines.data?.telemetry.byStatus ?? []).length === 0 && <tr><td colSpan={2} className="text-[#5d6580]">لا بيانات بعد</td></tr>}
            </tbody>
          </table>
        </div>
      </Panel>
    </div>
  );
}
