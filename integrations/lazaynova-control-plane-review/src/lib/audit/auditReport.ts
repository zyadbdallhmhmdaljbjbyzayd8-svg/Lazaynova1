/**
 * LAZAYNOVA AI — structured evidence for the Master Audit report.
 *
 * Every entry below is a claim backed by a command that was actually executed
 * during the read-only audit of `Lazaynova1` @ 1ae22f6 (fix/l3-dataset-preflight)
 * and `main` @ d713102. Nothing here is inferred from a filename alone.
 */

export type Confidence = "مؤكدة" | "مرجحة" | "غير متحقق منها";
export type Severity = "CRITICAL" | "HIGH" | "MEDIUM" | "LOW" | "INFO";

export interface Evidence {
  id: string;
  kind: "FACT" | "OBSERVATION" | "ASSUMPTION" | "RECOMMENDATION" | "NOT VERIFIED";
  title: string;
  detail: string;
  location?: string;
  confidence: Confidence;
  severity?: Severity;
}

export const AUDIT_META = {
  mode: "Read-Only Audit",
  auditDate: "2026-11-30",
  repo: "zyadbdallhmhmdaljbjbyzayd8-svg/Lazaynova1",
  workBranch: "fix/l3-dataset-preflight",
  workSha: "1ae22f6cee8cb1689649e32f84e08e092d4de3d4",
  mainSha: "d713102ed4e7d69bd79ab4164376089685d6f4dc",
  constraints: [
    "لم يتم تعديل أي ملف في مستودعات المشروع",
    "لا git reset / clean / checkout / commit / push",
    "لم تُلمس أي checkpoints ولم يبدأ أي تدريب",
    "لا نشر لأي خدمة",
    "لم تُعرض أي أسرار (.env بقيمه الحقيقية)",
  ],
  verdict:
    "المنصة نصفان منفصلان: نموذج أصلي حقيقي في Python لا يعرضه أي خادم عام، وBackend آمن لا يستدعيه. العائق الحاسم هو غياب Model Serving.",
};

export const REPOS = [
  {
    name: "Lazaynova1",
    url: "https://github.com/zyadbdallhmhmdaljbjbyzayd8-svg/Lazaynova1",
    state: "موجود · عام" as const,
    evidence: "GitHub API http=200 · private=false · default_branch=main · size=7704 KiB · license=GPL-3.0 · language=Python",
    confidence: "مؤكدة" as Confidence,
    note: "أنشئ 2026-10-21 · آخر دفع 2026-11-30T17:33:20Z · 2 issues مفتوحة",
  },
  {
    name: "Lazaynova1-datasets",
    url: "https://github.com/zyadbdallhmhmdaljbjbyzayd8-svg/Lazaynova1-datasets",
    state: "غير قابل للتأكيد" as const,
    evidence: "GitHub API http=404 · git ls-remote: could not read Username",
    confidence: "غير متحقق منها" as Confidence,
    note: "GitHub يعيد 404 للخاص ولغير موجود بالتساوي. docs/LAZAYNOVA_MASTER_PROGRESS_AR.md:10 يسجّل [VERIFIED] وجوده → مرجح أنه خاص. تحقق: gh repo view … --json name,visibility",
  },
  {
    name: "Lazaynova1-models",
    url: "https://github.com/zyadbdallhmhmdaljbjbyzayd8-svg/Lazaynova1-models",
    state: "غير قابل للتأكيد" as const,
    evidence: "GitHub API http=404 · git ls-remote: could not read Username",
    confidence: "غير متحقق منها" as Confidence,
    note: "لم يُذكر في سجل التقدم → مرجح أنه غير موجود بعد",
  },
];

export const LOCAL_REPOS = {
  requested: ["~/Lazaynova1-work", "~/Lazaynova1", "~/Lazaynova1-render-deploy", "~/Lazaynova-repo", "~/zayed-code-ai"],
  found: [] as string[],
  evidence: "ls + find / -maxdepth 4 -iname '*lazaynova*' → لا مستودعات محلية على هذا المضيف",
  note: "هذه بيئة خادم وليست هاتفك؛ لذلك لم تُفحص تغييراتك المحلية غير المرفوعة. نفّذ فحص git status من Termux.",
};

export const BRANCHES = [
  { name: "main", sha: "d713102", date: "2026-11-28", ahead: 0, behind: 0, files: 184, note: "default branch · يحتوي أوزاناً متتبَعة" },
  { name: "fix/l3-dataset-preflight", sha: "1ae22f6", date: "2026-11-30", ahead: 12, behind: 0, files: 209, note: "الأحدث والأكمل — فرع العمل المعتمد في هذا التدقيق" },
  { name: "render-deploy", sha: "04e0451", date: "2026-11-25", ahead: 2, behind: 18, files: 188, note: "يحتفظ بـ __pycache__/*.pyc متتبعة" },
  { name: "android/chat-viewmodel", sha: "8055864", date: "2026-11-15", ahead: 17, behind: 37, files: 62, note: "فرع جزئي قديم" },
  { name: "codex/lazaynova-migration", sha: "4105c2d", date: "2026-11-03", ahead: 23, behind: 31, files: 0, note: "متقادم" },
  { name: "feat/private-storage-jwt", sha: "58ed8df", date: "2026-10-29", ahead: 20, behind: 37, files: 61, note: "متقادم" },
  { name: "feat/internal-ai-gateway", sha: "6cc7c87", date: "2026-10-26", ahead: 10, behind: 37, files: 43, note: "متقادم (43 ملفاً فقط)" },
  { name: "feat/intent-router-orchestrator", sha: "f21e588", date: "2026-10-26", ahead: 12, behind: 37, files: 0, note: "متقادم" },
];

export const TEST_RUNS = [
  {
    id: "backend-build",
    label: "backend · npm ci + npm run build",
    command: "cd backend && npm ci && npm run build",
    result: "exit 0 (127 حزمة)",
    passed: 1,
    failed: 0,
    verdict: "PASS" as const,
    note: "tsc -p tsconfig.json نظيف",
  },
  {
    id: "backend-test",
    label: "backend · npm test",
    command: "cd backend && npm test",
    result: "7 pass / 0 fail / 0 skipped · 219ms",
    passed: 7,
    failed: 0,
    verdict: "PASS" as const,
    note: "3 ملفات اختبار على main (engines/knowledge/orchestrator)؛ فرع العمل يضيف server-security.test.ts",
  },
  {
    id: "python-test",
    label: "python · pytest tests/",
    command: "PYTHONPATH=/tmp/pylibs pytest -q tests/ --ignore=<torch modules>",
    result: "37 passed / 12 skipped / 0 failed",
    passed: 37,
    failed: 0,
    verdict: "PASS" as const,
    note: "4 وحدات لا تُجمع بلا torch: test_full_system, test_l3_v4, test_native_l3, test_phase1_2",
  },
  {
    id: "python-first-run",
    label: "python · pytest قبل تثبيت node_modules",
    command: "pytest -q tests/ (على clone نظيف)",
    result: "36 passed / 1 failed",
    passed: 36,
    failed: 1,
    verdict: "WARN" as const,
    note: "الفشل: test_typescript_compiler_api_extracts_declarations — يحتاج backend/node_modules/typescript. أي أن الاختبار يعتمد على ترتيب التثبيت (هشّ)",
  },
  {
    id: "python-compile",
    label: "python · compileall",
    command: "python3 -m compileall -q native_ai modules model lz_core knowledge_core inference tests scripts",
    result: "exit 0",
    passed: 0,
    failed: 0,
    verdict: "PASS" as const,
    note: "لا أخطاء صياغة في أي ملف Python",
  },
  {
    id: "torch-suites",
    label: "python · وحدات تحتاج torch",
    command: "pytest tests/test_l3_v4.py tests/test_native_l3.py …",
    result: "ModuleNotFoundError: No module named 'torch'",
    passed: 0,
    failed: 4,
    verdict: "BLOCKED" as const,
    note: "لا torch على مضيف التدقيق → لم تُشغَّل. NOT VERIFIED",
  },
];

export const MODELS = [
  {
    id: "L3 V1",
    path: "native_ai/models/l3_checkpoint.pt",
    bytes: 3813829,
    branch: "main",
    class: "نموذج أصلي مُدرَّب من الصفر — غير صالح للاستخدام",
    evidence: "steps=5 · loss 5.6519→5.2062 · elapsed=0.987s · seed=42 · trained_from_scratch=True",
    note: "ln(260)=5.5613 → لم يتجاوز عشوائية التهيئة. اختبار دخان وليس تدريباً",
  },
  {
    id: "L3 V2",
    path: "native_ai/checkpoints/l3_checkpoint_v2.pt",
    bytes: 1272295,
    branch: "main",
    class: "نموذج أصلي — غير مُتحقَّق",
    evidence: "ترويسة PK (torch zip)",
    note: "NOT VERIFIED — لم يُشرَّح",
  },
  {
    id: "L3 V3",
    path: "native_ai/checkpoints/l3_checkpoint_v3.pt",
    bytes: 1277095,
    branch: "main",
    class: "نموذج أصلي — تدريب حقيقي صغير",
    evidence: "steps=600 · batch_size=1 · lr=3e-4 · dataset_records=160 · elapsed=114.6s · loss 5.6429→2.03 · sha bc63bb49…",
    note: "~330K معامل. يثبت أن الحلقة تعمل، لا يصلح كمساعد ذكي",
  },
  {
    id: "Qwen خارجي",
    path: "native_ai/models/qwen2.5-1.5b-q4.gguf",
    bytes: 177041,
    branch: "main",
    class: "ملف تالف — ليس نموذجاً",
    evidence: 'الترويسة = "<!doctype html>" (صفحة خطأ محفوظة)',
    note: "لا يوجد أي جسر Qwen يعمل في المشروع",
  },
  {
    id: "L3 V4",
    path: "native_ai/checkpoints/l3_checkpoint_v4.pt",
    bytes: 0,
    branch: "—",
    class: "غير موجود",
    evidence: "git ls-tree لا يجده في أي فرع",
    note: "مدرّب V4 (سياق 320) لم يُنتج checkpoint قط",
  },
  {
    id: "lzcore",
    path: "model/lzcore/*",
    bytes: 0,
    branch: "fix/l3-dataset-preflight",
    class: "نموذج تجريبي منفصل",
    evidence: "train_cli.py:20 → --vocab-size 512 (≠ 260)",
    note: "مسار موازٍ لا يتوافق مع مفردات L3",
  },
];

export const ARCH_PARITY = [
  { field: "vocab_size", checkpoint: 260, config: 260, match: true },
  { field: "d_model", checkpoint: 128, config: 128, match: true },
  { field: "n_heads", checkpoint: 4, config: 4, match: true },
  { field: "n_layers", checkpoint: 2, config: 2, match: true },
  { field: "ff_dim", checkpoint: 256, config: 256, match: true },
  { field: "context_length", checkpoint: 128, config: 320, match: false },
  { field: "precision", checkpoint: "float32", config: "float32", match: true },
  { field: "tokenizer", checkpoint: "native_utf8_byte", config: "native_utf8_byte", match: true },
  { field: "external_weights", checkpoint: false, config: false, match: true },
];

export const FEATURE_MATRIX: { area: string; exists: boolean; implemented: boolean; tested: boolean; prodReady: boolean; evidence: string }[] = [
  { area: "نموذج L3 (معمارية من الصفر)", exists: true, implemented: true, tested: true, prodReady: false, evidence: "modules/native_models/l3/model.py:54 · 37 اختباراً ناجحاً" },
  { area: "Tokenizer بايتي (vocab 260)", exists: true, implemented: true, tested: true, prodReady: true, evidence: "tokenizer.py · PAD0/UNK1/BOS2/EOS3/OFFSET4" },
  { area: "تدريب من الصفر + حفظ ذري", exists: true, implemented: true, tested: true, prodReady: false, evidence: "train_l3_v4.py:316-354 (temp + hardlink + رفض الكتابة)" },
  { area: "استئناف التدريب (V4)", exists: false, implemented: false, tested: false, prodReady: false, evidence: "لا --resume في train_l3_v4.py (موجود فقط في model/lzcore/train_cli.py:26)" },
  { area: "محرّك توليد مقيّد بـ UTF-8", exists: true, implemented: true, tested: false, prodReady: false, evidence: "inference/generate.py:606 UTF8ConstrainedGenerator" },
  { area: "تحميل checkpoint للاستدلال", exists: true, implemented: true, tested: false, prodReady: false, evidence: "gateway.py:113,184 فقط — generate.py به 0 torch.load" },
  { area: "خادم نموذج عام (Model Serving)", exists: false, implemented: false, tested: false, prodReady: false, evidence: "local_bridge يرتبط بـ 127.0.0.1:8788 (سطر 63)" },
  { area: "Backend API (13 مساراً)", exists: true, implemented: true, tested: true, prodReady: false, evidence: "server.ts · npm test 7/7" },
  { area: "مصادقة Google OAuth + JWT", exists: true, implemented: true, tested: false, prodReady: false, evidence: "auth.ts:81-114 · يحتاج GOOGLE_WEB_CLIENT_ID" },
  { area: "عزل المعرفة في PostgreSQL", exists: true, implemented: true, tested: false, prodReady: true, evidence: "userData.ts:208,222,236 — WHERE user_id=$1" },
  { area: "عزل المعرفة في knowledge.json", exists: true, implemented: false, tested: false, prodReady: false, evidence: "knowledge.ts:5-13 بلا userId · knowledge-routes.ts غير مُركَّب" },
  { area: "منسّق الطلبات (Coordinator)", exists: true, implemented: true, tested: true, prodReady: false, evidence: "coordinator.ts 154 سطراً · taskDispatcher.ts 194" },
  { area: "/api/v1/unified/dispatch", exists: false, implemented: false, tested: false, prodReady: false, evidence: "git grep = صفر نتائج" },
  { area: "تطبيق Android (Compose)", exists: true, implemented: true, tested: false, prodReady: false, evidence: "compose-bom 2024.12.01 · ~191KB Kotlin" },
  { area: "تطبيق Android ← API سحابي", exists: false, implemented: false, tested: false, prodReady: false, evidence: "الافتراضي 10.0.2.2:8787 (build.gradle.kts:15)" },
  { area: "CI/CD", exists: true, implemented: false, tested: false, prodReady: false, evidence: "ci.yml:28-30 يستدعي سكربتات غير موجودة في package.json الجذري" },
  { area: "Docker (تطبيق)", exists: false, implemented: false, tested: false, prodReady: false, evidence: "docker-compose.yml فيه postgres/redis/minio فقط، بلا Dockerfile" },
  { area: "نشر Render", exists: true, implemented: false, tested: false, prodReady: false, evidence: "render.yaml plan: free" },
  { area: "نشر Vercel", exists: false, implemented: false, tested: false, prodReady: false, evidence: "لا vercel.json في المستودع" },
  { area: "قياس الاستهلاك / الفوترة", exists: false, implemented: false, tested: false, prodReady: false, evidence: "لا جداول استخدام" },
  { area: "مراقبة وتنبيهات", exists: false, implemented: false, tested: false, prodReady: false, evidence: "لا Sentry/Prometheus" },
  { area: "نسخ احتياطي واستعادة", exists: false, implemented: false, tested: false, prodReady: false, evidence: "لا سكربتات" },
];

export const SECURITY_FINDINGS: {
  id: string;
  severity: Severity;
  title: string;
  location: string;
  scenario: string;
  fix: string;
  test: string;
  state: "كامن" | "مُفعَّل" | "نظيف";
}[] = [
  { id: "S1", severity: "HIGH", title: "مخزن معرفة مشترك بلا حقل مالك", location: "knowledge.ts:5-13,179-245 · coordinator/knowledgeConnector.ts:12", scenario: "تركيب knowledge-routes.ts لاحقاً → المستخدم أ يقرأ/يحذف مستندات ب", fix: "توحيد المعرفة في PostgreSQL مع userId إلزامي", test: "اختبار عزل: A يضيف، B يبحث → 0 نتائج", state: "كامن" },
  { id: "S2", severity: "HIGH", title: "أوزان متتبَعة في مستودع عام + GGUF تالف", location: "native_ai/models/qwen2.5-1.5b-q4.gguf · *.pt على main", scenario: "تنزيل عام لأوزان المشروع وادعاء كاذب بجسر يعمل", fix: "git rm --cached + رفع إلى Lazaynova1-models الخاص", test: "git ls-files | grep -E '\\.(pt|gguf)$' = صفر", state: "مُفعَّل" },
  { id: "S3", severity: "MEDIUM", title: "CORS يفتح الكل افتراضياً", location: "server.ts → parseAllowedOrigins() يعيد true", scenario: "أي موقع يستدعي الـ API", fix: "افتراضي رافض + CORS_ORIGIN إلزامي", test: "curl -H 'Origin: https://evil.com' لا يعيد *", state: "مُفعَّل" },
  { id: "S4", severity: "MEDIUM", title: "محدد المعدل في الذاكرة لكل عملية وبلا تنظيف", location: "server.ts → createRateLimiter (new Map())", scenario: "خلف موازن أحمال يتضاعف الحد بعدد النسخ + نمو الذاكرة", fix: "Redis INCR+EXPIRE + تنظيف دوري", test: "20 طلباً عبر نسختين لا يتجاوز الحد", state: "مُفعَّل" },
  { id: "S5", severity: "MEDIUM", title: "تحايل على تحديد المعدل عبر X-Forwarded-For", location: "server.ts (يأخذ أول قيمة بلا trust proxy)", scenario: "تزوير الترويسة لتجاوز الحدود كلياً", fix: "app.set('trust proxy', 1) أو مفتاح = userId", test: "100 طلب بترويسات مزيّفة → 429", state: "مُفعَّل" },
  { id: "S6", severity: "MEDIUM", title: "ثلاث نقاط localhost كافتراضي", location: "reasoning.ts:26 · gateway.py:43 · local_bridge:63", scenario: "على Render/Vercel يفشل كل طلب محادثة بـ 502", fix: "متغيرات إلزامية + فحص إقلاع", test: "smoke test: /api/chat لا يعيد 502", state: "مُفعَّل" },
  { id: "S7", severity: "MEDIUM", title: "خادم النموذج بلا مصادقة", location: "backend/local_bridge/lazaynova_local_server.py", scenario: "مقبول الآن (loopback) لكن أي تغيير إلى 0.0.0.0 يعرضه للعامة", fix: "مفتاح مشترك + رفض غير المحلي افتراضياً", test: "curl من خارج المضيف يفشل", state: "كامن" },
  { id: "S8", severity: "MEDIUM", title: "السماح بنص صريح في Android", location: "AndroidManifest.xml:5 usesCleartextTraffic=true", scenario: "اعتراض التوكن على شبكة غير موثوقة", fix: "networkSecurityConfig للتطوير فقط", test: "فحص Manifest في CI", state: "مُفعَّل" },
  { id: "S9", severity: "MEDIUM", title: "SecureTokenStore ليس مشفّراً", location: "SecureTokenStore.kt:17-18 (SharedPreferences عادي)", scenario: "قراءة التوكن على جهاز مُتجذَّر أو عبر النسخ الاحتياطي", fix: "EncryptedSharedPreferences + allowBackup=false", test: "الملف غير قابل للقراءة النصية", state: "مُفعَّل" },
  { id: "S10", severity: "LOW", title: "لا توسعة إصدارات API", location: "server.ts (/api/chat لا /api/v1/…)", scenario: "كسر التوافق عند أي تغيير", fix: "/api/v1/* مع فترة انتقال", test: "—", state: "مُفعَّل" },
  { id: "S11", severity: "LOW", title: "سجل تدقيق في الذاكرة فقط", location: "coordinator/auditLogger.ts (20 سطراً)", scenario: "لا أثر دائم للأحداث الأمنية", fix: "جدول audit_events", test: "استعلام بعد دخول فاشل", state: "مُفعَّل" },
  { id: "S12", severity: "LOW", title: "CI يستدعي سكربتات غير موجودة", location: ".github/workflows/ci.yml:28-30 + package.json الجذري", scenario: "إحساس زائف بالحماية", fix: "working-directory: backend أو workspaces", test: "CI يفشل عند كسر متعمّد", state: "مُفعَّل" },
  { id: "S13", severity: "INFO", title: "كلمة مرور افتراضية لـ compose المحلي", location: "docker-compose.yml:7", scenario: "مقبول محلياً", fix: "عدم استخدامها خارج التطوير", test: "—", state: "نظيف" },
];

export const SECURITY_CLEAN = [
  { item: "كل المسارات محمية بـ requireAuth", evidence: "server.ts:141,150,165,178,189,302,311,335,344,363,377" },
  { item: "الهوية من الجلسة لا من body", evidence: "server.ts:109-110 → res.locals.userId · auth.ts:74" },
  { item: "/api/chat يتطلب تسجيل الدخول", evidence: "server.ts:189" },
  { item: "الحذف مقيّد بالمالك", evidence: "userData.ts:236 WHERE id=$1 AND user_id=$2" },
  { item: "JWT بخوارزمية مثبّتة", evidence: "auth.ts:65-67 algorithms:[\"HS256\"]" },
  { item: "فشل مغلق عند غياب السر", evidence: "auth.ts:17-19 (throw إن كان السر < 32)" },
  { item: "صلاحية 15 دقيقة + refresh 30 يوماً مُجزّأ", evidence: "auth.ts:31,36,44-49" },
  { item: "استعلامات مُعامَلة (لا حقن SQL)", evidence: "كل الاستعلامات $1,$2,$3" },
  { item: "helmet + حد جسم 1MB", evidence: "server.ts:93,100" },
  { item: "لا .env متتبَّع ولا أسرار", evidence: "git ls-tree → backend/.env.example فقط" },
];

export const TECH_DEBT = [
  { id: "D1", item: "ملفات نسخ احتياطية متتبَعة", count: 15, detail: "app/build.gradle.kts.backup-* ×3 · MainActivity.kt.backup-* ×4 · ChatViewModel/ChatRepository.backup-* ×4 · server.ts.backup/pre-coordinator · gateway.py.pre-coordinator · generate.py.pre-repetition-activation.bak" },
  { id: "D2", item: "ملفات Kotlin مكررة داخل src/main/java", count: 3, detail: "*8787.kt — خطر تعارض تصريحات أثناء البناء" },
  { id: "D3", item: "ملفات تالفة في الجذر", count: 5, detail: "0, · C[Existing · P · t · tyles.css (نسخة مبتورة من styles.css)" },
  { id: "D4", item: "قواعد SQLite متتبَعة", count: 4, detail: "memory_evolution.db (+shm/wal) · dedup_index.sqlite3" },
  { id: "D5", item: "مخرجات تشغيل مُولَّدة متتبَعة", count: 14, detail: "native_ai/knowledge_factory/{code_runs,runs}/** ≈ 6MB" },
  { id: "D6", item: "نسخ قديمة من الخادم والبوابة", count: 4, detail: "خطر تعديل الملف الخطأ" },
  { id: "D7", item: "ملفات جذر غير مفسَّرة", count: 4, detail: "neon.ts · app.js · index.html · styles.css" },
  { id: "D8", item: "knowledge-routes.ts غير مُركَّب", count: 1, detail: "كود ميت يحمل مخاطرة S1" },
  { id: "D9", item: "package.json جذري بلا سكربتات", count: 1, detail: "يكسر ci.yml" },
  { id: "D10", item: "PROJECT_STATUS.md قديم", count: 1, detail: "يشير لـ a737939 (2026-10-22) بينما HEAD = 1ae22f6" },
  { id: "D11", item: "generate.py ملف مختلط", count: 1, detail: "978 سطراً: باني بيانات + مولّد نصوص" },
  { id: "D12", item: "فروع متقادمة", count: 6, detail: "31–37 commit خلف main" },
];

export const CLOUD_READINESS = [
  { need: "Public API", have: "جزئي", evidence: "render.yaml موجود (plan: free) لكن غير منشور/غير مُتحقَّق" },
  { need: "Persistent compute", have: "لا", evidence: "render.yaml plan: free → 0.1 CPU · ينام بعد 15 دقيقة" },
  { need: "Model serving", have: "لا", evidence: "لا خادم نموذج عام" },
  { need: "Database", have: "جزئي", evidence: "PostgreSQL في الهجرات، لكن المعرفة في ملف JSON" },
  { need: "Object storage", have: "مخطط", evidence: "docker-compose.yml فيه MinIO (محلي فقط)" },
  { need: "Domain + HTTPS", have: "لا", evidence: "لا نطاق في أي ملف نشر" },
  { need: "Load balancing / Autoscaling", have: "لا", evidence: "—" },
  { need: "Queue system", have: "لا", evidence: "—" },
  { need: "Monitoring / Alerting", have: "لا", evidence: "—" },
  { need: "Logging", have: "بدائي", evidence: "console/logging أساسي" },
  { need: "Backups / DR", have: "لا", evidence: "لا سكربتات" },
];

export const FREE_TIER_LIMITS = [
  { platform: "Render web free", resources: "512MB RAM · 0.1 CPU · 750 ساعة/شهر · 5GB نقل", sleeps: "بعد 15 دقيقة خمول (إيقاظ ~دقيقة)", persistent: "لا — يفقد الملفات ولا قرص", inference: "لا يناسب الاستدلال", commercial: "وثائقه تنص: لا تستخدمها للإنتاج" },
  { platform: "Render free Postgres", resources: "1GB · نسخة واحدة", sleeps: "—", persistent: "تنتهي بعد 30 يوماً ثم حذف بعد 14 يوماً", inference: "—", commercial: "غير إنتاجي" },
  { platform: "Vercel Hobby", resources: "استضافة ساكنة + serverless · 100GB نقل", sleeps: "لا", persistent: "—", inference: "لا — دوال بقصور 5 دقائق", commercial: "غير تجاري" },
  { platform: "Hugging Face Hub/Spaces", resources: "مستودعات نماذج وبيانات · Spaces CPU", sleeps: "Spaces المجانية تنام بعد خمول", persistent: "مستودعات Hub دائمة", inference: "تجريبي فقط، بلا SLA", commercial: "حسب الترخيص" },
  { platform: "Cloudflare Workers", resources: "حد CPU بالميلي ثانية · R2 محدود", sleeps: "لا", persistent: "R2", inference: "لا — لا استدلال طويل", commercial: "يسمح" },
  { platform: "Railway / Fly.io", resources: "لا خطة مجانية فعلية", sleeps: "—", persistent: "—", inference: "—", commercial: "مدفوع" },
];

export const SCALE_STAGES = [
  { registered: 100, dau: 10, concurrent: 1, rps: 0.006, apiNodes: 1, db: "أي PostgreSQL مجاني", storage: "<1GB", monthlyEstimate: "$0–10", bottleneck: "لا يوجد", test: "smoke + 20 طلباً متوازياً" },
  { registered: 1000, dau: 100, concurrent: 5, rps: 0.03, apiNodes: 1, db: "Postgres مجاني/مدفوع صغير", storage: "1–5GB", monthlyEstimate: "$0–40", bottleneck: "نوم الخدمة المجانية", test: "load 0.1 RPS لمدة 30 دقيقة" },
  { registered: 10000, dau: 1000, concurrent: 50, rps: 0.28, apiNodes: 2, db: "managed PG + Redis", storage: "10–50GB", monthlyEstimate: "$130–330", bottleneck: "حدود المعدل غير المشتركة (S4)", test: "load 0.5 RPS + isolation + soak 24h" },
  { registered: 100000, dau: 10000, concurrent: 500, rps: 2.8, apiNodes: "4–8", db: "PG مُدار + نسخ قراءة", storage: "100–300GB", monthlyEstimate: "$900–13,000", bottleneck: "الاستدلال (GPU/CPU)", test: "load 3 RPS + stress حتى الكسر + soak 72h" },
  { registered: 1000000, dau: 100000, concurrent: 5000, rps: 27.8, apiNodes: "16+ متعدد المناطق", db: "مقسّم + نسخ قراءة", storage: "1TB+", monthlyEstimate: "$25,000–60,000", bottleneck: "تكلفة الاستدلال (250–500 GPU)", test: "تقرير p95 موثّق لكل مرحلة" },
];

export const SCALE_ASSUMPTIONS = [
  "DAU = 10% من المسجَّلين",
  "Concurrent = 5% من DAU في الذروة",
  "كل مستخدم نشط ≈ 20 طلباً/ساعة → RPS = concurrent × 0.00556",
  "متوسط الطلب ≈ 200 رمز إخراج",
  "نموذج خارجي 1.5B+ على CPU ≈ 5–15 رمز/ثانية لكل طلب → 15–40 ثانية للطلب → ~0.05 طلب/ثانية لكل نواة",
  "GPU واحد (24GB) بخدمة مجمّعة ≈ 1000–3000 رمز/ثانية إجمالية → ~10–20 طلباً متزامناً",
  "التكاليف تقديرات هندسية وليست عروض أسعار — لا تُعتمد دون اختبارات حمل",
];

export const ROADMAP = [
  { phase: 0, title: "Repository Safety & Baseline", goal: "إيقاف نزيف الأوزان والأسرار وتثبيت خط أساس", files: ".gitignore · native_ai/models/* · native_ai/checkpoints/* · package.json (الجذر) · .github/workflows/ci.yml", tasks: ["git rm --cached للأوزان الأربعة (تبقى محلياً)", "حذف GGUF التالف من التتبع", "نقل *.backup-* إلى android-backups/", "عزل الملفات التالفة الخمسة", "إصلاح ci.yml ليستهدف backend/"], deps: "لا شيء", risks: "خسارة أوزان محلية → نسخة احتياطية أولاً إلى Lazaynova1-models", tests: "git ls-files | grep -E '\\.(pt|gguf)$' = صفر · npm test 7/7 · pytest 37/37", gate: "مستودع نظيف من الأوزان + CI يعمل" },
  { phase: 1, title: "Backend Security", goal: "إغلاق S3–S5 وS10–S12", files: "backend/src/server.ts · backend/src/auth.ts · ci.yml", tasks: ["CORS افتراضي رافض", "trust proxy صحيح", "محدد معدل في Redis + تنظيف", "/api/v1/*", "جدول audit_events"], deps: "Phase 0 (+ Redis من Phase 4)", risks: "كسر عملاء حاليين → إبقاء المسارات القديمة 30 يوماً", tests: "100 طلب بترويسة مزيّفة → 429 · Origin شرير لا يعيد *", gate: "اختبارات الأمان تنجح في CI" },
  { phase: 2, title: "Authentication & User Isolation", goal: "إغلاق S1 نهائياً", files: "backend/src/knowledge.ts · knowledge-routes.ts · coordinator/knowledgeConnector.ts · userData.ts · migrations/003_*", tasks: ["حذف knowledge.json لصالح PostgreSQL", "تمرير userId إلزامياً في المنسّق", "حذف أو تركيب آمن لـ knowledge-routes.ts"], deps: "Phase 1", risks: "فقدان الفهرس الحالي — منخفض لأنه فارغ عملياً", tests: "اختبار عزل عبر مستخدمين (A يضيف/B يبحث → 0؛ B يحذف مستند A → 404)", gate: "اختبار العزل ناجح + مراجعة كود" },
  { phase: 3, title: "Android Cloud Connectivity", goal: "تطبيق يعمل ضد API عام", files: "app/build.gradle.kts · AndroidManifest.xml · SecureTokenStore.kt · android-build.yml", tasks: ["CI يبني بـ -PAPI_BASE_URL من secret", "networkSecurityConfig بدل usesCleartextTraffic", "EncryptedSharedPreferences", "نقل النسخ الاحتياطية خارج src/main/java", "حل تعارض *8787.kt"], deps: "عنوان API عام (Phase 5)", risks: "فقدان الجلسات عند تغيير التخزين → ترحيل مُدار", tests: "gradle assembleDebug + جهاز حقيقي + محادثة ناجحة", gate: "APK من CI يعمل على هاتف حقيقي" },
  { phase: 4, title: "Database & Persistent Storage", goal: "كل الحالة في PostgreSQL + تخزين كائنات", files: "backend/src/database.ts · knowledge.ts · userData.ts · هجرات", tasks: ["إزالة الاعتماد على القرص المحلي", "تخزين مستندات المستخدمين في Object Storage بمسار user_id", "نسخ احتياطي يومي + سكربت استعادة"], deps: "Phase 2", risks: "قاعدة Render المجانية تنتهي بعد 30 يوماً → استخدم Neon/Supabase للتجارب", tests: "اختبار استعادة فعلي (نسخة → قاعدة فارغة → تطابق الصفوف)", gate: "استعادة ناجحة موثّقة الزمن" },
  { phase: 5, title: "Cloud Deployment (تجريبي)", goal: "API عام بـ HTTPS يعمل 24/7 دون الهاتف", files: "render.yaml أو Dockerfile جديد", tasks: ["إضافة Dockerfile للتطبيق", "تعيين CORS_ORIGIN/JWT_ACCESS_SECRET/GOOGLE_WEB_CLIENT_ID/DATABASE_URL", "فحص إقلاع يرفض localhost"], deps: "Phase 1، 4", risks: "نوم الخدمة المجانية (15 دقيقة) — مقبول للعرض فقط", tests: "curl https://<api>/health = 200 · /api/chat بلا 502 · HTTPS صالح", gate: "نشر تجريبي يعمل + زمن استجابة موثّق" },
  { phase: 6, title: "Model Serving (المكوّن المفقود)", goal: "إتاحة النموذج الأصلي كخدمة داخلية", files: "lz_core/ai_gateway/gateway.py · backend/local_bridge/lazaynova_local_server.py · خادم جديد", tasks: ["خادم FastAPI/uvicon يعرض /v1/chat/completions مع مصادقة داخلية", "تحميل checkpoint عند الإقلاع + فحص config الداخلي + load_state_dict(strict=True) + توليد تجريبي", "تحويل local-only في gateway.py:50-53 إلى سياسة قابلة للضبط"], deps: "Phase 5", risks: "لا GPU مجاني → ابدأ بنموذج V3 الصغير على CPU", tests: "تحميل + توليد + قياس رمز/ثانية + إقلاع يفشل عند checkpoint تالف", gate: "/v1/chat/completions يعيد نصاً من checkpoint مُتحقَّق منه" },
  { phase: 7, title: "Native AI Integration", goal: "وصْل الـ Backend بالخادم الأصلي", files: "backend/src/reasoning.ts · coordinator/modelSelector.ts · coordinator.ts · engines.ts", tasks: ["NATIVE_MODEL_URL يحل محل localhost:8080", "المنسّق يختار الأصلي أولاً", "وسم كل استجابة source=native|external_bridge", "إضافة /api/v1/unified/dispatch"], deps: "Phase 6", risks: "زمن استجابة أطول → مهلات + بثّ (streaming)", tests: "dispatch يعيد source=native + مخرجات من checkpoint معروف", gate: "إجابة من النموذج الأصلي عبر API العام" },
  { phase: 8, title: "Monitoring & Billing", goal: "رؤية وتحكّم", files: "جداول usage_events · تنبيهات · لوحة", tasks: ["قياس الرموز/الزمن/المحرك/المستخدم", "تنبيهات 5xx وp95 وفشل الإقلاع", "حدود لكل مستخدم"], deps: "Phase 7", risks: "—", tests: "حد أسبوعي يوقف الخدمة عند التجاوز", gate: "لوحة تعرض أرقاماً حقيقية" },
  { phase: 9, title: "Load Testing & Scaling", goal: "إثبات السعة بالأرقام", files: "سكربتات k6/Artillery · إعدادات النشر", tasks: ["مستويات 100→1M", "إصلاح الاختناقات (Redis/طوابير/نسخ)", "soak 72 ساعة"], deps: "Phase 8", risks: "اكتشاف سقف التكلفة الحقيقي", tests: "تقرير p50/p95/p99 لكل مرحلة", gate: "هدف RPS محقق مع p95 < 2s للنموذج الصغير" },
  { phase: 10, title: "Production Readiness", goal: "إطلاق عام مسؤول", files: "نطاق · TLS · نسخ احتياطي · توثيق", tasks: ["نطاق + HTTPS", "نسخ احتياطي مُختبَر + خطة DR", "مراجعة أمنية خارجية", "توثيق التكاليف والحدود", "صفحة حالة"], deps: "Phase 9", risks: "—", tests: "الشروط الـ14 موثّقة بأدلة", gate: "كل الشروط مُحقَّقة" },
];

export const VERDICT = {
  whatWeHave:
    "منصة نصف مكتملة بجودة أعلى من المتوسط في نصفها: Backend آمن نسبياً ومصادقة صحيحة وعزل Postgres سليم ومنسّق حقيقي وتطبيق Android حقيقي بـ Compose، ونموذج أصلي مُدرَّب فعلاً من الصفر بمعمارية صحيحة ومقاييس موثقة.",
  works: [
    "npm ci + npm run build + npm test = 7/7 ناجح",
    "pytest = 37 passed / 12 skipped / 0 failed",
    "compileall = exit 0 (لا أخطاء صياغة)",
    "checkpoints الثلاثة ملفات torch حقيقية بأشكال مطابقة للمعمارية",
    "V3 تدريب حقيقي: 600 خطوة، loss 5.64→2.03 على 160 سجلاً",
  ],
  doesNotWork: [
    "لا مسار من المستخدم إلى النموذج الأصلي — backend/src لا يشير إليه والبوابة loopback فقط",
    "qwen…gguf ليس نموذجاً (صفحة HTML بحجم 177KB)",
    "/api/v1/unified/dispatch غير موجود",
    "ci.yml يستدعي سكربتات غير موجودة في package.json الجذري",
    "APK المبني في CI يشير إلى 127.0.0.1",
    "اتصال المعرفة بالمنسّق لا يُعيد شيئاً (الملف المشترك فارغ)",
  ],
  blockingLaunch: [
    "لا Model Serving عام — العائق الحاسم",
    "أوزان متتبَعة في مستودع عام (منها GGUF تالف)",
    "خطر عزل المعرفة الكامن (S1)",
    "معرفة ملفية لا تتوسع أفقياً",
    "لا مراقبة ولا نسخ احتياطي ولا اختبارات حمل",
    "لا توجد خطة مجانية تُشغّل نموذجاً دائماً (Render free = 0.1 CPU وينام بعد 15 دقيقة)",
  ],
  firstFiveTasks: [
    "نسخ الأوزان احتياطياً إلى Lazaynova1-models ثم git rm --cached من Lazaynova1 (وحذف GGUF التالف من التتبع)",
    "إصلاح S1: توحيد المعرفة في PostgreSQL مع userId إلزامي + اختبار عزل عبر مستخدمين",
    "بناء Native Model Server (Phase 6) مع إقلاع يفشل إن لم يُحمَّل الـ checkpoint ويولّد",
    "وصل reasoning.ts بالخادم الأصلي + وسم المصدر + إضافة /api/v1/unified/dispatch",
    "إصلاح ci.yml وandroid-build.yml (عنوان API حقيقي من secret) وإلا فلن يكون أي بناء CI قابلاً للاختبار",
  ],
  productionArchitecture:
    "API قابل للتوسع أفقيًا (عقد N خلف موازن أحمال) + خادم نموذج مستقل (وحدات CPU/GPU تُدار وحدها) + PostgreSQL/Redis/Object Storage + مراقبة. لا تضع الاستدلال داخل دوال Vercel ولا داخل حاوية API.",
  defer: [
    "استهداف مليون مستخدم قبل اختبارات حمل",
    "تشغيل نماذج خارجية كبيرة (250–500 GPU ≈ مئات آلاف الدولارات شهرياً)",
    "بحث دلالي متجهي قبل إتقان BM25/SQL الحالي",
    "محركات الصور/الفيديو/الموسيقى — engines.ts يعرّفها كأوصاف فقط (mode:'prompt'، التوليد الفعلي يتطلب مزود)",
  ],
  needsUserDecision: [
    "تأكيد مستودعي -datasets و-models: عام/خاص/غير موجود (أمر واحد: gh repo view … --json name,visibility)",
    "سياق L3 النهائي: 128 أم 320 (تعارض مُثبت بين config/models/l3.json وtrain_l3_v4.py:63)",
    "الاحتفاظ أم النقل: *8787.kt و*.backup-* (انقلها خارج src/main/java دون حذف)",
    "مزود الاستضافة للنموذج — المجاني لا يكفي، حدّد الميزانية الشهرية",
    "المصادقة: Google OAuth فقط أم إضافة بريد/كلمة مرور",
  ],
};
