"use client";

import React, { useCallback, useEffect, useState } from "react";

/* -------------------------------- helpers ------------------------------- */

export function cn(...parts: (string | false | null | undefined)[]): string {
  return parts.filter(Boolean).join(" ");
}

export function formatBytes(n: number): string {
  if (!Number.isFinite(n)) return "—";
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KiB`;
  return `${(n / (1024 * 1024)).toFixed(2)} MiB`;
}

export function shortHash(h?: string | null, n = 16): string {
  if (!h) return "—";
  return h.length > n ? `${h.slice(0, n)}…` : h;
}

export function timeAgo(value?: string | Date | null): string {
  if (!value) return "—";
  const d = typeof value === "string" ? new Date(value) : value;
  const s = Math.max(1, Math.round((Date.now() - d.getTime()) / 1000));
  if (s < 60) return `قبل ${s} ث`;
  if (s < 3600) return `قبل ${Math.round(s / 60)} د`;
  if (s < 86400) return `قبل ${Math.round(s / 3600)} س`;
  return `قبل ${Math.round(s / 86400)} ي`;
}

export function num(v: unknown, digits = 3): string {
  const n = Number(v);
  return Number.isFinite(n) ? n.toFixed(digits) : "—";
}

/* ------------------------------ api client ------------------------------ */

const TOKEN_KEY = "lz.token";

export function getToken(): string | null {
  if (typeof window === "undefined") return null;
  return window.localStorage.getItem(TOKEN_KEY);
}
export function setToken(token: string | null): void {
  if (typeof window === "undefined") return;
  if (token) window.localStorage.setItem(TOKEN_KEY, token);
  else window.localStorage.removeItem(TOKEN_KEY);
}

export interface ApiEnvelope<T> {
  ok: boolean;
  requestId?: string;
  error?: { code: string; message: string; details?: unknown };
  data?: T;
}

export async function api<T>(
  path: string,
  opts: { method?: string; body?: unknown; auth?: boolean } = {},
): Promise<{ ok: true; data: T; requestId?: string } | { ok: false; code: string; message: string }> {
  const headers: Record<string, string> = { "content-type": "application/json" };
  const token = opts.auth === false ? null : getToken();
  if (token) headers.authorization = `Bearer ${token}`;
  try {
    const res = await fetch(path, {
      method: opts.method ?? "GET",
      headers,
      body: opts.body === undefined ? undefined : JSON.stringify(opts.body),
      cache: "no-store",
    });
    const payload = (await res.json()) as T & { ok?: boolean; error?: { code: string; message: string }; requestId?: string };
    if (!res.ok || payload?.ok === false) {
      return { ok: false, code: payload?.error?.code ?? `HTTP_${res.status}`, message: payload?.error?.message ?? res.statusText };
    }
    const { ok: _ok, error: _error, requestId, ...rest } = payload as Record<string, unknown>;
    void _ok;
    void _error;
    return { ok: true, data: rest as T, requestId: requestId as string | undefined };
  } catch (err) {
    return { ok: false, code: "NETWORK", message: err instanceof Error ? err.message : String(err) };
  }
}

export function usePoll<T>(path: string, intervalMs = 0, deps: unknown[] = []) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [nonce, setNonce] = useState(0);

  const load = useCallback(async () => {
    setLoading(true);
    const res = await api<T>(path);
    if (res.ok) {
      setData(res.data);
      setError(null);
    } else {
      setError(`${res.code}: ${res.message}`);
    }
    setLoading(false);
  }, [path]);

  useEffect(() => {
    void load();
    if (!intervalMs) return;
    const id = setInterval(() => void load(), intervalMs);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [load, nonce, intervalMs, ...deps]);

  return { data, error, loading, reload: () => setNonce((n) => n + 1) };
}

/* -------------------------------- icons --------------------------------- */

type IconProps = { className?: string };
const S = (p: React.SVGProps<SVGSVGElement>) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" width="16" height="16" {...p} />
);

export const Icons = {
  nova: (p: IconProps) => (
    <S {...p}>
      <path d="M12 2.5l2.1 6.1 6.4.3-5 4 1.8 6.2L12 15.6 6.7 19.1l1.8-6.2-5-4 6.4-.3z" />
    </S>
  ),
  brain: (p: IconProps) => (
    <S {...p}>
      <path d="M9 3a3 3 0 00-3 3 3 3 0 00-2 5 3 3 0 001 5 3 3 0 005 2V3z" />
      <path d="M15 3a3 3 0 013 3 3 3 0 012 5 3 3 0 01-1 5 3 3 0 01-5 2V3z" />
    </S>
  ),
  code: (p: IconProps) => (
    <S {...p}>
      <path d="M8 6l-5 6 5 6M16 6l5 6-5 6M13 4l-2 16" />
    </S>
  ),
  search: (p: IconProps) => (
    <S {...p}>
      <circle cx="11" cy="11" r="6.5" />
      <path d="M16 16l5 5" />
    </S>
  ),
  scope: (p: IconProps) => (
    <S {...p}>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 3v4M12 17v4M3 12h4M17 12h4" />
      <circle cx="12" cy="12" r="2" />
    </S>
  ),
  router: (p: IconProps) => (
    <S {...p}>
      <rect x="3" y="13" width="18" height="7" rx="2" />
      <path d="M12 13V6M8 6h8M6.5 16.5h.01M10 16.5h.01" />
    </S>
  ),
  shield: (p: IconProps) => (
    <S {...p}>
      <path d="M12 3l7 3v6c0 4.2-2.9 7.7-7 9-4.1-1.3-7-4.8-7-9V6z" />
      <path d="M9.5 12l2 2 3.5-4" />
    </S>
  ),
  box: (p: IconProps) => (
    <S {...p}>
      <path d="M12 3l8 4.5v9L12 21l-8-4.5v-9z" />
      <path d="M4 7.5l8 4.5 8-4.5M12 12v9" />
    </S>
  ),
  gauge: (p: IconProps) => (
    <S {...p}>
      <path d="M4 18a8 8 0 1116 0" />
      <path d="M12 18l4-5" />
    </S>
  ),
  terminal: (p: IconProps) => (
    <S {...p}>
      <rect x="2.5" y="4" width="19" height="16" rx="2" />
      <path d="M6.5 9.5l3 2.5-3 2.5M12.5 15h5" />
    </S>
  ),
  chat: (p: IconProps) => (
    <S {...p}>
      <path d="M20 15a3 3 0 01-3 3H8l-4 3V6a3 3 0 013-3h10a3 3 0 013 3z" />
    </S>
  ),
  clipboard: (p: IconProps) => (
    <S {...p}>
      <rect x="6" y="4" width="12" height="17" rx="2" />
      <path d="M9 4V2.8h6V4M9.5 10h5M9.5 14h5" />
    </S>
  ),
  check: (p: IconProps) => (
    <S {...p}>
      <path d="M4.5 12.5l5 5 10-11" />
    </S>
  ),
  alert: (p: IconProps) => (
    <S {...p}>
      <path d="M12 3.5L22 20H2z" />
      <path d="M12 9.5v5M12 17.2h.01" />
    </S>
  ),
  lock: (p: IconProps) => (
    <S {...p}>
      <rect x="4.5" y="10" width="15" height="10.5" rx="2" />
      <path d="M8 10V7a4 4 0 018 0v3" />
    </S>
  ),
  play: (p: IconProps) => (
    <S {...p}>
      <path d="M7 4.5l12 7.5-12 7.5z" />
    </S>
  ),
  refresh: (p: IconProps) => (
    <S {...p}>
      <path d="M20 12a8 8 0 10-3 6.2M20 6v6h-6" />
    </S>
  ),
};

/* ------------------------------ primitives ------------------------------ */

export function Panel({
  title,
  subtitle,
  icon,
  actions,
  children,
  className,
  dense,
}: {
  title?: React.ReactNode;
  subtitle?: React.ReactNode;
  icon?: React.ReactNode;
  actions?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  dense?: boolean;
}) {
  return (
    <section className={cn("lz-panel", className)}>
      {(title || actions) && (
        <header className={cn("flex items-start justify-between gap-3 lz-hair", dense ? "px-3 py-2" : "px-4 py-3")}>
          <div className="min-w-0">
            <h2 className="flex items-center gap-2 text-[0.9rem] font-semibold text-white">
              {icon ? <span className="text-lz-nova">{icon}</span> : null}
              {title}
            </h2>
            {subtitle ? <p className="mt-1 text-[0.72rem] leading-relaxed text-lz-muted">{subtitle}</p> : null}
          </div>
          {actions ? <div className="flex shrink-0 items-center gap-2">{actions}</div> : null}
        </header>
      )}
      <div className={dense ? "p-3" : "p-4"}>{children}</div>
    </section>
  );
}

const STATUS_STYLE: Record<string, string> = {
  pass: "border-[#2fe0ac55] bg-[#2fe0ac14] text-[#7dffcf]",
  verified: "border-[#2fe0ac55] bg-[#2fe0ac14] text-[#7dffcf]",
  ready: "border-[#2fe0ac55] bg-[#2fe0ac14] text-[#7dffcf]",
  ok: "border-[#2fe0ac55] bg-[#2fe0ac14] text-[#7dffcf]",
  native: "border-[#2fe0ac55] bg-[#2fe0ac14] text-[#7dffcf]",
  completed: "border-[#2fe0ac55] bg-[#2fe0ac14] text-[#7dffcf]",
  allow: "border-[#2fe0ac55] bg-[#2fe0ac14] text-[#7dffcf]",
  warn: "border-[#ffc85755] bg-[#ffc85714] text-[#ffdf9e]",
  degraded: "border-[#ffc85755] bg-[#ffc85714] text-[#ffdf9e]",
  unverified: "border-[#ffc85755] bg-[#ffc85714] text-[#ffdf9e]",
  dry_run: "border-[#ffc85755] bg-[#ffc85714] text-[#ffdf9e]",
  pending: "border-[#8b93ab44] bg-[#8b93ab12] text-[#b8c0d6]",
  info: "border-[#8b93ab44] bg-[#8b93ab12] text-[#b8c0d6]",
  fail: "border-[#ff547055] bg-[#ff547014] text-[#ffa8b8]",
  failed: "border-[#ff547055] bg-[#ff547014] text-[#ffa8b8]",
  corrupt: "border-[#ff547055] bg-[#ff547014] text-[#ffa8b8]",
  error: "border-[#ff547055] bg-[#ff547014] text-[#ffa8b8]",
  denied: "border-[#ff547055] bg-[#ff547014] text-[#ffa8b8]",
  critical: "border-[#ff547055] bg-[#ff547014] text-[#ffa8b8]",
  high: "border-[#ff6b4a55] bg-[#ff6b4a14] text-[#ffb59f]",
  blocked: "border-[#8b6cff55] bg-[#8b6cff14] text-[#cdbcff]",
  external_bridge: "border-[#8b6cff55] bg-[#8b6cff14] text-[#cdbcff]",
  medium: "border-[#ffc85755] bg-[#ffc85714] text-[#ffdf9e]",
  low: "border-[#8b93ab44] bg-[#8b93ab12] text-[#b8c0d6]",
  refused: "border-[#ff547055] bg-[#ff547014] text-[#ffa8b8]",
  draft: "border-[#8b93ab44] bg-[#8b93ab12] text-[#b8c0d6]",
  fallback: "border-[#ffc85755] bg-[#ffc85714] text-[#ffdf9e]",
};

export function Badge({ value, label, className }: { value?: string | null; label?: string; className?: string }) {
  const key = String(value ?? "").toLowerCase();
  return (
    <span className={cn("lz-chip lz-mono", STATUS_STYLE[key] ?? "border-lz-line text-lz-muted", className)}>
      {label ?? value ?? "—"}
    </span>
  );
}

export function Stat({
  label,
  value,
  hint,
  tone = "default",
}: {
  label: string;
  value: React.ReactNode;
  hint?: React.ReactNode;
  tone?: "default" | "nova" | "signal" | "plasma" | "warn" | "danger";
}) {
  const toneClass = {
    default: "text-white",
    nova: "text-[#ff8f74]",
    signal: "text-[#5cf0c6]",
    plasma: "text-[#b3a1ff]",
    warn: "text-[#ffdf9e]",
    danger: "text-[#ffa8b8]",
  }[tone];
  return (
    <div className="lz-panel-flat px-3 py-2.5">
      <div className="text-[0.64rem] uppercase tracking-[0.12em] text-[#5d6580]">{label}</div>
      <div className={cn("mt-1 lz-mono text-[1.15rem] font-semibold leading-tight", toneClass)}>{value}</div>
      {hint ? <div className="mt-0.5 text-[0.68rem] leading-snug text-lz-muted">{hint}</div> : null}
    </div>
  );
}

export function Btn({
  children,
  onClick,
  disabled,
  variant = "default",
  size = "md",
  type = "button",
  title,
}: {
  children: React.ReactNode;
  onClick?: () => void;
  disabled?: boolean;
  variant?: "default" | "primary" | "signal" | "plasma";
  size?: "sm" | "md";
  type?: "button" | "submit";
  title?: string;
}) {
  return (
    <button
      type={type}
      title={title}
      onClick={onClick}
      disabled={disabled}
      className={cn(
        "lz-btn",
        variant === "primary" && "lz-btn-primary",
        variant === "signal" && "lz-btn-signal",
        variant === "plasma" && "lz-btn-plasma",
        size === "sm" && "px-2.5 py-1 text-[0.72rem]",
      )}
    >
      {children}
    </button>
  );
}

export function Field({
  label,
  value,
  onChange,
  type = "text",
  placeholder,
  hint,
  mono,
}: {
  label: string;
  value: string | number;
  onChange: (v: string) => void;
  type?: string;
  placeholder?: string;
  hint?: string;
  mono?: boolean;
}) {
  return (
    <label className="block">
      <span className="mb-1 block text-[0.68rem] uppercase tracking-[0.1em] text-[#5d6580]">{label}</span>
      <input
        type={type}
        value={value}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        className={cn("lz-input", mono && "lz-mono")}
      />
      {hint ? <span className="mt-1 block text-[0.66rem] text-[#5d6580]">{hint}</span> : null}
    </label>
  );
}

export function CodeBlock({ code, title, maxHeight = 380 }: { code: string; title?: string; maxHeight?: number }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      setCopied(false);
    }
  };
  return (
    <div className="lz-panel-flat overflow-hidden">
      <div className="flex items-center justify-between gap-2 border-b border-[#161c2a] px-3 py-1.5">
        <span className="lz-mono text-[0.68rem] text-[#8b93ab]" dir="ltr">
          {title ?? "output"}
        </span>
        <button onClick={copy} className="lz-chip hover:text-white" type="button">
          <Icons.clipboard className="h-3 w-3" />
          {copied ? "تم النسخ" : "نسخ"}
        </button>
      </div>
      <pre className="lz-pre lz-scroll border-0 rounded-none" style={{ maxHeight }}>
        {code}
      </pre>
    </div>
  );
}

export function Json({ value, maxHeight = 320, title }: { value: unknown; maxHeight?: number; title?: string }) {
  let text = "";
  try {
    text = JSON.stringify(value, null, 2);
  } catch {
    text = String(value);
  }
  return <CodeBlock code={text} title={title ?? "json"} maxHeight={maxHeight} />;
}

export function Notice({ tone = "info", children }: { tone?: "info" | "warn" | "danger" | "signal"; children: React.ReactNode }) {
  const map = {
    info: "border-[#8b6cff44] bg-[#8b6cff0f] text-[#c9c0ff]",
    warn: "border-[#ffc85744] bg-[#ffc8570f] text-[#ffe3ab]",
    danger: "border-[#ff547044] bg-[#ff54700f] text-[#ffc0cb]",
    signal: "border-[#2fe0ac44] bg-[#2fe0ac0f] text-[#b6ffe8]",
  }[tone];
  return (
    <div className={cn("flex items-start gap-2 rounded-[10px] border px-3 py-2 text-[0.76rem] leading-relaxed", map)}>
      <span className="mt-0.5 shrink-0">
        {tone === "danger" || tone === "warn" ? <Icons.alert className="h-3.5 w-3.5" /> : <Icons.check className="h-3.5 w-3.5" />}
      </span>
      <div className="min-w-0">{children}</div>
    </div>
  );
}

export function Sparkline({
  points,
  height = 54,
  color = "#ff6b4a",
  label,
}: {
  points: { step: number; loss: number; valLoss?: number }[];
  height?: number;
  color?: string;
  label?: string;
}) {
  const data = points.filter((p) => Number.isFinite(p.loss));
  if (data.length < 2) return <div className="text-[0.72rem] text-[#5d6580]">لا توجد نقاط كافية لرسم المنحنى</div>;
  const w = 520;
  const losses = data.map((d) => d.loss);
  const vals = data.map((d) => d.valLoss).filter((v): v is number => typeof v === "number" && Number.isFinite(v));
  const all = [...losses, ...vals];
  const min = Math.min(...all);
  const max = Math.max(...all);
  const span = Math.max(1e-6, max - min);
  const x = (i: number) => (i / (data.length - 1)) * w;
  const y = (v: number) => height - 6 - ((v - min) / span) * (height - 14);
  const path = data.map((d, i) => `${i === 0 ? "M" : "L"}${x(i).toFixed(1)},${y(d.loss).toFixed(1)}`).join(" ");
  const valPoints = data.filter((d) => typeof d.valLoss === "number");
  const valPath = valPoints
    .map((d, i) => `${i === 0 ? "M" : "L"}${(data.indexOf(d) / (data.length - 1)) * w},${y(d.valLoss as number)}`)
    .join(" ");
  return (
    <div dir="ltr">
      <svg viewBox={`0 0 ${w} ${height}`} className="w-full" style={{ height }} preserveAspectRatio="none">
        <defs>
          <linearGradient id="lzfill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={color} stopOpacity="0.32" />
            <stop offset="100%" stopColor={color} stopOpacity="0" />
          </linearGradient>
        </defs>
        <path d={`${path} L${w},${height} L0,${height} Z`} fill="url(#lzfill)" />
        <path d={path} fill="none" stroke={color} strokeWidth="1.8" />
        {valPath ? <path d={valPath} fill="none" stroke="#2fe0ac" strokeWidth="1.6" strokeDasharray="4 3" /> : null}
      </svg>
      {label ? <div className="mt-1 text-[0.68rem] text-[#5d6580]">{label}</div> : null}
    </div>
  );
}

export function Bar({ value, max, tone = "nova" }: { value: number; max: number; tone?: "nova" | "signal" | "plasma" }) {
  const pct = max > 0 ? Math.max(0, Math.min(100, (value / max) * 100)) : 0;
  const bg = { nova: "linear-gradient(90deg,#ff6b4a,#ffa07a)", signal: "linear-gradient(90deg,#2fe0ac,#8ff5d8)", plasma: "linear-gradient(90deg,#8b6cff,#b9a6ff)" }[tone];
  return (
    <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#141a28]">
      <div className="h-full rounded-full transition-all duration-500" style={{ width: `${pct}%`, background: bg }} />
    </div>
  );
}

export function Spinner({ label }: { label?: string }) {
  return (
    <span className="inline-flex items-center gap-2 text-[0.75rem] text-lz-muted">
      <span className="lz-pulse inline-block h-2 w-2 rounded-full bg-[#ff6b4a]" />
      {label ?? "جارٍ التنفيذ…"}
    </span>
  );
}

export function Empty({ text }: { text: string }) {
  return <div className="rounded-[10px] border border-dashed border-[#1e2536] px-3 py-6 text-center text-[0.76rem] text-[#5d6580]">{text}</div>;
}

export function KV({ rows }: { rows: [string, React.ReactNode][] }) {
  return (
    <dl className="grid grid-cols-1 gap-x-4 gap-y-1.5 sm:grid-cols-2">
      {rows.map(([k, v]) => (
        <div key={k} className="flex items-baseline justify-between gap-3 border-b border-[#141a28] pb-1">
          <dt className="shrink-0 text-[0.7rem] text-[#5d6580]">{k}</dt>
          <dd className="lz-mono min-w-0 truncate text-[0.74rem] text-[#dfe4f2]" dir="ltr">
            {v}
          </dd>
        </div>
      ))}
    </dl>
  );
}
