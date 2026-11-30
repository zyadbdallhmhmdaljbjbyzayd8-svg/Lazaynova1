/**
 * LAZAYNOVA — the unified batch system (10 batches).
 *
 * The scripts live on disk under `scripts/termux/` and are served verbatim by
 * the API, so what you read in the dashboard is exactly what runs in Termux.
 * Every script is:
 *   - idempotent (safe to re-run)
 *   - non-destructive (no git reset --hard, no git clean -fd, no rm of sources)
 *   - self-verifying (each stage prints PASS/FAIL and exits non-zero on failure)
 *   - secret-free (credentials are entered interactively or read from the env)
 */
import { readFileSync, existsSync } from "node:fs";
import { join } from "node:path";

export interface Batch {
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
}

const ROOT = typeof process !== "undefined" ? process.cwd() : ".";

export const BATCHES: Batch[] = [
  {
    id: "batch-01-audit",
    n: 1,
    title: "Repository Audit & Repair",
    objective:
      "فحص المستودع والاعتمادات والاختبارات، حماية الملفات المحلية بنسخة احتياطية، إصلاح الأخطاء الأساسية، وإنتاج تقرير حالة موثّق بالأدلة.",
    files: [
      "scripts/lz_audit.sh (created)",
      "reports/audit-<timestamp>.md (created)",
      ".gitignore (appended, never rewritten)",
      ".trash/<timestamp>/ (quarantine for corrupted root files)",
    ],
    scriptPath: "scripts/termux/batch-01-audit.sh",
    howToRun: "bash scripts/termux/batch-01-audit.sh",
    verification:
      "يفتح reports/audit-*.md ويؤكد وجود: SHA الحالي، عدد الملفات، قائمة الملفات التالفة المعزولة، حالة .gitignore، ونتيجة git status نظيفة من الأسرار.",
    expected:
      "تقرير واحد جديد + عزل 5 ملفات تالفة (0, / C[Existing / P / t / tyles.css) في .trash/ دون حذفها + تحديث .gitignore بقواعد *.db و*.sqlite3.",
    upload: [
      { target: "GitHub", command: "git add .gitignore scripts/lz_audit.sh reports/ && git commit -m 'chore(audit): batch 1 repository audit and safe quarantine' && git push origin fix/l3-dataset-preflight" },
    ],
    dependsOn: [],
  },
  {
    id: "batch-02-backend",
    n: 2,
    title: "Backend & TypeScript",
    objective:
      "تثبيت الاعتمادات من lockfile، إصلاح أخطاء TypeScript، تشغيل اختبارات الـ backend الأربعة، وبناء المشروع — دون ترحيل الـ Express إلى إطار آخر.",
    files: ["backend/node_modules/ (installed)", "backend/dist/ (built)", "reports/backend-<timestamp>.txt"],
    scriptPath: "scripts/termux/batch-02-backend.sh",
    howToRun: "bash scripts/termux/batch-02-backend.sh",
    verification: "npm run build يخرج بدون أخطاء، وnpm test يطبع 4 suites ناجحة، وcurl /health يعيد 200.",
    expected: "بناء نظيف + اختبارات ناجحة + تقرير يوضح عدد الأخطاء قبل/بعد.",
    upload: [{ target: "GitHub", command: "git add backend/src backend/package.json reports/ && git commit -m 'fix(backend): batch 2 typescript and tests' && git push origin fix/l3-dataset-preflight" }],
    dependsOn: ["batch-01-audit"],
  },
  {
    id: "batch-03-native-l3",
    n: 3,
    title: "Native L3 — Dataset, Tokenizer, Model, Trainer, Checkpoint",
    objective:
      "بناء dataset حقيقي، تشغيل preflight، تدريب L3 من الصفر، تقييم perplexity، حفظ checkpoint ذرياً، والتحقق منه بالتحميل والتوليد الفعلي.",
    files: [
      "native_ai/datasets/l3_corpus_v4.jsonl (created)",
      "native_ai/checkpoints/l3_checkpoint_v4.pt (created by training)",
      "reports/l3-<timestamp>.json (metrics + sha256)",
    ],
    scriptPath: "scripts/termux/batch-03-native-l3.sh",
    howToRun: "bash scripts/termux/batch-03-native-l3.sh --steps 2000",
    verification:
      "يتحقق السكربت بنفسه من: نجاح الـ preflight، انخفاض val loss، وجود sha256، تحميل الـ checkpoint، وتوليد نص فعلي. أي فشل يوقف السكربت برمز خروج غير صفري.",
    expected:
      "checkpoint واحد جديد + تقرير metrics. التدريب الجاف (dry-run) يُعلَن كجاف ولا يُحتسب تدريباً.",
    upload: [
      { target: "GitHub", command: "git add native_ai/datasets/l3_corpus_v4.jsonl scripts/ reports/ && git commit -m 'feat(l3): batch 3 dataset, trainer and verified checkpoint' && git push origin fix/l3-dataset-preflight" },
      { target: "Hugging Face", command: "huggingface-cli upload LAZAYNOVA-L3 native_ai/checkpoints/l3_checkpoint_v4.pt --repo-type model" },
    ],
    dependsOn: ["batch-01-audit"],
  },
  {
    id: "batch-04-huggingface",
    n: 4,
    title: "Hugging Face — Model / Dataset / Evaluation repositories",
    objective:
      "إنشاء مستودعات HF (إن لم تكن موجودة) مع بطاقات موثقة، رفع الأوزان والتراخيص ونتائج التقييم، وعدم رفع أي بيانات غير مرخصة أو أسرار.",
    files: ["hf/LAZAYNOVA-L3/README.md", "hf/LAZAYNOVA-Datasets/README.md", "hf/LAZAYNOVA-Evaluations/README.md"],
    scriptPath: "scripts/termux/batch-04-huggingface.sh",
    howToRun: "bash scripts/termux/batch-04-huggingface.sh   # يطلب تسجيل الدخول تفاعلياً عبر huggingface-cli login",
    verification: "يعرض روابط المستودعات بعد الرفع ويتحقق من وجود README.md وconfig.json وبصمة الأوزان داخل بطاقة النموذج.",
    expected:
      "ثلاثة مستودعات (أو تحديث الموجود منها دون تكرار) + بطاقة نموذج تذكر GPL-3.0 ومصدر الأوزان وsha256 وتعليمات الاستدلال.",
    upload: [
      { target: "Hugging Face Model", command: "huggingface-cli upload LAZAYNOVA-L3 hf/LAZAYNOVA-L3 --repo-type model" },
      { target: "Hugging Face Dataset", command: "huggingface-cli upload LAZAYNOVA-Datasets hf/LAZAYNOVA-Datasets --repo-type dataset" },
    ],
    dependsOn: ["batch-03-native-l3"],
  },
  {
    id: "batch-05-l4-l5",
    n: 5,
    title: "L4 Code Intelligence & Search + L5 Research & Evolution",
    objective:
      "فهرسة ملفات المشروع الحقيقية، استخراج الرموز، بناء graph الاعتمادات، تشغيل البحث المصنّف، ثم تشغيل L5 ضمن حدود الخطوات ومنع اختلاق المصادر.",
    files: ["native_ai/knowledge_factory/runs/<ts>/", "reports/l4-<ts>.json", "reports/l5-<ts>.json"],
    scriptPath: "scripts/termux/batch-05-l4-l5.sh",
    howToRun: "bash scripts/termux/batch-05-l4-l5.sh",
    verification:
      "يتأكد أن الفهرسة استثنت node_modules و*.backup-*، وأن البحث يعيد نتائج من ملفات موجودة فعلاً، وأن L5 أنهى العمل ضمن الميزانية دون حلقة.",
    expected: "فهرس حقيقي + تقرير بحث grounded مع نسبة ثقة وعدد خطوات مستهلك/مسموح.",
    upload: [{ target: "GitHub", command: "git add scripts/ reports/ && git commit -m 'feat(l4l5): batch 5 code intelligence, search and bounded research' && git push origin fix/l3-dataset-preflight" }],
    dependsOn: ["batch-02-backend"],
  },
  {
    id: "batch-06-unified-engine",
    n: 6,
    title: "Unified Engine & AI Gateway",
    objective:
      "توحيد عقد التوجيه (intent → engine → provenance) بين بوابة Python والـ backend، وإضافة POST /api/v1/unified/dispatch إلى Express دون إنشاء endpoint مكرر.",
    files: ["backend/src/unified/dispatch.ts (created)", "backend/src/server.ts (route mounted, additive only)", "lz_core/ai_gateway/contract.json (created)"],
    scriptPath: "scripts/termux/batch-06-unified-engine.sh",
    howToRun: "bash scripts/termux/batch-06-unified-engine.sh",
    verification: "curl -X POST /api/v1/unified/dispatch يعيد source=native أو external_bridge بشكل صريح، وcurl /health يعيد 200.",
    expected: "endpoint واحد جديد + سجل توجيه يوضح مصدر كل استجابة + fallback موثّق السبب.",
    upload: [{ target: "GitHub", command: "git add backend/src/unified lz_core/ai_gateway/contract.json && git commit -m 'feat(engine): batch 6 unified dispatch contract' && git push origin fix/l3-dataset-preflight" }],
    dependsOn: ["batch-02-backend", "batch-05-l4-l5"],
  },
  {
    id: "batch-07-android",
    n: 7,
    title: "Android — Build, Auth, Chat, Backend connectivity",
    objective:
      "إصلاح بناء Gradle، إخراج النسخ الاحتياطية من مصدر Kotlin المُصرَّف، تثبيت الاتصال بالـ backend، واختبار المصادقة والمحادثة دون تغيير package name.",
    files: ["android-backups/ (moved, not deleted)", "app/src/main/java/com/lazaynova/app/*.kt (kept)", "reports/android-<ts>.txt"],
    scriptPath: "scripts/termux/batch-07-android.sh",
    howToRun: "bash scripts/termux/batch-07-android.sh",
    verification: "./gradlew assembleDebug ينتج APK، والسكربت يطبع مساره وحجمه وبصمته.",
    expected: "APK واحد قابل للتثبيت + تقرير يوضح إصلاحات البناء.",
    upload: [{ target: "GitHub", command: "git add android-backups app/src reports/ && git commit -m 'fix(android): batch 7 build, auth and backend connectivity' && git push origin fix/l3-dataset-preflight" }],
    dependsOn: ["batch-06-unified-engine"],
  },
  {
    id: "batch-08-vercel",
    n: 8,
    title: "Vercel — Build config, env, Preview deployment",
    objective:
      "تجهيز vercel.json وفحص متغيرات البيئة دون طباعة قيمها، ثم نشر Preview فقط (لا Production تلقائي) مع health checks وlogs.",
    files: ["vercel.json", ".vercel/project.json (created by vercel link)", "reports/vercel-<ts>.txt"],
    scriptPath: "scripts/termux/batch-08-vercel.sh",
    howToRun: "bash scripts/termux/batch-08-vercel.sh",
    verification: "vercel deploy --prod ممنوع في السكربت؛ يتم نشر preview ثم فحص /api/health عبر الرابط المؤقت.",
    expected: "رابط Preview صالح + تقرير فحص صحة + قائمة متغيرات البيئة المطلوبة (الأسماء فقط).",
    upload: [{ target: "Vercel (preview only)", command: "vercel deploy --yes   # preview؛ النشر النهائي يتطلب موافقة صريحة" }],
    dependsOn: ["batch-02-backend"],
  },
  {
    id: "batch-09-integration",
    n: 9,
    title: "Final Integration — full tests, security, reliability",
    objective:
      "تشغيل كل الاختبارات (Python + backend + control plane)، فحص الأسرار المكشوفة، والتحقق من التكامل بين API والنموذج الأصلي والفهرس.",
    files: ["reports/integration-<ts>.md", "reports/secrets-scan-<ts>.txt"],
    scriptPath: "scripts/termux/batch-09-integration.sh",
    howToRun: "bash scripts/termux/batch-09-integration.sh",
    verification: "كل مرحلة تطبع PASS/FAIL؛ أي FAIL يوقف السكربت. فحص الأسرار يبحث عن أنماط التوكنات في الملفات المتتبعة فقط.",
    expected: "تقرير تكامل واحد + صفر أسرار مكشوفة.",
    upload: [{ target: "GitHub", command: "git add reports/ && git commit -m 'test(integration): batch 9 full verification report' && git push origin fix/l3-dataset-preflight" }],
    dependsOn: ["batch-03-native-l3", "batch-06-unified-engine", "batch-07-android"],
  },
  {
    id: "batch-10-release",
    n: 10,
    title: "Release Preparation — docs, checklist, git status/diff, final score",
    objective:
      "توليد وثائق الإصدار، قائمة التحقق، عرض git status وgit diff قبل الرفع، فحص الملفات الحساسة، وحساب الدرجة النهائية بالأدلة.",
    files: ["RELEASE_CHECKLIST.md", "PROJECT_STATUS.md (regenerated)", "reports/release-<ts>.md"],
    scriptPath: "scripts/termux/batch-10-release.sh",
    howToRun: "bash scripts/termux/batch-10-release.sh",
    verification: "يطبع git status --short وgit diff --stat والملفات الحساسة المكتشفة، ثم يسأل قبل أي push.",
    expected: "قائمة تحقق محدثة + درجة نهائية موثقة بالأدلة + أوامر الرفع الجاهزة.",
    upload: [
      { target: "GitHub", command: "git add RELEASE_CHECKLIST.md PROJECT_STATUS.md docs/ reports/ && git commit -m 'docs(release): batch 10 checklist and final score' && git push origin fix/l3-dataset-preflight" },
      { target: "GitHub (safety gate)", command: "git status --short && git diff --stat && git check-ignore -v .env backend/.env || true" },
    ],
    dependsOn: ["batch-09-integration"],
  },
];

export function loadBatchScript(batch: Batch): string | null {
  const path = join(ROOT, batch.scriptPath);
  if (!existsSync(path)) return null;
  return readFileSync(path, "utf8");
}

export function batchesWithScripts() {
  return BATCHES.map((b) => ({ ...b, script: loadBatchScript(b) }));
}

export function findBatch(idOrN: string): Batch | undefined {
  const n = Number(idOrN);
  return BATCHES.find((b) => b.id === idOrN || b.n === n || b.n === Number.parseInt(idOrN.replace(/^batch-0?/, ""), 10));
}

export function fullTermuxRunbook(): string {
  return BATCHES.map((b) => {
    const script = loadBatchScript(b);
    return [
      `# ===== Batch ${b.n} — ${b.title} =====`,
      `# Objective: ${b.objective}`,
      `# Files: ${b.files.join(", ")}`,
      `# Run: ${b.howToRun}`,
      `# Verify: ${b.verification}`,
      `# Expected: ${b.expected}`,
      `# Upload: ${b.upload.map((u) => `${u.target}: ${u.command}`).join("\n#         ")}`,
      "",
      script ? `# --- script content (${b.scriptPath}) ---\n${script}` : `# script missing at ${b.scriptPath}`,
      "",
    ].join("\n");
  }).join("\n\n");
}
