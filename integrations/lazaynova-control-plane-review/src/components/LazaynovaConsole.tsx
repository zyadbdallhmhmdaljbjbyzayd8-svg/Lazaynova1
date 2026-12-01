"use client";

import React, { useEffect, useState } from "react";
import { Badge, Icons, api, getToken, cn } from "./ui";
import { OverviewView, L3View, L4View, L5View, EngineView } from "./views";
import { RegistryView, ChatView, AuditView, SecurityView, ReleaseView, TermuxView, UsageView } from "./views2";
import AuditReportView from "./views3";

interface Tab {
  id: string;
  label: string;
  sub: string;
  icon: React.ReactNode;
  group: "core" | "ai" | "ops";
}

const TABS: Tab[] = [
  { id: "overview", label: "نظرة عامة", sub: "Mission control", icon: <Icons.nova className="h-4 w-4" />, group: "core" },
  { id: "engine", label: "المحرك الموحّد", sub: "Dispatch + provenance", icon: <Icons.router className="h-4 w-4" />, group: "core" },
  { id: "l3", label: "L3 النموذج الأصلي", sub: "Train · verify · generate", icon: <Icons.brain className="h-4 w-4" />, group: "ai" },
  { id: "l4", label: "L4 ذكاء الشيفرة", sub: "Index · graph · BM25", icon: <Icons.code className="h-4 w-4" />, group: "ai" },
  { id: "l5", label: "L5 البحث والتطور", sub: "Bounded research", icon: <Icons.scope className="h-4 w-4" />, group: "ai" },
  { id: "chat", label: "محادثة", sub: "Via unified engine", icon: <Icons.chat className="h-4 w-4" />, group: "ai" },
  { id: "registry", label: "سجل النماذج", sub: "Models · checkpoints", icon: <Icons.box className="h-4 w-4" />, group: "ops" },
  { id: "audit", label: "تدقيق المستودع", sub: "Batch 1 evidence", icon: <Icons.alert className="h-4 w-4" />, group: "ops" },
  { id: "audit-report", label: "التقرير الهندسي الشامل", sub: "Master audit (read-only)", icon: <Icons.scope className="h-4 w-4" />, group: "core" },
  { id: "security", label: "الأمان", sub: "Auth · keys · audit", icon: <Icons.shield className="h-4 w-4" />, group: "ops" },
  { id: "usage", label: "الاستخدام والسجلات", sub: "Telemetry", icon: <Icons.gauge className="h-4 w-4" />, group: "ops" },
  { id: "release", label: "جاهزية الإصدار", sub: "Score 0-100", icon: <Icons.clipboard className="h-4 w-4" />, group: "ops" },
  { id: "termux", label: "دفعات Termux", sub: "10 executable batches", icon: <Icons.terminal className="h-4 w-4" />, group: "ops" },
];

const GROUPS: { id: Tab["group"]; label: string }[] = [
  { id: "core", label: "النواة" },
  { id: "ai", label: "الذكاء الأصلي" },
  { id: "ops", label: "التشغيل والتسليم" },
];

interface HealthLite {
  status: string;
  database: { status: string };
  engines: { ready: number; total: number };
  l3: { verifiedCheckpoints: number };
}

export default function LazaynovaConsole() {
  const [tab, setTab] = useState("audit-report");
  const [health, setHealth] = useState<HealthLite | null>(null);
  const [navOpen, setNavOpen] = useState(false);

  useEffect(() => {
    const fromHash = window.location.hash.replace("#/", "");
    if (fromHash && TABS.some((t) => t.id === fromHash)) setTab(fromHash);
    const onHash = () => {
      const next = window.location.hash.replace("#/", "");
      if (next && TABS.some((t) => t.id === next)) setTab(next);
    };
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);

  useEffect(() => {
    let alive = true;
    const tick = async () => {
      const res = await api<HealthLite>("/api/health", { auth: false });
      if (alive && res.ok) setHealth(res.data);
    };
    void tick();
    const id = setInterval(() => void tick(), 20000);
    return () => {
      alive = false;
      clearInterval(id);
    };
  }, []);

  const navigate = (id: string) => {
    setTab(id);
    setNavOpen(false);
    window.location.hash = `#/${id}`;
  };

  const view = (() => {
    switch (tab) {
      case "engine": return <EngineView />;
      case "l3": return <L3View />;
      case "l4": return <L4View />;
      case "l5": return <L5View />;
      case "chat": return <ChatView />;
      case "registry": return <RegistryView />;
      case "audit": return <AuditView />;
      case "security": return <SecurityView />;
      case "usage": return <UsageView />;
      case "release": return <ReleaseView />;
      case "termux": return <TermuxView />;
      case "audit-report": return <AuditReportView />;
      default: return <OverviewView onNavigate={navigate} />;
    }
  })();

  const active = TABS.find((t) => t.id === tab);

  return (
    <div className="mx-auto flex min-h-screen w-full max-w-[1680px] flex-col gap-4 p-3 md:p-5">
      <header className="lz-panel flex flex-wrap items-center justify-between gap-3 px-4 py-3">
        <div className="flex items-center gap-3">
          <span className="relative flex h-9 w-9 items-center justify-center rounded-[11px] border border-[#ff6b4a55] bg-[#ff6b4a14]">
            <Icons.nova className="h-5 w-5 text-[#ff6b4a]" />
          </span>
          <div>
            <div className="lz-mono text-[0.62rem] uppercase tracking-[0.34em] text-[#5d6580]">lazaynova</div>
            <div className="text-[0.95rem] font-semibold text-white">مركز تحكم المنصة الأصلية</div>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="lz-chip"><span className={cn("h-1.5 w-1.5 rounded-full", health?.status === "ok" ? "bg-[#2fe0ac]" : "bg-[#ffc857]")} /> {health?.status ?? "…"}</span>
          <span className="lz-chip">db: {health?.database.status ?? "…"}</span>
          <span className="lz-chip">engines {health?.engines.ready ?? 0}/{health?.engines.total ?? 0}</span>
          <span className="lz-chip">L3 ckpt {health?.l3.verifiedCheckpoints ?? 0}</span>
          <span className="lz-chip">{getToken() ? "session: active" : "session: none"}</span>
          <button type="button" className="lz-btn md:hidden" onClick={() => setNavOpen((v) => !v)}>القائمة</button>
        </div>
      </header>

      <div className="flex flex-1 flex-col gap-4 md:flex-row">
        <nav className={cn("lz-panel h-fit shrink-0 p-2.5 md:w-[236px] md:block", navOpen ? "block" : "hidden")}>
          {GROUPS.map((g) => (
            <div key={g.id} className="mb-3 last:mb-0">
              <div className="px-2 pb-1.5 text-[0.62rem] uppercase tracking-[0.16em] text-[#5d6580]">{g.label}</div>
              <div className="space-y-1">
                {TABS.filter((t) => t.group === g.id).map((t) => (
                  <button key={t.id} type="button" onClick={() => navigate(t.id)} className={cn("lz-nav-item w-full text-start", tab === t.id && "lz-nav-active")}>
                    <span className={tab === t.id ? "text-[#ff8f74]" : "text-[#5d6580]"}>{t.icon}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate">{t.label}</span>
                      <span className="lz-mono block truncate text-[0.62rem] text-[#5d6580]" dir="ltr">{t.sub}</span>
                    </span>
                  </button>
                ))}
              </div>
            </div>
          ))}
          <div className="mt-3 border-t border-[#161c2a] px-2 pt-3">
            <div className="text-[0.62rem] uppercase tracking-[0.14em] text-[#5d6580]">audited branch</div>
            <div className="lz-mono mt-1 break-all text-[0.64rem] text-[#8b6cff]" dir="ltr">fix/l3-dataset-preflight</div>
            <div className="lz-mono mt-0.5 break-all text-[0.62rem] text-[#5d6580]" dir="ltr">1ae22f6cee8cb1689649e32f84e08e092d4de3d4</div>
            <div className="mt-2 flex flex-wrap gap-1">
              <Badge value="native" /><Badge value="GPL-3.0" label="GPL-3.0-or-later" />
            </div>
          </div>
        </nav>

        <main className="min-w-0 flex-1">
          <div className="mb-3 flex items-baseline justify-between gap-3">
            <h1 className="text-[1.15rem] font-semibold text-white">{active?.label}</h1>
            <span className="lz-mono text-[0.68rem] text-[#5d6580]" dir="ltr">{active?.sub}</span>
          </div>
          {view}
        </main>
      </div>

      <footer className="lz-panel flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-[0.7rem] text-[#5d6580]">
        <div>
          LAZAYNOVA Control Plane · Native-first: الأوزان الخارجية غير مستخدمة، والجسر الخارجي معزول ومعطّل افتراضياً.
        </div>
        <div className="lz-mono flex flex-wrap gap-2" dir="ltr">
          <a className="hover:text-white" href="/api/health">GET /api/health</a>
          <span>·</span>
          <a className="hover:text-white" href="/api/v1/termux?format=runbook">runbook</a>
          <span>·</span>
          <a className="hover:text-white" href="/api/v1/release">readiness</a>
        </div>
      </footer>
    </div>
  );
}
