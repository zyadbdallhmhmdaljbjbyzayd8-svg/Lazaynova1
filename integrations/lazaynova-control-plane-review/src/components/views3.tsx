"use client";

import React, { useState } from "react";
import { Badge, Bar, Btn, CodeBlock, Empty, Icons, KV, Notice, Panel, Spinner, Stat, api, cn, usePoll } from "./ui";
import type {
  Confidence,
  Severity,
} from "@/lib/audit/auditReport";

interface Report {
  meta: {
    mode: string;
    auditDate: string;
    repo: string;
    workBranch: string;
    workSha: string;
    mainSha: string;
    constraints: string[];
    verdict: string;
  };
  repos: { name: string; url: string; state: string; evidence: string; confidence: Confidence; note: string }[];
  localRepos: { requested: string[]; found: string[]; evidence: string; note: string };
  branches: { name: string; sha: string; date: string; ahead: number; behind: number; files: number; note: string }[];
  testRuns: { id: string; label: string; command: string; result: string; passed: number; failed: number; verdict: "PASS" | "WARN" | "BLOCKED"; note: string }[];
  models: { id: string; path: string; bytes: number; branch: string; class: string; evidence: string; note: string }[];
  architectureParity: { field: string; checkpoint: string | number; config: string | number; match: boolean }[];
  featureMatrix: { area: string; exists: boolean; implemented: boolean; tested: boolean; prodReady: boolean; evidence: string }[];
  securityFindings: { id: string; severity: Severity; title: string; location: string; scenario: string; fix: string; test: string; state: string }[];
  securityClean: { item: string; evidence: string }[];
  technicalDebt: { id: string; item: string; count: number; detail: string }[];
  cloudReadiness: { need: string; have: string; evidence: string }[];
  freeTierLimits: { platform: string; resources: string; sleeps: string; persistent: string; inference: string; commercial: string }[];
  scalability: { assumptions: string[]; stages: { registered: number; dau: number; concurrent: number; rps: number; apiNodes: string; db: string; storage: string; monthlyEstimate: string; bottleneck: string; test: string }[] };
  roadmap: { phase: number; title: string; goal: string; files: string; tasks: string[]; deps: string; risks: string; tests: string; gate: string }[];
  verdict: {
    whatWeHave: string;
    works: string[];
    doesNotWork: string[];
    blockingLaunch: string[];
    firstFiveTasks: string[];
    productionArchitecture: string;
    defer: string[];
    needsUserDecision: string[];
  };
  summary: {
    findingsBySeverity: Record<string, number>;
    featuresTotal: number;
    featuresProdReady: number;
    featuresTested: number;
    techDebtItems: number;
    testsExecuted: number;
    testsPassed: number;
    testsBlocked: number;
  };
}

const SEV_COLOR: Record<string, string> = {
  CRITICAL: "border-[#ff547066] bg-[#ff547018] text-[#ffc0cb]",
  HIGH: "border-[#ff6b4a66] bg-[#ff6b4a14] text-[#ffb59f]",
  MEDIUM: "border-[#ffc85755] bg-[#ffc85714] text-[#ffdf9e]",
  LOW: "border-[#8b93ab44] bg-[#8b93ab12] text-[#b8c0d6]",
  INFO: "border-[#8b6cff55] bg-[#8b6cff14] text-[#cdbcff]",
};

function sev(v: string) {
  return <span className={cn("lz-chip lz-mono", SEV_COLOR[v] ?? "border-lz-line text-lz-muted")}>{v}</span>;
}

function mark(ok: boolean, label: string) {
  return (
    <span className="inline-flex items-center gap-1">
      {ok ? <Icons.check className="h-3.5 w-3.5 text-[#2fe0ac]" /> : <span className="inline-block h-1.5 w-1.5 rounded-full bg-[#3a4358]" />}
      <span className={ok ? "text-[#dfe4f2]" : "text-[#5d6580]"}>{label}</span>
    </span>
  );
}

export default function AuditReportView() {
  const [md, setMd] = useState<string | null>(null);
  const [loadingMd, setLoadingMd] = useState(false);
  const [openPhase, setOpenPhase] = useState<number | null>(0);
  const [sevFilter, setSevFilter] = useState("");
  const { data, loading, error, reload } = usePoll<Report>("/api/v1/audit-report");

  const loadMd = async () => {
    if (md) {
      setMd(null);
      return;
    }
    setLoadingMd(true);
    const res = await fetch("/api/v1/audit-report?format=md");
    setMd(await res.text());
    setLoadingMd(false);
  };

  if (loading && !data) {
    return (
      <div className="lz-panel p-8">
        <Spinner label="جارٍ تحميل التقرير الهندسي…" />
      </div>
    );
  }
  if (error && !data) {
    return (
      <Notice tone="danger">
        تعذّر تحميل التقرير: {error} — <Btn size="sm" onClick={reload}>إعادة المحاولة</Btn>
      </Notice>
    );
  }
  if (!data) return <Empty text="لا توجد بيانات." />;

  const findings = data.securityFindings.filter((f) => !sevFilter || f.severity === sevFilter);

  return (
    <div className="space-y-4">
      {/* Executive summary */}
      <div className="lz-panel relative overflow-hidden p-5">
        <div className="pointer-events-none absolute inset-0 opacity-70" style={{ background: "radial-gradient(700px 240px at 12% 0%, rgba(255,107,74,0.16), transparent 60%), radial-gradient(600px 240px at 88% 0%, rgba(139,108,255,0.18), transparent 60%)" }} />
        <div className="relative">
          <div className="flex items-center gap-2">
            <Icons.scope className="h-4 w-4 text-[#ff6b4a]" />
            <span className="lz-mono text-[0.66rem] uppercase tracking-[0.3em] text-[#8b93ab]">master audit · read-only</span>
          </div>
          <h1 className="mt-2 text-[1.5rem] font-bold leading-tight text-white md:text-[1.9rem]">
            التقرير الهندسي الشامل — <span className="text-[#ff8f74]">LAZAYNOVA AI</span>
          </h1>
          <p className="mt-2 max-w-4xl text-[0.84rem] leading-relaxed text-[#a8b0c6]">{data.meta.verdict}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <span className="lz-chip lz-mono" dir="ltr">{data.meta.mode}</span>
            <span className="lz-chip lz-mono" dir="ltr">{data.meta.auditDate}</span>
            <span className="lz-chip lz-mono" dir="ltr">{data.meta.repo}</span>
            <span className="lz-chip lz-mono" dir="ltr">{data.meta.workBranch}@{data.meta.workSha.slice(0, 7)}</span>
            <span className="lz-chip lz-mono" dir="ltr">main@{data.meta.mainSha.slice(0, 7)}</span>
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            <Btn variant="plasma" size="sm" onClick={loadMd}>{loadingMd ? <Spinner /> : md ? "إخفاء التقرير الكامل" : "عرض التقرير الكامل (Markdown)"}</Btn>
            <Btn size="sm" onClick={reload}><Icons.refresh className="h-3.5 w-3.5" /> إعادة التحميل</Btn>
          </div>
          {md && (
            <div className="mt-4">
              <CodeBlock code={md} title="docs/AUDIT_REPORT_AR.md" maxHeight={560} />
            </div>
          )}
        </div>
      </div>

      <Panel title="ضوابط التدقيق (مُلتزم بها)" icon={<Icons.shield className="h-4 w-4" />}>
        <ul className="grid gap-1.5 md:grid-cols-2">
          {data.meta.constraints.map((c) => (
            <li key={c} className="flex items-start gap-2 text-[0.75rem] leading-relaxed text-[#c3cadf]">
              <Icons.check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#2fe0ac]" />{c}
            </li>
          ))}
        </ul>
      </Panel>

      {/* Section 1: inventory */}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        <Stat label="اختبارات نُفِّذت" value={`${data.summary.testsPassed}/${data.summary.testsExecuted}`} tone="signal" hint={`${data.summary.testsBlocked} متعثرة (لا torch)`} />
        <Stat label="ميزات مختبرة" value={`${data.summary.featuresTested}/${data.summary.featuresTotal}`} tone="plasma" />
        <Stat label="جاهزة للإنتاج" value={`${data.summary.featuresProdReady}/${data.summary.featuresTotal}`} tone="nova" />
        <Stat label="ثغرات HIGH+" value={data.summary.findingsBySeverity.HIGH ?? 0} tone="danger" hint={`متوسطة ${data.summary.findingsBySeverity.MEDIUM ?? 0}`} />
        <Stat label="ديون تقنية" value={data.summary.techDebtItems} tone="warn" />
        <Stat label="فروع" value={data.branches.length} hint="6 متقادمة" />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Panel title="المستودعات الثلاثة" subtitle="فحص مستقل لكل مستودع — لا افتراض للتزامن" icon={<Icons.box className="h-4 w-4" />} dense>
          <div className="space-y-2">
            {data.repos.map((r) => (
              <div key={r.name} className="lz-panel-flat p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="lz-mono text-[0.8rem] text-white" dir="ltr">{r.name}</span>
                  <span className="flex gap-1">
                    <Badge value={r.state === "موجود · عام" ? "pass" : r.state === "غير قابل للتأكيد" ? "unverified" : "pending"} label={r.state} />
                    <span className="lz-chip">ثقة: {r.confidence}</span>
                  </span>
                </div>
                <div className="lz-mono mt-1.5 break-words text-[0.68rem] text-[#8b93ab]" dir="ltr">{r.evidence}</div>
                <div className="mt-1 text-[0.7rem] leading-relaxed text-[#5d6580]">{r.note}</div>
              </div>
            ))}
          </div>
        </Panel>

        <Panel title="المستودعات المحلية على هذا المضيف" subtitle="غير موجودة — بيئة خادم وليست هاتفك" icon={<Icons.alert className="h-4 w-4" />} dense>
          <Notice tone="warn">
            {data.localRepos.evidence}. {data.localRepos.note}
          </Notice>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {data.localRepos.requested.map((p) => (
              <span key={p} className="lz-chip lz-mono text-[#ffdf9e]" dir="ltr">{p}</span>
            ))}
          </div>
          <div className="mt-3">
            <CodeBlock
              title="Termux — اقرأ حالة مستودعاتك المحلية"
              maxHeight={200}
              code={`for d in ~/Lazaynova1-work ~/Lazaynova1 ~/Lazaynova1-render-deploy ~/Lazaynova-repo ~/zayed-code-ai; do
  if [ -d "$d/.git" ]; then
    printf "%s -> %s | branch=%s | dirty=%s\\n" "$d" \\
      "$(git -C "$d" rev-parse --short HEAD)" \\
      "$(git -C "$d" branch --show-current)" \\
      "$(git -C "$d" status --porcelain | wc -l)"
  else
    printf "%s -> ليس مستودع git\\n" "$d"
  fi
done`}
            />
          </div>
        </Panel>
      </div>

      <Panel title="الفروع — من هو الأحدث فعلاً؟" subtitle="merge-base(main, fix) = main · أي أن فرع العمل هو الوارث المباشر" icon={<Icons.router className="h-4 w-4" />} dense>
        <div className="overflow-x-auto">
          <table className="lz-table" dir="ltr">
            <thead><tr><th>branch</th><th>sha</th><th>date</th><th>ahead</th><th>behind</th><th>files</th><th>note</th></tr></thead>
            <tbody>
              {data.branches.map((b) => (
                <tr key={b.name} className={b.name === "fix/l3-dataset-preflight" ? "bg-[#ff6b4a0f]" : ""}>
                  <td className="lz-mono text-white">{b.name}</td>
                  <td className="lz-mono text-[#8b93ab]">{b.sha}</td>
                  <td className="lz-mono">{b.date}</td>
                  <td className="lz-mono">{b.ahead}</td>
                  <td className="lz-mono">{b.behind}</td>
                  <td className="lz-mono">{b.files || "—"}</td>
                  <td className="text-[0.72rem] text-[#8b93ab]" dir="rtl">{b.note}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>

      {/* Section 2: tests actually executed */}
      <Panel title="ما تم تشغيله فعلياً (الأدلة الحية)" subtitle="لا اختبار يُدّعى نجاحه دون تنفيذ ومشاهدة للنتيجة — على نسخة معزولة في /tmp" icon={<Icons.play className="h-4 w-4" />} dense>
        <div className="space-y-2">
          {data.testRuns.map((t) => (
            <div key={t.id} className="lz-panel-flat p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[0.8rem] text-white">{t.label}</span>
                <Badge value={t.verdict === "PASS" ? "pass" : t.verdict === "WARN" ? "warn" : "blocked"} label={t.verdict} />
              </div>
              <div className="lz-mono mt-1 text-[0.7rem] text-[#8b93ab]" dir="ltr">$ {t.command}</div>
              <div className="lz-mono mt-1 text-[0.72rem] text-[#ff8f74]" dir="ltr">→ {t.result}</div>
              <div className="mt-1 text-[0.7rem] leading-relaxed text-[#5d6580]">{t.note}</div>
            </div>
          ))}
        </div>
      </Panel>

      {/* Section 3: models */}
      <Panel title="تدقيق النماذج — تصنيف كل ملف وزن" subtitle="تشريح بـ zipfile + pickletools بدون torch وبدون تنفيذ أي شيء" icon={<Icons.brain className="h-4 w-4" />} dense>
        <div className="overflow-x-auto">
          <table className="lz-table" dir="ltr">
            <thead><tr><th>origin</th><th>path</th><th>size</th><th>branch</th><th>classification</th></tr></thead>
            <tbody>
              {data.models.map((m) => (
                <tr key={m.id}>
                  <td className="lz-mono text-white">{m.id}</td>
                  <td className="lz-mono text-[#8b93ab]" dir="ltr">{m.path}</td>
                  <td className="lz-mono">{m.bytes ? m.bytes.toLocaleString("en") + " B" : "—"}</td>
                  <td className="lz-mono">{m.branch}</td>
                  <td className="text-[0.74rem] text-[#ffdf9e]" dir="rtl">{m.class}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="mt-3 grid gap-2 md:grid-cols-2">
          {data.models.filter((m) => m.evidence).map((m) => (
            <div key={`e-${m.id}`} className="lz-panel-flat p-3">
              <div className="lz-mono text-[0.72rem] text-white" dir="ltr">{m.id}</div>
              <div className="lz-mono mt-1 text-[0.68rem] text-[#7dffcf]" dir="ltr">{m.evidence}</div>
              <div className="mt-1 text-[0.7rem] leading-relaxed text-[#8b93ab]">{m.note}</div>
            </div>
          ))}
        </div>
      </Panel>

      <Panel title="توافق checkpoint ↔ معمارية" subtitle="من داخل data.pkl في l3_checkpoint.pt — قياس مباشر لا تخمين" icon={<Icons.scope className="h-4 w-4" />} dense>
        <div className="grid gap-2 md:grid-cols-3">
          {data.architectureParity.map((p) => (
            <div key={p.field} className="lz-panel-flat px-3 py-2">
              <div className="lz-mono text-[0.68rem] text-[#5d6580]" dir="ltr">{p.field}</div>
              <div className="mt-1 flex items-center justify-between">
                <span className="lz-mono text-[0.78rem] text-white" dir="ltr">{String(p.checkpoint)}</span>
                {p.match ? <Badge value="pass" label="match" /> : <Badge value="fail" label={`config=${String(p.config)}`} />}
              </div>
            </div>
          ))}
        </div>
        <div className="mt-3">
          <Notice tone="warn">
            <b>تعارض مُثبت:</b> <span className="lz-mono" dir="ltr">context_length</span> = 128 في <span className="lz-mono" dir="ltr">config/models/l3.json</span> وفي الـ checkpoints، لكنه <b>320</b> في <span className="lz-mono" dir="ltr">train_l3_v4.py:63</span>. توصية: الاعتماد على الإعدادات المخزّنة داخل الـ checkpoint عند التحميل.
          </Notice>
        </div>
      </Panel>

      {/* Section 4: feature matrix */}
      <Panel title="مصفوفة الميزات" subtitle="موجودة · منفّذة · مختبرة · جاهزة للإنتاج — أربع أعمدة مختلفة عمداً" icon={<Icons.clipboard className="h-4 w-4" />} dense>
        <div className="overflow-x-auto">
          <table className="lz-table">
            <thead>
              <tr><th>الميزة</th><th className="w-16">موجودة</th><th className="w-16">منفّذة</th><th className="w-16">مختبرة</th><th className="w-20">إنتاج</th><th>الدليل</th></tr>
            </thead>
            <tbody>
              {data.featureMatrix.map((f) => (
                <tr key={f.area}>
                  <td className="text-[0.78rem] text-white">{f.area}</td>
                  <td>{mark(f.exists, f.exists ? "نعم" : "لا")}</td>
                  <td>{mark(f.implemented, f.implemented ? "نعم" : "لا")}</td>
                  <td>{mark(f.tested, f.tested ? "نعم" : "لا")}</td>
                  <td>{f.prodReady ? <Badge value="pass" label="ready" /> : <Badge value="pending" label="not yet" />}</td>
                  <td className="lz-mono text-[0.66rem] text-[#5d6580]" dir="ltr">{f.evidence}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>

      {/* Section 5: security */}
      <Panel title="Security Findings" subtitle={`${data.securityFindings.length} نتيجة مرتبة حسب الخطورة — مع سيناريو الاستغلال والحل واختبار الإصلاح`} icon={<Icons.shield className="h-4 w-4" />}
        actions={
          <div className="flex flex-wrap gap-1">
            {["", "HIGH", "MEDIUM", "LOW", "INFO"].map((s) => (
              <button key={s || "all"} type="button" onClick={() => setSevFilter(s)} className={sevFilter === s ? "lz-chip border-[#ff6b4a88] text-white" : "lz-chip hover:text-white"}>{s || "الكل"}</button>
            ))}
          </div>
        }>
        <div className="space-y-2">
          {findings.map((f) => (
            <article key={f.id} className="lz-panel-flat p-3">
              <div className="flex flex-wrap items-center gap-2">
                <span className="lz-mono text-[0.7rem] text-[#5d6580]">{f.id}</span>
                {sev(f.severity)}
                <span className={cn("lz-chip", f.state === "مُفعَّل" && "text-[#ffa8b8]", f.state === "كامن" && "text-[#ffdf9e]", f.state === "نظيف" && "text-[#7dffcf]")}>{f.state}</span>
                <span className="text-[0.82rem] font-semibold text-white">{f.title}</span>
              </div>
              <div className="lz-mono mt-1.5 break-words text-[0.68rem] text-[#8b6cff]" dir="ltr">{f.location}</div>
              <div className="mt-2 grid gap-2 md:grid-cols-3">
                <div className="lz-panel-flat p-2.5">
                  <div className="text-[0.62rem] uppercase tracking-[0.1em] text-[#ff8f74]">سيناريو الاستغلال</div>
                  <div className="mt-1 text-[0.72rem] leading-relaxed text-[#a8b0c6]">{f.scenario}</div>
                </div>
                <div className="lz-panel-flat p-2.5">
                  <div className="text-[0.62rem] uppercase tracking-[0.1em] text-[#7dffcf]">الحل المقترح</div>
                  <div className="mt-1 text-[0.72rem] leading-relaxed text-[#a8b0c6]">{f.fix}</div>
                </div>
                <div className="lz-panel-flat p-2.5">
                  <div className="text-[0.62rem] uppercase tracking-[0.1em] text-[#b3a1ff]">اختبار يثبت الإصلاح</div>
                  <div className="lz-mono mt-1 text-[0.68rem] leading-relaxed text-[#a8b0c6]" dir="ltr">{f.test}</div>
                </div>
              </div>
            </article>
          ))}
        </div>
      </Panel>

      <Panel title="ما هو نظيف ومُتحقَّق ✅" subtitle="لا تدقيق ينصف إلا إذا ذكر ما يعمل أيضاً" icon={<Icons.check className="h-4 w-4" />}>
        <ul className="grid gap-1.5 md:grid-cols-2">
          {data.securityClean.map((c) => (
            <li key={c.item} className="lz-panel-flat p-2.5">
              <div className="text-[0.76rem] text-[#dfe4f2]">{c.item}</div>
              <div className="lz-mono mt-1 text-[0.64rem] text-[#5d6580]" dir="ltr">{c.evidence}</div>
            </li>
          ))}
        </ul>
      </Panel>

      {/* Section 6: cloud */}
      <div className="grid gap-4 lg:grid-cols-2">
        <Panel title="Cloud Readiness" subtitle="ما هو موجود فعلاً مقابل المطلوب لإطلاق المنصة على الإنترنت" icon={<Icons.router className="h-4 w-4" />} dense>
          <table className="lz-table">
            <thead><tr><th>المكوّن</th><th className="w-24">الحالة</th><th>الدليل</th></tr></thead>
            <tbody>
              {data.cloudReadiness.map((c) => (
                <tr key={c.need}>
                  <td className="text-[0.78rem] text-white">{c.need}</td>
                  <td><Badge value={c.have === "لا" ? "fail" : c.have === "جزئي" || c.have === "مخطط" || c.have === "بدائي" ? "warn" : "pass"} label={c.have} /></td>
                  <td className="text-[0.7rem] leading-relaxed text-[#8b93ab]">{c.evidence}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Panel>

        <Panel title="حدود الاستضافة المجانية (2026)" subtitle="مصدرها وثائق المنصات الحالية — أعد التحقق قبل الاعتماد" icon={<Icons.gauge className="h-4 w-4" />} dense>
          <div className="space-y-2">
            {data.freeTierLimits.map((f) => (
              <div key={f.platform} className="lz-panel-flat p-3">
                <div className="lz-mono text-[0.76rem] text-white" dir="ltr">{f.platform}</div>
                <KV rows={[
                  ["الموارد", f.resources],
                  ["النوم", f.sleeps],
                  ["التخزين الدائم", f.persistent],
                  ["الاستدلال", f.inference],
                  ["الاستخدام التجاري", f.commercial],
                ]} />
              </div>
            ))}
          </div>
          <div className="mt-3">
            <Notice tone="danger">
              <b>الخلاصة الصريحة:</b> لا توجد خطة مجانية موثوقة لتشغيل نموذج لغوي بشكل دائم. Render free = 0.1 CPU وينام بعد 15 دقيقة، ووثائقه تنص على عدم استخدامه للإنتاج، وقاعدة بياناته المجانية تنتهي بعد 30 يوماً. المجاني يصلح للواجهة وبوابة API الخفيفة فقط.
            </Notice>
          </div>
        </Panel>
      </div>

      {/* Section 7: scalability */}
      <Panel title="قابلية التوسع — بالحسابات والافتراضات" subtitle="لا ضمان سعة أو تكلفة دون افتراضات معلنة" icon={<Icons.gauge className="h-4 w-4" />}>
        <div className="mb-3">
          <div className="mb-1.5 text-[0.68rem] uppercase tracking-[0.1em] text-[#5d6580]">الافتراضات (ASSUMPTION)</div>
          <ul className="space-y-1">
            {data.scalability.assumptions.map((a) => (
              <li key={a} className="text-[0.74rem] leading-relaxed text-[#a8b0c6]">• {a}</li>
            ))}
          </ul>
        </div>
        <div className="mb-2 grid gap-2 md:grid-cols-4">
          <Stat label="Registered" value="الحسابات" hint="100% من القاعدة" />
          <Stat label="DAU" value="10%" hint="من المسجَّلين" tone="plasma" />
          <Stat label="Concurrent" value="5% من DAU" hint="في الذروة" tone="nova" />
          <Stat label="RPS" value="concurrent × 0.00556" hint="20 طلب/ساعة" tone="signal" />
        </div>
        <div className="overflow-x-auto">
          <table className="lz-table" dir="ltr">
            <thead><tr><th>registered</th><th>DAU</th><th>concurrent</th><th>RPS</th><th>API nodes</th><th>DB</th><th>storage</th><th>est. monthly</th><th>bottleneck</th></tr></thead>
            <tbody>
              {data.scalability.stages.map((s) => (
                <tr key={s.registered}>
                  <td className="lz-mono text-white">{s.registered.toLocaleString("en")}</td>
                  <td className="lz-mono">{s.dau.toLocaleString("en")}</td>
                  <td className="lz-mono">{s.concurrent.toLocaleString("en")}</td>
                  <td className="lz-mono text-[#ff8f74]">{s.rps}</td>
                  <td className="lz-mono">{s.apiNodes}</td>
                  <td className="text-[0.7rem] text-[#8b93ab]">{s.db}</td>
                  <td className="lz-mono">{s.storage}</td>
                  <td className="lz-mono text-[#7dffcf]">{s.monthlyEstimate}</td>
                  <td className="text-[0.7rem] text-[#ffdf9e]" dir="rtl">{s.bottleneck}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="mt-3">
          <Notice tone="warn">
            <b>عنق الزجاجة الحقيقي هو الاستدلال لا الـ API:</b> نموذج خارجي 1.5B+ على CPU يخدم ~0.05 طلب/ثانية لكل نواة، وGPU واحد (24GB) بخدمة مجمّعة يخدم ~10–20 طلباً متزامناً. لذلك 5,000 concurrent ≈ 250–500 GPU ≈ مئات آلاف الدولارات شهرياً — المسار الواقعي هو نموذج أصلي صغير/مُقطَّر على CPU، أو مزيج مع طوابير وندوة.
          </Notice>
        </div>
      </Panel>

      {/* Section 8: tech debt */}
      <Panel title="الديون التقنية" subtitle="ملفات مكررة وواجهات قديمة وتعارضات ومكونات غير مستخدمة" icon={<Icons.alert className="h-4 w-4" />} dense>
        <div className="grid gap-2 md:grid-cols-2 xl:grid-cols-3">
          {data.technicalDebt.map((d) => (
            <div key={d.id} className="lz-panel-flat p-3">
              <div className="flex items-center justify-between gap-2">
                <span className="lz-mono text-[0.68rem] text-[#5d6580]">{d.id}</span>
                <span className="lz-mono text-[0.8rem] text-[#ff8f74]">×{d.count}</span>
              </div>
              <div className="mt-1 text-[0.78rem] text-white">{d.item}</div>
              <div className="lz-mono mt-1 text-[0.66rem] leading-relaxed text-[#8b93ab]" dir="ltr">{d.detail}</div>
            </div>
          ))}
        </div>
      </Panel>

      {/* Section 9: roadmap */}
      <Panel title="خارطة الطريق — 11 مرحلة" subtitle="كل مرحلة: هدف · ملفات · مهام · اعتماديات · مخاطر · اختبارات · شرط الانتقال" icon={<Icons.clipboard className="h-4 w-4" />}>
        <div className="space-y-2">
          {data.roadmap.map((p) => (
            <div key={p.phase} className="lz-panel-flat overflow-hidden">
              <button type="button" onClick={() => setOpenPhase(openPhase === p.phase ? null : p.phase)} className="flex w-full items-center justify-between gap-3 px-3 py-2.5 text-start hover:bg-white/[0.02]">
                <span className="flex items-center gap-2">
                  <span className={cn("lz-mono rounded-md px-2 py-0.5 text-[0.7rem]", p.phase <= 2 ? "bg-[#ff6b4a1f] text-[#ff8f74]" : p.phase <= 7 ? "bg-[#8b6cff1a] text-[#b3a1ff]" : "bg-[#2fe0ac14] text-[#7dffcf]")}>P{p.phase}</span>
                  <span className="text-[0.82rem] text-white">{p.title}</span>
                </span>
                <span className="text-[0.68rem] text-[#5d6580]">{openPhase === p.phase ? "إخفاء" : "تفاصيل"}</span>
              </button>
              {openPhase === p.phase && (
                <div className="border-t border-[#161c2a] px-3 py-3">
                  <div className="mb-2"><div className="text-[0.66rem] uppercase tracking-[0.1em] text-[#5d6580]">الهدف</div><div className="text-[0.78rem] text-[#dfe4f2]">{p.goal}</div></div>
                  <div className="mb-2"><div className="text-[0.66rem] uppercase tracking-[0.1em] text-[#5d6580]">الملفات</div><div className="lz-mono text-[0.68rem] text-[#8b93ab]" dir="ltr">{p.files}</div></div>
                  <div className="mb-2">
                    <div className="mb-1 text-[0.66rem] uppercase tracking-[0.1em] text-[#5d6580]">المهام</div>
                    <ul className="space-y-1">{p.tasks.map((t) => <li key={t} className="text-[0.75rem] leading-relaxed text-[#a8b0c6]">• {t}</li>)}</ul>
                  </div>
                  <div className="grid gap-2 md:grid-cols-3">
                    <div className="lz-panel-flat p-2.5"><div className="text-[0.62rem] uppercase tracking-[0.1em] text-[#b3a1ff]">الاعتماديات</div><div className="mt-1 text-[0.72rem] text-[#a8b0c6]">{p.deps}</div></div>
                    <div className="lz-panel-flat p-2.5"><div className="text-[0.62rem] uppercase tracking-[0.1em] text-[#ff8f74]">المخاطر</div><div className="mt-1 text-[0.72rem] text-[#a8b0c6]">{p.risks}</div></div>
                    <div className="lz-panel-flat p-2.5"><div className="text-[0.62rem] uppercase tracking-[0.1em] text-[#ffdf9e]">شرط الانتقال</div><div className="mt-1 text-[0.72rem] text-[#a8b0c6]">{p.gate}</div></div>
                  </div>
                  <div className="mt-2"><div className="text-[0.62rem] uppercase tracking-[0.1em] text-[#5d6580]">الاختبارات</div><div className="lz-mono mt-1 text-[0.68rem] text-[#7dffcf]" dir="ltr">{p.tests}</div></div>
                </div>
              )}
            </div>
          ))}
        </div>
      </Panel>

      {/* Section 10: verdict */}
      <div className="grid gap-4 lg:grid-cols-2">
        <Panel title="Final Verdict — ما نملكه وما يعمل" icon={<Icons.nova className="h-4 w-4" />}>
          <p className="text-[0.8rem] leading-relaxed text-[#c3cadf]">{data.verdict.whatWeHave}</p>
          <div className="mt-3">
            <div className="mb-1.5 text-[0.66rem] uppercase tracking-[0.1em] text-[#7dffcf]">يعمل (مُثبت بالتنفيذ)</div>
            <ul className="space-y-1">{data.verdict.works.map((w) => <li key={w} className="flex gap-2 text-[0.75rem] leading-relaxed text-[#a8b0c6]"><Icons.check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#2fe0ac]" />{w}</li>)}</ul>
          </div>
          <div className="mt-3">
            <div className="mb-1.5 text-[0.66rem] uppercase tracking-[0.1em] text-[#ffa8b8]">لا يعمل (مُثبت)</div>
            <ul className="space-y-1">{data.verdict.doesNotWork.map((w) => <li key={w} className="flex gap-2 text-[0.75rem] leading-relaxed text-[#a8b0c6]"><Icons.alert className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#ff5470]" />{w}</li>)}</ul>
          </div>
          <div className="mt-3">
            <div className="mb-1.5 text-[0.66rem] uppercase tracking-[0.1em] text-[#ffdf9e]">ما يمنع الإطلاق العام</div>
            <ul className="space-y-1">{data.verdict.blockingLaunch.map((w) => <li key={w} className="text-[0.75rem] leading-relaxed text-[#a8b0c6]">• {w}</li>)}</ul>
          </div>
        </Panel>

        <div className="space-y-4">
          <Panel title="أول خمس مهام تنفيذية" subtitle="مرتبة حسب الأولوية والمخاطر والتكلفة" icon={<Icons.play className="h-4 w-4" />}>
            <ol className="space-y-2">
              {data.verdict.firstFiveTasks.map((t, i) => (
                <li key={t} className="lz-panel-flat flex gap-2 p-2.5">
                  <span className="lz-mono shrink-0 text-[0.8rem] font-bold text-[#ff8f74]">{i + 1}</span>
                  <span className="text-[0.75rem] leading-relaxed text-[#c3cadf]">{t}</span>
                </li>
              ))}
            </ol>
          </Panel>
          <Panel title="ما يحتاج قراراً منك" subtitle="قائمة قصيرة — لا يمكن اتخاذها بأمان دونك" icon={<Icons.alert className="h-4 w-4" />}>
            <ul className="space-y-1.5">
              {data.verdict.needsUserDecision.map((d) => <li key={d} className="text-[0.75rem] leading-relaxed text-[#a8b0c6]">• {d}</li>)}
            </ul>
          </Panel>
        </div>
      </div>

      <Panel title="البنية المناسبة للإنتاج · وما يجب تأجيله" icon={<Icons.router className="h-4 w-4" />}>
        <div className="grid gap-3 md:grid-cols-2">
          <div className="lz-panel-flat p-3">
            <div className="mb-1.5 text-[0.66rem] uppercase tracking-[0.1em] text-[#7dffcf]">RECOMMENDATION — الإنتاج</div>
            <p className="text-[0.78rem] leading-relaxed text-[#c3cadf]">{data.verdict.productionArchitecture}</p>
            <div className="mt-3">
              <CodeBlock
                title="target architecture"
                maxHeight={210}
                code={`Android (Compose)
   │ HTTPS + Bearer
   ▼
Edge (Vercel/CF) — CORS + WAF + rate limit L7
   ▼
API ×N (Express) — auth → authorize → validate → meter
   ▼
Coordinator — intent → engine → context → validate → audit
   ├── Chat ─┐
   ├── Research ├─► Model Router ─┬─► Native L3 Server (FastAPI)
   ├── Coding  │                    ├─► L4/L5 Workers
   └── Agent ─┘                    └─► External Bridge (isolated, tagged)
   ▼
Inference units (CPU/GPU) + queue + batching

Shared: PostgreSQL · Redis · Object Storage · Observability · Backup/DR`}
              />
            </div>
          </div>
          <div className="lz-panel-flat p-3">
            <div className="mb-1.5 text-[0.66rem] uppercase tracking-[0.1em] text-[#ffdf9e]">RECOMMENDATION — تأجيل</div>
            <ul className="space-y-1.5">
              {data.verdict.defer.map((d) => <li key={d} className="text-[0.75rem] leading-relaxed text-[#a8b0c6]">• {d}</li>)}
            </ul>
            <div className="mt-3">
              <div className="mb-1.5 text-[0.66rem] uppercase tracking-[0.1em] text-[#5d6580]">تقدم المراحل (P0–P10)</div>
              <Bar value={0} max={10} tone="nova" />
              <div className="mt-1 text-[0.68rem] text-[#5d6580]">لم تبدأ أي مرحلة — التدقيق للقراءة فقط بناءً على طلبك.</div>
            </div>
          </div>
        </div>
      </Panel>
    </div>
  );
}
