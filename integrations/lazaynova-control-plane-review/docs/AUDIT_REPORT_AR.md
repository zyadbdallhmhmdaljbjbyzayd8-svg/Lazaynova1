# LAZAYNOVA AI — التقرير الهندسي الشامل (Master Audit)

> **نوع العمل:** Read-Only Audit كامل. لم يتم تعديل أي ملف في مستودعاتك، ولا حذف، ولا `git reset/clean/checkout`، ولا commit/push، ولا نشر، ولا لمس أي checkpoint، ولا بدء تدريب.
> **تاريخ الفحص:** 2026-11-30 · **المنهجية:** استنساخ للقراءة فقط + `git ls-remote`/`git show` + GitHub API مجهول + تشغيل اختبارات على نسخة معزولة في `/tmp`.
> **مصدر الأدلة:** كل استنتاج مرفق بمسار الملف ورقم السطر، ودرجة ثقة.

**مفتاح التسميات المستخدمة في هذا التقرير:**

| الوسم | المعنى |
|---|---|
| `FACT` | حقيقة مثبتة بقراءة ملف أو تنفيذ أمر ورؤية نتيجته |
| `OBSERVATION` | ملاحظة مستنتجة من الكود |
| `ASSUMPTION` | افتراض يحتاج تأكيداً |
| `RECOMMENDATION` | توصية هندسية |
| `NOT VERIFIED` | لم يُختبر في هذه الجلسة (ولا يُدّعى نجاحه) |

---

## القسم الأول: Executive Summary

LAZAYNOVA AI **ليست منصة واحدة، بل نصفان منفصلان يعمل كل منهما في عزلة عن الآخر**:

| النصف | ما يحتويه | هل يعمل؟ |
|---|---|---|
| **النصف A — Python الأصلي** | نموذج L3 حقيقي (Transformer مكتوب من الصفر)، مُدرَّب فعلاً، tokenizer بايتي، محرّك توليد مقيد بـ UTF-8، بوابة داخلية `InternalAIGateway` تُحمّل الـ checkpoint وتولّد | `FACT` نعم — لكن **لا يوجد خادم عام يعرضه** (يرتبط بـ `127.0.0.1` فقط) |
| **النصف B — Node/Express** | مصادقة Google OAuth + JWT، PostgreSQL، 13 مسار API محمية، منسّق (coordinator) حقيقي، تطبيق Android بـ Jetpack Compose | `FACT` نعم — لكن **لا يستدعي النموذج الأصلي إطلاقاً**؛ الذكاء يأتي من مزوّد خارجي أو من `localhost:8080` |

**النتيجة الجوهرية:** المنصة اليوم **لا تستطيع تقديم إجابة من نموذج LAZAYNOVA الأصلي لأي مستخدم عبر الإنترنت**. السبب ليس ضعف النموذج، بل **غياب حلقة الوصل**: لا يوجد Model Server عام، والـ Backend لا يستدعيه.

**ما هو مثبت العمل (شغّلته فعلياً):**
- `backend`: `npm ci` (127 حزمة) → `npm run build` exit 0 → `npm test` **7 ناجح / 0 فاشل**. `FACT`
- `tests/` (Python): **37 ناجح، 12 متخطى، 0 فاشل** (بعد تثبيت `backend/node_modules`). `FACT`
- `python3 -m compileall` على كل ملفات Python: **exit 0** (لا أخطاء صياغة). `FACT`
- الـ checkpoints الثلاثة ملفات torch **حقيقية** بأشكال مطابقة للمعمارية المعلنة، وبها مقاييس تدريب فعلية. `FACT`

**ما هو مثبت عدم عمله:**
- `native_ai/models/qwen2.5-1.5b-q4.gguf` هو **صفحة HTML بحجم 177KB وليس نموذجاً**. `FACT` (ترويسة `<!doctype html>`)
- `native_ai/checkpoints/l3_checkpoint_v4.pt` **غير موجود** → مدرّب V4 (سياق 320) لم يُنتج checkpoint قط. `FACT`
- `backend/src` يحتوي **صفر** استدعاءً للنموذج الأصلي (تحقق: `git grep` على `backend/src`). `FACT`
- `inference/generate.py` يحتوي **صفر** `torch.load` و**صفر** `load_state_dict` → لا يستطيع تحميل checkpoint بنفسه (التحميل موجود في `gateway.py` فقط). `FACT`

**ما يمنع الإطلاق العام (5 عوائق):**
1. لا يوجد Model Serving عام (البوابة مرتبطة بـ loopback).
2. `main` العام يحتوي أوزاناً في Git، منها ملف GGUF تالف.
3. `knowledge.json` مخزن مشترك **بلا حقل مالك** → خطر تسريب بين المستخدمين (كامن حالياً).
4. تخزين المعرفة ملفي وليس في PostgreSQL → غير قابل للتوسع الأفقي.
5. بناء Android في CI يثبّت `127.0.0.1` كعنوان API.

---

## القسم الثاني: Project Inventory

### 2.1 المستودعات الثلاثة

| المستودع | الحالة | الدليل |
|---|---|---|
| `Lazaynova1` | **عام (Public)، موجود** | GitHub API: `http=200`, `private: false` |
| `Lazaynova1-datasets` | **غير قابل للتأكيد** | `http=404` + `git ls-remote` يطلب بيانات اعتماد |
| `Lazaynova1-models` | **غير قابل للتأكيد** | `http=404` + نفس الخطأ |

> **توضيح حاسم:** GitHub يعيد `404` للمستودع **الخاص** وللـ**غير موجود** بالتساوي (لمنع تسريب وجوده). لذلك لا أستطيع التمييز مجهولاً.
> `OBSERVATION`: ملف `docs/LAZAYNOVA_MASTER_PROGRESS_AR.md` (سطر 10) يسجّل `[VERIFIED] تأكيد وجود مستودع Lazaynova1-datasets` → **المرجح أنه خاص (Private)**. لكن `Lazaynova1-models` لم يُذكر في السجل → مرجح أنه **غير موجود بعد**.
> **المطلوب منك (أمر واحد):** `gh repo view zyadbdallhmhmdaljbjbyzayd8-svg/Lazaynova1-datasets --json name,visibility,defaultBranchRef` ومثله لـ models.

### 2.2 `Lazaynova1` — البيانات الوصفية `FACT`
```
public: true · default_branch: main · size: 7704 KiB (~7.52 MiB)
created: 2026-10-21 · pushed: 2026-11-30T17:33:20Z · license: GPL-3.0
language: Python · open_issues: 2 · fork: false · archived: false
```

### 2.3 الفروع (8) — `FACT`
| الفرع | آخر commit | التاريخ | أمام main | خلف main |
|---|---|---|---|---|
| `main` | `d713102` | 2026-11-28 | — | — |
| **`fix/l3-dataset-preflight`** | **`1ae22f6`** | **2026-11-30** | **12** | **0** |
| `render-deploy` | `04e0451` | 2026-11-25 | 2 | 18 |
| `android/chat-viewmodel` | `8055864` | 2026-11-15 | 17 | 37 |
| `codex/lazaynova-migration` | `4105c2d` | 2026-11-03 | 23 | 31 |
| `feat/private-storage-jwt` | `58ed8df` | 2026-10-29 | 20 | 37 |
| `feat/internal-ai-gateway` | `6cc7c87` | 2026-10-26 | 10 | 37 |
| `feat/intent-router-orchestrator` | `f21e588` | 2026-10-26 | 12 | 37 |

**الاستنتاج:** `main` هو **سلف** لـ `fix/l3-dataset-preflight` (merge-base = `d713102`). أي أن فرع العمل هو **الأحدث والأكمل** (209 ملفاً مقابل 184). بقية الفروع متقادمة (31–37 commit خلف main) وتحتفظ بنسخ أقدم من `server.ts` و`gateway.py`.

### 2.4 المستودعات المحلية — `NOT VERIFIED`
`~/Lazaynova1-work`, `~/Lazaynova1`, `~/Lazaynova1-render-deploy`, `~/Lazaynova-repo`, `~/zayed-code-ai` **غير موجودة على هذا المضيف** (تحقق: `ls` + `find / -maxdepth 4`). هذه بيئة خادم وليست هاتفك؛ لذلك **لم أفحص تغييراتك المحلية غير المرفوعة**. أفحصها من Termux بـ:
```bash
for d in ~/Lazaynova1-work ~/Lazaynova1 ~/Lazaynova1-render-deploy ~/Lazaynova-repo ~/zayed-code-ai; do
  [ -d "$d" ] && printf "%s -> %s | branch=%s | dirty=%s\n" "$d" \
    "$(git -C "$d" rev-parse --short HEAD)" "$(git -C "$d" branch --show-current)" \
    "$(git -C "$d" status --porcelain | wc -l)"
done
```

### 2.5 خريطة المجلدات (فرع `fix/l3-dataset-preflight`, 209 ملفات)
```
native_ai/   39  ← التدريب والبيانات والفهرسة (Python)
backend/     39  ← Express API + coordinator + migrations
app/         28  ← Android (Kotlin/Compose)
tests/        9  ← اختبارات Python (+9 ملفات readiness أضيفت في هذا الفرع)
model/        6  ← حزمة lzcore (نموذج/مدرّب/tokenizer)
knowledge_core/ 5 ← evolution_core + SQLite
cloud/       5   ← Cloudflare Worker
modules/     4   ← native_models/l3 + ai_engine + memory (JS)
lz_core/     3   ← ai_gateway (Python) + resource_manager
inference/   2   ← generate.py (+ نسخة .bak)
```

---

## القسم الثامن مسبقاً — Cloud Readiness (مختصر، التفصيل في قسمه)

| المكوّن المطلوب | موجود؟ | الدليل |
|---|---|---|
| Public API | جزئي | `render.yaml` موجود لكن غير منشور/غير مُتحقَّق |
| Persistent compute | **لا** | `render.yaml` يستخدم `plan: free` |
| Model serving | **لا** | لا يوجد خادم نموذج عام |
| Database | جزئي | PostgreSQL في الهجرات؛ **المعرفة ملف JSON** |
| Object storage | مخطط فقط | `docker-compose.yml` فيه MinIO (محلي فقط) |
| Domain / HTTPS | **لا** | لا ذكر لنطاق في أي ملف نشر |
| Load balancing / Autoscaling | **لا** | — |
| Queue system | **لا** | لا طوابير |
| Monitoring / Alerting | **لا** | لا Sentry/Prometheus/Grafana |
| Logging | بدائي | `console`/`logging` أساسي فقط |
| Backups / DR | **لا** | لا سكربت نسخ احتياطي |

---

## القسم الرابع: Feature Status

| الميزة | موجودة | منفّذة | مختبرة | جاهزة للإنتاج | الدليل |
|---|---|---|---|---|---|
| نموذج L3 (معمارية) | ✅ | ✅ | ✅ | ❌ | `modules/native_models/l3/model.py:54` + اختبارات pass |
| Tokenizer بايتي 260 | ✅ | ✅ | ✅ | ✅ | `tokenizer.py` + `37 passed` |
| تدريب من الصفر | ✅ | ✅ | ✅ | ❌ | `train_l3_v3.py` → V3: 600 خطوة، loss 5.64→2.03 |
| checkpoint ذري + رفض الكتابة فوق | ✅ | ✅ | ⚠️ | ✅ | `train_l3_v4.py:316-354` |
| Resume training | ❌ | — | — | — | لا `--resume` في V4 (موجود في `lzcore/train_cli.py:26`) |
| استدلال/توليد | ✅ | ✅ | ⚠️ | ❌ | `UTF8ConstrainedGenerator` في `generate.py:606` |
| **تحميل checkpoint للاستدلال** | ⚠️ | جزئي | ❌ | ❌ | موجود في `gateway.py:113,184` فقط |
| بوابة ذكاء داخلية | ✅ | ✅ | ⚠️ | ❌ | `gateway.py:38` لكن **loopback فقط** |
| خادم HTTP للنموذج | ✅ | ✅ | ❌ | ❌ | `local_bridge/...py:63` → `127.0.0.1:8788` |
| Backend API | ✅ | ✅ | ✅ | ⚠️ | 13 مساراً، 7 اختبارات ناجحة |
| مصادقة Google OAuth | ✅ | ✅ | ⚠️ | ⚠️ | `auth.ts:81-114` (تحتاج `GOOGLE_WEB_CLIENT_ID`) |
| JWT + Refresh | ✅ | ✅ | ⚠️ | ✅ | `auth.ts:24-50` |
| مصادقة بريد/كلمة مرور | ❌ | — | — | — | لا يوجد (Google فقط) |
| منسّق الطلبات | ✅ | ✅ | ✅ | ⚠️ | `coordinator.ts` 154 سطراً + اختبارات |
| قاعدة معرفة لكل مستخدم | ⚠️ | جزئي | ❌ | ❌ | جدول Postgres معزول + ملف JSON **غير معزول** |
| Android Compose | ✅ | ✅ | ❌ | ❌ | Compose BOM 2024.12.01، ~191KB Kotlin |
| Android → Backend | ✅ | ✅ | ❌ | ❌ | Bearer يُرسل، لكن العنوان الافتراضي `10.0.2.2` |
| CI/CD | ⚠️ | جزئي | ⚠️ | ❌ | 4 workflows؛ `ci.yml` يستدعي سكربتات غير موجودة |
| Docker | ⚠️ | جزئي | ❌ | ❌ | compose فيه **الخدمات فقط، بلا Dockerfile للتطبيق** |
| نشر Render | ⚠️ | مخطط | ❌ | ❌ | `render.yaml` بخطة free |
| نشر Vercel | ❌ | — | — | — | لا `vercel.json` في المستودع |
| `/api/v1/unified/dispatch` | ❌ | — | — | — | **غير موجود** في Express |
| قياس الاستهلاك/الفوترة | ❌ | — | — | — | لا جداول استخدام |
| مراقبة/تنبيهات | ❌ | — | — | — | — |
| Rate limiting | ✅ | ✅ | ⚠️ | ⚠️ | في الذاكرة، لكل عملية |

---

## القسم الخامس: AI Models Audit

### 5.1 تصنيف النماذج (كما طُلب)

| # | الأصل | الملف | التصنيف | الدليل |
|---|---|---|---|---|
| 1 | L3 V1 | `native_ai/models/l3_checkpoint.pt` (3,813,829 B) | **نموذج أصلي مُدرَّب من الصفر — غير صالح للاستخدام** | `steps=5`, `loss_first=5.6519`, `loss_last=5.2062`, `elapsed=0.987s` |
| 2 | L3 V2 | `native_ai/checkpoints/l3_checkpoint_v2.pt` (1,272,295 B) | **أصلي — غير مُتحقَّق** | `NOT VERIFIED` (لم أُشِرّحه) |
| 3 | L3 V3 | `native_ai/checkpoints/l3_checkpoint_v3.pt` (1,277,095 B) | **أصلي — تدريب حقيقي صغير** | `steps=600`, `batch_size=1`, `lr=3e-4`, `dataset_records=160`, `elapsed=114.6s`, loss `5.6429→2.03` |
| 4 | Qwen خارجي | `native_ai/models/qwen2.5-1.5b-q4.gguf` (177,041 B) | **ملف تالف — ليس نموذجاً** | الترويسة `<!doctype html>` = صفحة خطأ محفوظة |
| 5 | L3 V4 | `native_ai/checkpoints/l3_checkpoint_v4.pt` | **غير موجود** | `git ls-tree` لا يجده |
| 6 | lzcore | `model/lzcore/*` (vocab 512 افتراضياً) | **نموذج تجريبي منفصل** | `train_cli.py:20` `--vocab-size 512` ≠ 260 |

### 5.2 لماذا V1 "غير صالح" رغم أنه checkpoint حقيقي
`ln(260) = 5.5613`. خسارة البداية `5.6519` تعني توزيعاً شبه موحّد (عشوائي). بعد **5 خطوات فقط في أقل من ثانية** وصلت إلى `5.2062` — أي لم تتعدَّ عتبة العشوائية بهامش يُذكر. **هذا اختبار دخان (smoke test) وليس تدريباً.**

### 5.3 لماذا V3 "حقيقي لكنه صغير"
600 خطوة × batch 1 = **600 مثال** فقط، على **160 سجلاً**. الخسارة انخفضت من 5.64 إلى ~2.03–2.74 مع تذبذب واضح (آخر القيم: 2.087, 2.738, 2.247, 2.243, 2.130, 2.034). النموذج 1.28MB ≈ **~330K معامل**. `OBSERVATION`: يصلح لإثبات أن الحلقة تعمل، **لا يصلح كمساعد ذكي**.

### 5.4 توافق checkpoint ↔ معمارية ← **مُتحقَّق** `FACT`
من تشريح `data.pkl` في V1:
```
vocab_size=260 · d_model=128 · n_heads=4 · n_layers=2 · ff_dim=256 · context_length=128
tokenizer=native_utf8_byte · pad/bos/eos · precision=float32 · device=cpu
external_weights=False · external_ai_apis=False · trained_from_scratch=True · seed=42
model_state_dict + optimizer_state_dict موجودان
```
وأحجام المصفوفات في الملف: `33280 = 260×128` (token_embedding)، `49152 = 3×128×128` (qkv)، `32768 = 256×128` (ff) ← **مطابقة تامة** لـ `config/models/l3.json` و`model.py:62-69`.
كما أن `language_head.weight` مرتبط بـ`token_embedding.weight` (tied) في `model.py:69` — وهو ما يفسّر غياب مصفوفة مستقلة للرأس.

### 5.5 عدم توافق مُثبت `FACT`
| البند | القيمة في `config/models/l3.json` | في `train_l3_v4.py` | الأثر |
|---|---|---|---|
| context_length | 128 | **320** (سطر 63) | checkpoint مُدرَّب على 320 لن يُحمَّل على نموذج بمواضع 128 |

`RECOMMENDATION`: الاعتماد على `config` **المخزّن داخل الـ checkpoint** عند التحميل (كما يفعل `gateway.py`)، لا على ملف الإعدادات.

### 5.6 ما لم أتحقق منه `NOT VERIFIED`
- تحميل أي checkpoint عبر torch فعلياً (لا torch على هذا المضيف).
- جودة الإجابات (perplexity على مجموعة تحقق مستقلة، تقييم بشري).
- سلامة V2.
- أن `gateway.py` يُنتج نصاً مفهوماً من V3.

---

## القسم السادس: Backend Audit

### 6.1 ما هو صحيح ومُتحقَّق `FACT` ✅
| الضابط | الدليل |
|---|---|
| **كل** المسارات محمية بـ `requireAuth` | `server.ts:141,150,165,178,189,302,311,335,344,363,377` |
| الهوية من الجلسة لا من body | `server.ts:109-110` → `res.locals.userId`، والمُضبط في `auth.ts:74` |
| `/api/chat` يتطلب تسجيل الدخول | `server.ts:189` |
| حذف المعرفة مقيّد بالمالك | `userData.ts:230-238` → `WHERE id=$1 AND user_id=$2` |
| كل استعلامات المعرفة مقيّدة | `userData.ts:208,222` → `WHERE user_id = $1` |
| JWT بخوارزمية مثبّتة | `auth.ts:65-67` → `algorithms: ["HS256"]` (يمنع هجوم تبديل الخوارزمية) |
| فشل مغلق عند غياب الإعدادات | `auth.ts:17-19` → `throw` إن غاب clientId أو كان السر < 32 حرفاً |
| صلاحية الوصول 15 دقيقة | `auth.ts:31` |
| Refresh token عشوائي 48 بايت ومُجزّأ sha256 | `auth.ts:36` + `auth.ts:10-11,44-49` |
| استعلامات مُعامَلة (لا حقن SQL) | كل الاستعلامات `$1,$2,$3` |
| `helmet()` + حد جسم 1MB + إخفاء `x-powered-by` | `server.ts:93,100,92` |
| تحقق Google ID token بـ `audience` + `email_verified` | `auth.ts:100-114` |

### 6.2 ما هو غير موجود `FACT` ❌
- **`POST /api/v1/unified/dispatch`** — `git grep "unified/dispatch"` = **صفر نتائج**.
- **توسيع إصدارات API** — المسارات `/api/chat` لا `/api/v1/chat`.
- **تسجيل تدقيق (audit trail) دائم** — `auditLogger.ts` = 20 سطراً فقط (في الذاكرة).
- **قياس الاستهلاك** — لا جداول `usage`/`metering`.
- **طوابير مهام** — لا BullMQ/Redis queue.
- **Dockerfile للتطبيق** — `docker-compose.yml` يعرّف postgres/redis/minio **فقط**.

### 6.3 المنسّق (Coordinator): حقيقي أم هيكل؟ `OBSERVATION`
| الملف | الأسطر | التقييم |
|---|---|---|
| `taskDispatcher.ts` | 194 | **حقيقي** — توزيع مهام فعلي |
| `coordinator.ts` | 154 | **حقيقي** — خط أنابيب كامل |
| `requestAnalyzer.ts` | 85 | حقيقي |
| `contextManager.ts` | 56 | حقيقي |
| `toolRegistry.ts` | 55 | حقيقي |
| `intentRouter.ts` | 32 | **رفيع** (قواعد مطابقة بسيطة) |
| `modelSelector.ts` | 30 | **رفيع** — يعتمد على حقل اختياري `checkpoint_exists?` |
| `resultValidator.ts` | 25 | **شكلي** — لا تحقق دلالي |
| `auditLogger.ts` | 20 | **شكلي** |
| `knowledgeConnector.ts` | 19 | **رفيع + غير معزول** (انظر 6.4) |

`FACT`: `npm test` يشغّل اختبارات المنسّق والـ orchestrator وتنجح (7/7)، منها "runs planner, specialist, and reviewer in order".

### 6.4 **الخطر الأعلى: مخزنان متوازيان للمعرفة** `FACT`
```
المخزن 1: PostgreSQL  knowledge_documents   ← فيه user_id، معزول بشكل صحيح ✅
المخزن 2: data/knowledge.json (ملف واحد مشترك) ← KnowledgeChunk بلا حقل مالك ❌
```
- `knowledge.ts:5-13`: نوع `KnowledgeChunk = {id, documentId, title, source, text, terms, createdAt}` — **لا userId**.
- `knowledge.ts:179-198`: `searchKnowledge(query, limit)` — **لا معامل مستخدم**.
- `knowledge.ts:199-229`: `listKnowledge()` — **لا معامل مستخدم**.
- `knowledge.ts:230-245`: `deleteKnowledgeDocument(documentId)` — **لا تحقق ملكية**.
- `coordinator/knowledgeConnector.ts:1,12` يستدعي `searchKnowledge` **غير المعزول** → مسار المحادثة `/api/chat` → `coordinatorService.execute` → `KnowledgeConnector` يقرأ من الملف المشترك.

**تقييم الخطر:**
- `FACT`: `knowledge-routes.ts` **غير مُركَّب (mounted)** في `server.ts` (بحث = صفر نتائج) → المسار HTTP غير المعزول **غير قابل للوصول حالياً**.
- `FACT`: `indexDocument` (الكاتب الوحيد للملف) يُستدعى فقط من `knowledge-routes.ts` + `knowledge.test.ts`، و`data/knowledge.json` غير موجود في المستودع → **الملف فارغ عملياً**.
- **الخطر كامن (Latent) وليس مُفعَّلاً**: أي شخص يركّب `knowledge-routes.ts` مستقبلاً يحوّله فوراً إلى (أ) تسريب مستندات بين المستخدمين، و(ب) حذف أي مستند بأي معرّف.
- **أثر جانبي مُثبت**: اتصال المعرفة بالمنسّق **لا يُعيد شيئاً** حالياً → ميزة "محادثة مدعومة بمعرفة المستخدم" **غير فعّالة عملياً**.

### 6.5 من أين يأتي الذكاء فعلاً؟ `FACT`
| المسار | الدليل |
|---|---|
| `reasoning.ts:26` | `LOCAL_LLM_BASE_URL \|\| "http://127.0.0.1:8080/v1"` ← **localhost** |
| `reasoning.ts:29` | `LOCAL_LLM_MODEL \|\| "local-model"` |
| `reasoning.ts:85` | `fetch(...)` إلى ذلك العنوان |
| `server.ts.backup-20261022-152433:47-58` | `AI_BASE_URL/AI_API_KEY/AI_MODEL` → `/chat/completions` (مزوّد خارجي متوافق OpenAI) |
| `cloud/worker/wrangler.toml` | `AI_BASE_URL = "https://api.example.com/v1"` ← **قيمة placeholder** |

`OBSERVATION`: لا يوجد أي مسار كود في `backend/src` يشير إلى النموذج الأصلي. `coordinator.ts:85` **تعليق فقط**، و`modelSelector.ts:5` **حقل اختياري**. **النموذج الأصلي غير موصول بالمنصة.**

### 6.6 خادم الجسر المحلي `FACT`
`backend/local_bridge/lazaynova_local_server.py` (65 سطراً):
- سطر 63: `host,port="127.0.0.1",8788` ← **loopback فقط**، غير قابل للوصول من الإنترنت.
- سطر 49-51: يستدعي `gateway.generate()` / `gateway.chat_completion()` → **هذا هو المسار الحقيقي الوحيد للنموذج الأصلي**.
- `grep` على `Authorization|token|api_key` = **صفر** → **لا مصادقة** (مقبول فقط لأنه loopback).
- `gateway.py:43,50-53`: البوابة نفسها ترفض أي endpoint ليس `http://127.0.0.1|localhost` → **سياسة "محلي فقط" مفروضة في الكود**.

---

## القسم السابع: Android Audit

### 7.1 التقنيات `FACT`
Jetpack Compose حقيقي: `compose-bom:2024.12.01`, `material3`, `activity-compose:1.9.3`, `lifecycle-viewmodel-compose:2.8.7`, `androidx.credentials` + Google ID لتسجيل الدخول.
`namespace = "com.lazaynova.app"`, `minSdk 26`, `targetSdk/compileSdk 34`, `versionName "0.1.0"`.
إجمالي Kotlin ≈ **191KB**.

| الملف | أسطر | Compose | مهلات الشبكة |
|---|---|---|---|
| `MainDashboardScreen.kt` | 275 | 50 | 0 |
| `AuthSession.kt` | 364 | 0 | 2 |
| `ChatRepository.kt` | 246 | 0 | 2 |
| `ChatViewModel.kt` | 225 | 0 | 0 |
| `AuthGate.kt` | 173 | 25 | 0 |
| `LazaynovaNavigationDrawer.kt` | 158 | 33 | 0 |
| `SecureTokenStore.kt` | 107 | 0 | 0 |
| `MessageComposer.kt` | 106 | 27 | 0 |
| `MainActivity.kt` | 51 | 5 | 0 |

### 7.2 ما هو صحيح ✅
- إرسال `Authorization: Bearer` في `ChatRepository.kt:63-64` و`AuthSession.kt:179-180` و`BackendApiClient8787.kt:41`.
- مهلات شبكة مضبوطة في `ChatRepository.kt` و`AuthSession.kt` (2 لكل منهما).
- عنوان API قابل للحقن عبر `-PAPI_BASE_URL` (`build.gradle.kts:15-16`).
- `README.md` يحذّر صراحةً من أن `10.0.2.2` للمحاكي فقط.

### 7.3 المشاكل `FACT`
| # | المشكلة | الدليل |
|---|---|---|
| A1 | **العنوان الافتراضي هو المحاكي** | `build.gradle.kts:15` → `?: "http://10.0.2.2:8787"` |
| A2 | **CI يبني APK بعنوان localhost** | `.github/workflows/android-build.yml:29` → `-PAPI_BASE_URL=http://127.0.0.1:8787` ← الـ APK المرفوع كـ artifact **لن يعمل على هاتف حقيقي** |
| A3 | **السماح بنص صريح (HTTP)** | `AndroidManifest.xml:5` → `android:usesCleartextTraffic="true"` ولا `networkSecurityConfig` |
| A4 | **`SecureTokenStore` ليس آمناً فعلياً** | `SecureTokenStore.kt:17-18` → `SharedPreferences` عادي بـ `MODE_PRIVATE`، **لا** `EncryptedSharedPreferences`/Keystore. الاسم يوحي بأكثر مما يحقق |
| A5 | **ملفات Kotlin مكررة داخل مصدر البناء** | `MainActivity.kt.backup-*` ×4، `ChatViewModel.kt.backup-*` ×2، `ChatRepository.kt.backup-*` ×2، و`*8787.kt` ×3 |
| A6 | **تعارض خطر في التصريحات** | وجود `ChatViewModel.kt` و`ChatViewModel8787.kt` في نفس الحزمة |
| A7 | RTL | `NOT VERIFIED` — لم أجد معالجة صريحة (`supportsRtl`/`layoutDirection`) في الملفات المفحوصة؛ Compose يعتمد على locale النظام |

`RECOMMENDATION`: A2 هو الأخطر عملياً — لأنه يجعل **كل بناء CI عديم القيمة** للاختبار على جهاز حقيقي.

---

## القسم الثامن: Cloud Readiness (تفصيلي)

### 8.1 ما هو موجود `FACT`
| الملف | ما يعرّفه | التقييم |
|---|---|---|
| `render.yaml` | web service، `runtime: node`، `plan: free`، `rootDir: backend`، `healthCheckPath: /health`، `DATABASE_URL sync:false` | مخطط سليم لكن **free** |
| `docker-compose.yml` | postgres:16 + redis:7 + minio | **محلي فقط**، بلا خدمة تطبيق وبلا Dockerfile |
| `cloud/worker/` | Cloudflare Worker وكيل لـ AI خارجي، `wrangler.toml` بقيم placeholder | **جسر خارجي**، ليس نموذجاً أصلياً، وغير مُهيّأ |
| `.github/workflows/` (4) | ci / android-build / native-l3-preflight / lazaynova-training-and-eval | انظر 8.2 |

### 8.2 أعطال CI المُثبتة `FACT`
| الـ workflow | العطل | الدليل |
|---|---|---|
| `ci.yml:28-30` | يشغّل `npm install && npm run build && npm run test` **في جذر المستودع**، و`package.json` الجذري **لا يحتوي أي scripts** | `package.json` = `{dependencies: {@neon/config, @neon/env}}` فقط → `npm run build` سيفشل بـ "Missing script" |
| `android-build.yml:29` | يبني بعنوان `127.0.0.1` | انظر A2 |
| `native-l3-preflight.yml:43-48` | يثبّت torch CPU ويشغّل pytest | **سليم** (164 سطراً) — هذا هو الـ workflow الوحيد الذي يختبر النموذج فعلاً |
| `lazaynova-training-and-eval.yml` | يشغّل pytest على اختبارات محددة | سليم |

### 8.3 حدود الاستضافة المجانية (2026) — `FACT` (من وثائق المنصات)
| المنصة | المجاني | النوم | التخزين الدائم | يناسب الاستدلال؟ |
|---|---|---|---|---|
| **Render** (web free) | 512MB RAM، **0.1 CPU**، 750 ساعة/شهر لكل workspace، 5GB نقل | **ينام بعد 15 دقيقة خمول**، إيقاظ ~دقيقة | **لا** (يفقد الملفات عند إعادة النشر، لا قرص) | **لا** — 0.1 CPU لا يشغّل LLM |
| **Render** (free Postgres) | 1GB | — | **تنتهي بعد 30 يوماً** ثم حذف بعد 14 يوماً | — |
| **Vercel** (Hobby) | استضافة ساكنة + serverless، 100GB نقل | لا ينام | — | **لا** — دوال بقصور 5 دقائق، والخطة Hobby **غير تجارية** |
| **Hugging Face** | مستودعات نماذج/بيانات، Spaces بـ CPU | Spaces المجانية تنام بعد خمول | مستودعات Hub دائمة | **تجريبي فقط** — لا SLA |
| **Cloudflare Workers** | حد CPU بالميلي ثانية | لا | R2 (محدود) | **لا** — لا استدلال طويل |
| Railway / Fly.io | لا خطة مجانية فعلية | — | — | — |

**الخلاصة الصريحة:** **لا توجد خطة مجانية موثوقة لتشغيل نموذج لغوي بشكل دائم.** Render free (0.1 CPU) صريح في وثائقه: *"لا تستخدمها لتطبيقات الإنتاج"*. لذلك:
- المجاني يصلح لـ: **واجهة الويب + بوابة API خفيفة + تجارب قصيرة**.
- المجاني **لا يصلح** لـ: تشغيل النموذج دائماً، أو قاعدة بيانات دائمة، أو خدمة تُستيقظ خلال ثانية.
- `RECOMMENDATION`: افصل **API** عن **Model Serving**؛ شغّل الأول مجاناً، والثاني على أصغر خادم مدفوع (أو حصري على جهاز المطور عبر نفق) إلى أن يثبت الطلب.

---

## القسم التاسع: Security Findings

| # | الخطورة | الموقع | المشكلة | سيناريو الاستغلال | الحل | اختبار الإصلاح |
|---|---|---|---|---|---|---|
| S1 | **HIGH** (كامن) | `knowledge.ts:5-13,179-245` + `coordinator/knowledgeConnector.ts:12` | مخزن معرفة مشترك **بلا حقل مالك**، ودوال بلا معامل مستخدم | تركيب `knowledge-routes.ts` لاحقاً → المستخدم أ يقرأ/يحذف مستندات المستخدم ب | إضافة `userId` لكل chunk + تمريره إلزامياً + حذف الملف المشترك لصالح PostgreSQL | اختبار عزل: أضف مستنداً كمستخدم A، ابحث كمستخدم B → يجب أن يعيد 0 |
| S2 | **HIGH** | `native_ai/models/qwen2.5-1.5b-q4.gguf` (على `main` العام) | ملف HTML مُعرَّض كنموذج + أوزان `.pt` في مستودع عام | تنزيل عام لأوزان المشروع، وادعاء كاذب بامتلاك جسر Qwen يعمل | `git rm --cached` للأوزان + رفعها إلى `Lazaynova1-models` (خاص) مع sha256 في بطاقة النموذج | `git ls-files \| grep -E '\.(pt\|gguf)$'` يجب أن يعيد صفراً |
| S3 | **MEDIUM** | `server.ts` → `parseAllowedOrigins()` (يُعيد `true` عند غياب `CORS_ORIGIN`) | CORS **يفتح الكل** افتراضياً | أي موقع يستدعي الـ API (المصادقة Bearer تحدّ من CSRF لكنها تسمح بإساءة استخدام النقاط العامة) | افتراضي = رفض؛ إلزام `CORS_ORIGIN` في الإنتاج | `curl -H 'Origin: https://evil.com' -i …` يجب ألا يعيد `access-control-allow-origin: *` |
| S4 | **MEDIUM** | `server.ts` → `createRateLimiter` (سطر 20: `new Map()`) | المحدد **في الذاكرة لكل عملية** وبلا تنظيف | (أ) خلف موازن أحمال → الحد يتضاعف بعدد النسخ، (ب) نمو غير محدود للـ Map | Redis `INCR`+`EXPIRE` أو مصدر مشترك + تنظيف دوري | 20 طلباً متوازياً عبر نسختين → يجب ألا يتجاوز المجموع الحد |
| S5 | **MEDIUM** | `server.ts` → المحدد يأخذ `x-forwarded-for` **أول قيمة** بلا `trust proxy` | **تحايل على تحديد المعدل** بتزوير الترويسة | `for i in …; curl -H "X-Forwarded-For: 1.2.3.$i" …` → تجاوز كامل | `app.set('trust proxy', 1)` وأخذ القفزة الموثوقة الأخيرة، أو مفتاح = userId للمسارات المحمية | 100 طلب بترويسات مزيّفة → يجب أن يُردّ 429 |
| S6 | **MEDIUM** | `reasoning.ts:26` + `gateway.py:43` + `local_bridge:63` | **ثلاث نقاط localhost** كافتراضي | على Render/Vercel يفشل كل طلب محادثة بـ 502 | متغيرات إلزامية + فحص إقلاع يرفض البدء بدونها | smoke test على النشر: `/api/chat` يجب ألا يعيد 502 |
| S7 | **MEDIUM** | `backend/local_bridge/lazaynova_local_server.py` | خادم HTTP للنموذج **بلا مصادقة** | مقبول الآن (loopback)، لكن أي تغيير إلى `0.0.0.0` يعرض النموذج للعامة | مصادقة بمفتاح مشترك + رفض غير المحلي افتراضياً | `curl` من خارج المضيف يجب أن يفشل |
| S8 | **MEDIUM** | `AndroidManifest.xml:5` | `usesCleartextTraffic="true"` | اعتراض التوكن على شبكة غير موثوقة | `networkSecurityConfig` يسمح بالنص الصريح **لعناوين التطوير فقط** | فحص Manifest في CI |
| S9 | **MEDIUM** | `SecureTokenStore.kt:17-18` | التوكن في `SharedPreferences` عادي | على جهاز مُتجذَّر أو عبر النسخ الاحتياطي | `EncryptedSharedPreferences` (AndroidX Security) + `allowBackup=false` | فحص أن الملف المشفّر غير قابل للقراءة النصية |
| S10 | **LOW** | `server.ts` | لا توسعة إصدارات (`/api/chat` لا `/api/v1/…`) | كسر التوافق عند أي تغيير | `/api/v1/…` مع إبقاء القديم فترة انتقال | — |
| S11 | **LOW** | `coordinator/auditLogger.ts` (20 سطراً) | سجل تدقيق في الذاكرة فقط | لا أثر دائم للأحداث الأمنية | جدول `audit_events` في PostgreSQL | استعلام بعد محاولة دخول فاشلة |
| S12 | **LOW** | `.github/workflows/ci.yml:28-30` | CI يستدعي سكربتات غير موجودة → **قد يمر صامتاً أو يفشل دائماً** | إحساس زائف بالحماية | `working-directory: backend` أو `workspaces` | فحص أن CI يفشل عند كسر متعمّد |
| S13 | **INFO** | `docker-compose.yml:7` | `POSTGRES_PASSWORD: ${POSTGRES_PASSWORD:-local_dev_only_change_me}` | مقبول محلياً | لا تُستخدم القيمة الافتراضية خارج التطوير | — |

### 9.1 ما هو **نظيف** `FACT` ✅
- **لا ملف `.env` متتبَّع** — `git ls-tree` يجد `backend/.env.example` فقط.
- **لا أسرار في الملفات المتتبعة** — فحص الأنماط (`ghp_`, `hf_`, `BEGIN PRIVATE KEY`) نظيف.
- **حقن SQL غير ممكن** — كل الاستعلامات مُعامَلة.
- **لا حذف عابر للمستخدمين** — `deleteKnowledgeDocumentForUser` يقيّد بـ `user_id`.
- **راجع `.gitignore`** على فرع العمل: يستثني `*.pt *.pth *.bin *.safetensors *.gguf *.ckpt` (أسطر 40-45) و`.env` في كل المستويات.

---

## القسم العاشر: Performance & Scalability

### 10.1 التعريفات (لتفادي الخلط)
| المصطلح | التعريف | النسبة المفترضة هنا |
|---|---|---|
| Registered | حساب منشأ | 100% |
| DAU | يستخدم الخدمة في يوم | **10%** من المسجَّلين `ASSUMPTION` |
| Concurrent | يطلب في نفس اللحظة | **5%** من DAU في الذروة `ASSUMPTION` |
| RPS | طلبات/ثانية | concurrent × (20 طلب/ساعة ÷ 3600) `ASSUMPTION` |

### 10.2 جدول المراحل `ASSUMPTION` (حسابات صريحة، لا ضمانات)
| المسجَّلون | DAU | Concurrent | **RPS** | ملاحظة |
|---|---|---|---|---|
| 100 | 10 | 1 | **0.006** | أي خادم واحد يكفي |
| 1,000 | 100 | 5 | **0.03** | خادم واحد + Postgres |
| 10,000 | 1,000 | 50 | **0.28** | خادمان + Redis + موازن |
| 100,000 | 10,000 | 500 | **2.8** | 4–8 خوادم API + **عنق زجاجة الاستدلال** |
| 1,000,000 | 100,000 | 5,000 | **27.8** | فيلم GPU + طوابير + تقسيم قاعدة البيانات |

### 10.3 عنق الزجاجة الحقيقي: الاستدلال `ASSUMPTION`
الـ API خفيف (Node يتحمل آلاف RPS). **الاستدلال هو القيد**:
- نموذج أصلي صغير (~330K معامل) على CPU: زمن استجابة صغير جداً (~عشرات الميلي ثانية) → يتحمل آلاف RPS على عقدة واحدة.
- **أي** نموذج لغوي خارجي بحجم 1.5B+ على CPU: 5–15 رمز/ثانية لكل طلب → طلب بـ 200 رمز إخراج ≈ 15–40 ثانية → **النواة الواحدة تخدم ~0.05 طلب/ثانية**.
  - 500 concurrent → ~100–250 نواة → **غير عملي اقتصادياً**.
  - على GPU واحد (24GB) مع خدمة استدلال مجمّعة (vLLM/مماثل): ~1000–3000 رمز/ثانية إجمالية → ~10–20 طلباً متزامناً لكل GPU.
  - 5,000 concurrent → **~250–500 GPU** ≈ تكلفة بمئات آلاف الدولارات شهرياً (تقدير: 300 × $1/ساعة × 730 ≈ $219K).
- **الاستنتاج:** الوصول لمليون مستخدم بالاعتماد على نموذج خارجي كبير **غير ممكن مالياً** بهذه البنية. المسار الواقعي: نموذج أصلي صغير/مُقطَّر على CPU، أو مزيج (توجيه بسيط للنموذج الصغير، والمهام الثقيلة بندوة/طابور).

### 10.4 قيود معمارية مُثبتة `FACT`
| القيد | الدليل | الأثر |
|---|---|---|
| المعرفة ملف JSON واحد | `knowledge.ts:18,27-61` | كل قراءة/كتابة = تحميل الملف كاملاً؛ **كتابة متزامنة = فقدان تحديثات** (لا أقفال)؛ كل نسخة لها ملف مختلف |
| معدل الإرسال في الذاكرة | `server.ts` `new Map()` | الحد يتضاعف مع كل نسخة |
| `refresh_sessions`/`knowledge_documents` في Postgres | الهجرات | ✅ قابل للتوسع |
| لا طوابير | — | الطلبات الثقيلة تحجب حدث Node |
| لا فهرسة متجهية | `knowledge.ts` (BM25/ILIKE) | بحث دلالي غير ممكن |

### 10.5 التكلفة التقديرية `ASSUMPTION`
| المرحلة | API | قاعدة البيانات | الاستدلال | **الإجمالي/شهر** |
|---|---|---|---|---|
| ≤1,000 | Render free / Starter $7 | Neon/Supabase free → $0–19 | جسر خارجي بالطلب (متغير) | **~$0–30** |
| 10,000 | 2× Render Standard = $50 | managed PG ~$69 + Redis ~$10 | نموذج أصلي CPU (ضمن API) أو $50–200 | **~$130–330** |
| 100,000 | 4–8 حاويات ~$200–600 | PG مُدار ~$300–800 + تخزين | GPU 1–8 × $0.5–2/ساعة = **$365–11,700** | **~$900–13,000** |
| 1,000,000 | أسطول متعدد المناطق | PG مقسّم + نسخ قراءة | **250–500 GPU** | **~$25,000–60,000** |

> هذه **تقديرات هندسية** مبنية على الافتراضات أعلاه، وليست عروض أسعار. لا يجوز اعتمادها دون اختبارات حمل.

### 10.6 الاختبارات المطلوبة قبل اعتماد أي رقم
- **Load**: k6/Artillery بمعدل RPS مستهدف + قياس p50/p95/p99.
- **Stress**: حتى الكسر لتحديد نقطة التدهور.
- **Soak**: 24–72 ساعة لكشف التسريب في الذاكرة (مهم بسبب `Map` محدد المعدل).
- **Isolation**: اختبارات عبر مستخدمَين (S1).
- **Restore**: استعادة نسخة احتياطية فعلياً وقياس الزمن (RTO).

---

## القسم الحادي عشر: Technical Debt `FACT`

| # | البند | العدد | التفاصيل |
|---|---|---|---|
| D1 | ملفات نسخ احتياطية متتبَّعة | **15** | `app/build.gradle.kts.backup-*` ×3، `MainActivity.kt.backup-*` ×4، `ChatViewModel/ChatRepository.kt.backup-*` ×4، `server.ts.backup-20261022-152433`، `server.ts.pre-coordinator`، `gateway.py.pre-coordinator`، `inference/generate.py.pre-repetition-activation.bak` |
| D2 | ملفات Kotlin مكررة `*8787.kt` | **3** | داخل `src/main/java` → خطر تعارض تصريحات |
| D3 | ملفات تالفة في الجذر | **5** | `0,` · `C[Existing` · `P` · `t` · `tyles.css` (نسخة مبتورة من styles.css) |
| D4 | قواعد بيانات SQLite متتبَّعة | **4** | `knowledge_core/memory_evolution.db` (+shm/wal)، `dedup_index.sqlite3` |
| D5 | مخرجات تشغيل مُولَّدة متتبَّعة | ~6MB | `native_ai/knowledge_factory/code_runs/**` و`runs/**` |
| D6 | نسخ قديمة من الخادم والبوابة | 4 | خطر تعديل الملف الخطأ |
| D7 | ملفات جذر غير مفسَّرة | 4 | `neon.ts`, `app.js`, `index.html`, `styles.css` |
| D8 | `knowledge-routes.ts` **غير مركّب** | 1 | كود ميت يحمل مخاطرة (S1) |
| D9 | `package.json` جذري بلا سكربتات | 1 | يكسر `ci.yml` |
| D10 | وثيقة حالة قديمة | 1 | `PROJECT_STATUS.md` يشير لـ commit `a737939` (2026-10-22) بينما HEAD الآن `1ae22f6` |
| D11 | `generate.py` ملف مختلط | 1 | 978 سطراً تجمع باني بيانات + مولّد نصوص |
| D12 | فروع متقادمة | 6 | 31–37 commit خلف main |

---

## القسم الثاني عشر: Target Architecture

```
Android App (Kotlin/Compose)
        │  HTTPS + Bearer JWT
        ▼
[Edge] Vercel/Cloudflare — الواجهة + CORS + WAF + تحديد معدل حاد (L7)
        ▼
[API] LAZAYNOVA Backend (Express) — N نسخ خلف موازن أحمال
        │  requireAuth → userId → Authorize → Validate(zod) → Meter
        ▼
[Coordinator] intent → engine → context → dispatch → validate → audit
        │
        ├── Chat ──┐
        ├── Research ├─► [Model Router] ─┬─► Native L3 Server (Python/FastAPI)  ◄── Native Core
        ├── Coding  │                      ├─► Specialized Workers (L4/L5)        ◄── Native Core
        ├── Docs ───┘                      └─► External Bridge (مُعزَل، مُوسوم)     ◄── Temporary
        └── Agent
                ▼
   [Inference] وحدات CPU/GPU مستقلة + طابور + تجميع طلبات

[Shared Systems]
  PostgreSQL (مستخدمون/جلسات/محادثات/معرفة مُعزولة بـ user_id/استخدام/تدقيق)
  Redis (معدل الطلبات المشترك + جلسات + طوابير + كاش)
  Object Storage (مستندات المستخدمين، checkpoints، سجلات)
  Observability (سجلات مركّبة + مقاييس + تنبيهات)
  Backup/DR (نسخ يومي + استعادة مُختبَرة)
```

### مسؤولية كل مكوّن وسبب وجوده
| المكوّن | المسؤولية | لماذا يوجد |
|---|---|---|
| Edge/Static | الواجهة، CORS صارم، تحديد معدل L7 | فصل وحماية قبل الوصول للتطبيق |
| API | المصادقة/التفويض/التحقق/القياس | طبقة ثقة واحدة، بلا ذكاء |
| Coordinator | فهم النية واختيار المحرك وبناء السياق | **موجود فعلاً** ويحتاج وصلاً لا إعادة كتابة |
| Model Router | توجيه للنموذج الأصلي أولاً، والجسر الخارجي عند الحاجة فقط | يمنع وسم مخرجات خارجية كأصلية |
| **Native L3 Server** | تحميل checkpoint + توليد | **المكوّن المفقود الوحيد الذي يحوّل المشروع لمنصة حقيقية** |
| Workers L4/L5 | تحليل الشيفرة/البحث/البحث المحدود | مهام CPU خفيفة، بلا GPU |
| PostgreSQL | الحقيقة الدائمة | استبدال `knowledge.json` |
| Redis | حالة مشتركة بين النسخ | إصلاح S4 |
| Object Storage | ملفات المستخدمين والأوزان | لا أوزان في Git |
| Observability | اكتشاف الأعطال قبل المستخدمين | مفقود كلياً |

### تصنيف الاستقلال (كما طُلب)
| الفئة | المكوّنات | مؤقت/دائم | قابل للاستبدال؟ | كيف يُعزَل/يُحذف |
|---|---|---|---|---|
| **A. Native Core** | `modules/native_models/l3`, `native_ai/training`, `inference/generate.py`, `lz_core/ai_gateway`, `backend/src/coordinator`, `native_ai/knowledge_factory`, `knowledge_core/evolution_core` | دائم | — | أساس المنصة |
| **B. Temporary Bridge** | مزوّد AI خارجي (`AI_BASE_URL`), Qwen GGUF, `cloud/worker` | **مؤقت** | نعم | خلف `Model Router` + وسم `source=external_bridge` + تعطيله بمتغير واحد؛ لا يعتمد عليه النواة |
| **C. Cloud Infra** | Render/Vercel/Cloudflare, PostgreSQL, Redis, Object Storage | دائم مع تبديل المزوّد | نعم | عبر واجهات (Driver/Adapter) بحيث يتغير المزوّد بلا إعادة كتابة |
| **D. External Deps** | `express`, `jose`, `pg`, `zod`, `google-auth-library`, `torch`, `huggingface_hub` | دائم | نعم (درجات متفاوتة) | تثبيت الإصدارات + قفل `package-lock.json` |

---

## القسم الثالث عشر: Implementation Roadmap

### Phase 0 — Repository Safety & Baseline
- **الهدف:** إيقاف نزيف الأوزان والأسرار، وتثبيت خط أساس موثوق.
- **الملفات:** `.gitignore`، `native_ai/models/*`, `native_ai/checkpoints/*`، `package.json` (الجذر)، `.github/workflows/ci.yml`
- **المهام:** (1) `git rm --cached` للأوزان الأربعة (تبقى محلياً). (2) حذف `qwen…gguf` التالف من التتبع. (3) نقل النسخ الاحتياطية إلى `android-backups/`. (4) عزل الملفات التالفة الخمسة. (5) إصلاح `ci.yml` ليستهدف `backend/`.
- **الاعتماديات:** لا شيء.
- **المخاطر:** خسارة أوزان محلية → **نسخة احتياطية أولاً** إلى `Lazaynova1-models`.
- **الاختبارات:** `git ls-files | grep -E '\.(pt|gguf)$'` = صفر؛ `npm ci && npm test` = 7/7؛ `pytest` = 37/37.
- **شرط الانتقال:** مستودع نظيف من الأوزان + CI يعمل.

### Phase 1 — Backend Security
- **الهدف:** إغلاق S3–S5، S10–S12.
- **الملفات:** `backend/src/server.ts`, `backend/src/auth.ts`, `.github/workflows/ci.yml`
- **المهام:** CORS افتراضي رافض؛ `trust proxy` صحيح؛ محدد معدل في Redis + تنظيف؛ `/api/v1/*`؛ جدول `audit_events`.
- **الاعتماديات:** Redis (Phase 4 يمكن تقديمه).
- **المخاطر:** كسر عملاء حاليين بتغيير المسارات → إبقاء القديم 30 يوماً.
- **الاختبارات:** 100 طلب بترويسة `X-Forwarded-For` مزيّفة → 429؛ `Origin: https://evil.com` → لا `*`.
- **شرط الانتقال:** اختبارات الأمان تنجح في CI.

### Phase 2 — Authentication & User Isolation
- **الهدف:** إغلاق **S1** نهائياً.
- **الملفات:** `backend/src/knowledge.ts`, `knowledge-routes.ts`, `coordinator/knowledgeConnector.ts`, `userData.ts`, `migrations/003_knowledge_isolation.sql`
- **المهام:** (1) إضافة `user_id` لكل chunk أو — **الأفضل** — حذف `knowledge.json` وجعل `KnowledgeConnector` يستعلم من `knowledge_documents` عبر `userData.ts`. (2) تمرير `userId` إلزامياً في المنسّق. (3) حذف أو تركيب آمن لـ `knowledge-routes.ts`.
- **الاعتماديات:** Phase 1.
- **المخاطر:** فقدان الفهرس الحالي → هو فارغ عملياً، فالخطر منخفض.
- **الاختبارات:** **اختبار عزل عبر مستخدمين** (A يضيف، B يبحث → 0 نتائج؛ B يحذف مستند A → 404).
- **شرط الانتقال:** اختبار العزل ناجح + مراجعة كود.

### Phase 3 — Android Cloud Connectivity
- **الهدف:** تطبيق يعمل ضد API عام.
- **الملفات:** `app/build.gradle.kts`, `AndroidManifest.xml`, `SecureTokenStore.kt`, `.github/workflows/android-build.yml`
- **المهام:** CI يبني بـ `-PAPI_BASE_URL=$PROD_API_URL` (secret)؛ `networkSecurityConfig` بدل `usesCleartextTraffic`؛ `EncryptedSharedPreferences`؛ نقل `*.backup-*` خارج `src/main/java`؛ حل تعارض `*8787.kt`.
- **الاعتماديات:** عنوان API عام (Phase 5).
- **المخاطر:** فقدان جلسات المستخدمين الحاليين عند تغيير التخزين → ترحيل مُدار.
- **الاختبارات:** `gradle assembleDebug` + تثبيت على جهاز حقيقي + محادثة ناجحة.
- **شرط الانتقال:** APK من CI يعمل على هاتف حقيقي ضد API سحابي.

### Phase 4 — Database & Persistent Storage
- **الهدف:** كل الحالة في PostgreSQL + تخزين كائنات.
- **الملفات:** `backend/src/database.ts`, `knowledge.ts`, `userData.ts`, هجرات جديدة
- **المهام:** إزالة الاعتماد على القرص المحلي؛ تخزين مستندات المستخدمين في Object Storage مع `user_id` في المسار؛ نسخ احتياطي يومي + سكربت استعادة.
- **الاعتماديات:** Phase 2.
- **المخاطر:** قاعدة Render المجانية تنتهي بعد 30 يوماً → استخدم Neon/Supabase المجانية (دائمة) للتجارب، ومدفوعة للإنتاج.
- **الاختبارات:** **اختبار استعادة فعلي**: نسخة احتياطية → قاعدة فارغة → تطابق الصفوف.
- **شرط الانتقال:** استعادة ناجحة موثّقة الزمن.

### Phase 5 — Cloud Deployment (تجريبي)
- **الهدف:** API عام بـ HTTPS يعمل 24/7 (دون الهاتف).
- **الملفات:** `render.yaml` أو `Dockerfile` + منصة أخرى
- **المهام:** إضافة `Dockerfile` للتطبيق؛ تعيين `CORS_ORIGIN` و`JWT_ACCESS_SECRET` (32+) و`GOOGLE_WEB_CLIENT_ID` و`DATABASE_URL`؛ فحص إقلاع يرفض localhost.
- **الاعتماديات:** Phase 1، 4.
- **المخاطر:** نوم الخدمة المجانية (15 دقيقة) → مقبول للعرض التجريبي، **غير مقبول للإنتاج**.
- **الاختبارات:** `curl https://<api>/health` = 200؛ `/api/chat` بلا 502؛ HTTPS صالح.
- **شرط الانتقال:** نشر تجريبي يعمل + زمن استجابة موثّق.

### Phase 6 — Model Serving (المكوّن المفقود)
- **الهدف:** إتاحة النموذج الأصلي كخدمة داخلية.
- **الملفات:** `lz_core/ai_gateway/gateway.py`, `backend/local_bridge/lazaynova_local_server.py`, ملف خادم جديد
- **المهام:** (1) خادم FastAPI/uvicorn يعرض `/v1/chat/completions` مع مصادقة داخلية بمفتاح. (2) تحميل الـ checkpoint عند الإقلاع + فحص `config` الداخلي (context_length) + `load_state_dict(strict=True)` + **توليد تجريبي يفشل الإقلاع إن لم ينجح**. (3) رفع `local-only` في `gateway.py:50-53` إلى سياسة قابلة للضبط (محلي/داخلي).
- **الاعتماديات:** Phase 5 (شبكة داخلية).
- **المخاطر:** لا GPU مجاني → ابدأ بنموذج V3 الصغير على CPU.
- **الاختبارات:** تحميل + توليد + قياس زمن/رمز + اختبار إقلاع فاشل عند checkpoint تالف.
- **شرط الانتقال:** `/v1/chat/completions` يعيد نصاً من checkpoint مُتحقَّق منه.

### Phase 7 — Native AI Integration
- **الهدف:** وصْل الـ Backend بالخادم الأصلي (إغلاق الفجوة الجوهرية).
- **الملفات:** `backend/src/reasoning.ts`, `coordinator/modelSelector.ts`, `coordinator/coordinator.ts`, `backend/src/engines.ts`
- **المهام:** `NATIVE_MODEL_URL` يحل محل `LOCAL_LLM_BASE_URL` الافتراضي؛ المنسّق يختار الأصلي أولاً؛ **وسم كل استجابة** بـ `source: native | external_bridge`؛ إضافة `/api/v1/unified/dispatch` (غير موجود حالياً).
- **الاعتماديات:** Phase 6.
- **المخاطر:** زمن استجابة أطول → مهلات + بثّ للجزء (streaming).
- **الاختبارات:** dispatch يعيد `source=native` + مخرجات من checkpoint معروف.
- **شرط الانتقال:** إجابة من النموذج الأصلي عبر API العام.

### Phase 8 — Monitoring & Billing
- **الهدف:** رؤية وتحكّم.
- **الملفات:** جداول `usage_events`، تنبيهات، لوحة
- **المهام:** قياس (رموز/زمن/محرك/مستخدم)؛ تنبيهات (5xx، زمن p95، فشل الإقلاع)؛ حدود لكل مستخدم.
- **الاختبارات:** حد أسبوعي يوقف الخدمة عند التجاوز.
- **شرط الانتقال:** لوحة تعرض أرقاماً حقيقية.

### Phase 9 — Load Testing & Scaling
- **الهدف:** إثبات السعة بالأرقام.
- **المهام:** k6 بمستويات 8.2؛ إصلاح الاختناقات (Redis، طوابير، نسخ API)؛ soak 72 ساعة.
- **الاختبارات:** تقرير p50/p95/p99 لكل مرحلة.
- **شرط الانتقال:** تحقيق هدف RPS مع p95 < 2s (للنموذج الصغير).

### Phase 10 — Production Readiness
- **الهدف:** إطلاق عام مسؤول.
- **المهام:** نطاق + HTTPS؛ نسخ احتياطي مُختبَر؛ خطة DR؛ مراجعة أمنية خارجية؛ توثيق التكاليف؛ صفحة حالة.
- **شرط الانتقال:** قائمة الشروط الـ14 (قسم M) مُحقَّقة بأدلة.

---

## القسم الرابع عشر: Final Verdict

### ماذا نملك حالياً؟
منصة **نصف مكتملة بجودة أعلى من المتوسط في نصفها**: Backend آمن نسبياً ومصادقة صحيحة وعزل Postgres سليم ومنسّق حقيقي وتطبيق Android حقيقي بـ Compose، ونموذج أصلي **مُدرَّب فعلاً** من الصفر بمعمارية صحيحة ومقاييس موثقة.

### ما الذي يعمل (أثبتُّه بالتنفيذ)؟
`npm ci` + `npm run build` + `npm test` = **7/7** · `pytest` = **37 passed / 12 skipped / 0 failed** · `compileall` = **exit 0** · checkpoints = ملفات torch حقيقية بأشكال مطابقة · V3 = تدريب حقيقي (600 خطوة، loss 5.64→2.03).

### ما الذي لا يعمل؟
1. **لا يوجد مسار من المستخدم إلى النموذج الأصلي** — `backend/src` لا يشير إليه، والبوابة loopback فقط.
2. **`qwen…gguf` ليس نموذجاً** (صفحة HTML).
3. **`/api/v1/unified/dispatch` غير موجود.**
4. **`ci.yml` يستدعي سكربتات غير موجودة** في `package.json` الجذري.
5. **APK المبني في CI يشير إلى `127.0.0.1`.**
6. **اتصال المعرفة بالمنسّق لا يُعيد شيئاً** (الملف المشترك فارغ).

### ما الذي يمنع الإطلاق العام؟
**خمسة عوائق بالترتيب:** (1) لا Model Serving عام ← **العارض الحاسم**؛ (2) أوزان في مستودع عام؛ (3) خطر عزل المعرفة الكامن؛ (4) معرفة ملفية لا تتوسع؛ (5) لا مراقبة/نسخ احتياطي. إضافةً إلى أن **أي خطة مجانية لا تُشغّل نموذجاً دائماً** (Render free = 0.1 CPU وينام بعد 15 دقيقة، وfree Postgres تنتهي بعد 30 يوماً).

### أول خمس مهام تنفيذية
1. **نسخ الأوزان احتياطياً** إلى `Lazaynova1-models` (خاص) ثم `git rm --cached` من `Lazaynova1` — وحذف GGUF التالف من التتبع.
2. **إصلاح S1**: توحيد المعرفة في PostgreSQL مع `userId` إلزامي + اختبار عزل عبر مستخدمين.
3. **بناء Native Model Server** (Phase 6) مع إقلاع يفشل إن لم يُحمَّل الـ checkpoint ويولّد.
4. **وصل `reasoning.ts` بالخادم الأصلي** + وسم المصدر + إضافة `/api/v1/unified/dispatch`.
5. **إصلاح `ci.yml` و`android-build.yml`** (عنوان API حقيقي من secret) — وإلا فلن يكون أي بناء CI قابلاً للاختبار.

### البنية المناسبة للإنتاج
النموذج في **قسم 12**: API قابل للتوسع أفقيًا (عقد N خلف موازن) + **خادم نموذج مستقل** (وحدات CPU/GPU تُدار وحدها) + PostgreSQL/Redis/Object Storage + مراقبة. **لا تضع الاستدلال داخل دوال Vercel ولا داخل حاوية API.**

### ما يجب تأجيله
- استهداف مليون مستخدم قبل اختبارات حمل (10.6).
- تشغيل نماذج خارجية كبيرة (غير مجدٍ اقتصادياً — 10.3).
- بحث دلالي متجهي (EMBEDDINGS) قبل إتقان BM25/SQL الحالي.
- محركات الصور/الفيديو/الموسيقى — `engines.ts` يعرّفها **كأوصاف فقط** (`mode: "prompt"`، "التوليد الفعلي يتطلب مزود") أي غير منفّذة.

### ما يحتاج قراراً منك (قائمة قصيرة)
1. **تأكيد مستودعي `-datasets` و`-models`**: عام/خاص/غير موجود؟ (أمر واحد: `gh repo view … --json name,visibility`)
2. **سياق L3 النهائي: 128 أم 320؟** (تعارض مُثبت بين `config/models/l3.json` و`train_l3_v4.py:63`)
3. **الاحتفاظ أم الحذف**: `*8787.kt` و`*.backup-*` (أنقلها خارج `src/main/java` دون حذف).
4. **مزود الاستضافة للنموذج** (مجاني لا يكفي — قرر الميزانية الشهرية).
5. **المصادقة**: هل تبقى Google OAuth فقط أم تُضاف بريد/كلمة مرور؟
