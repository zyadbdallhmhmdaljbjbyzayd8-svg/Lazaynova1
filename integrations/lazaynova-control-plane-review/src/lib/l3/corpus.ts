/**
 * LAZAYNOVA — seed corpus for the control-plane native L3.
 *
 * Structure mirrors the native dataset contract used by
 * `native_ai/datasets/build_v3_dataset.py` and
 * `data/verified_training_samples.jsonl`:
 *   { instruction, response, language, domain }
 *
 * Every record is authored for this repository (GPL-3.0 project, no
 * third-party licensed text, no personal data). Records are short on
 * purpose: the control-plane profile trains on CPU in seconds.
 */
export interface CorpusRecord {
  instruction: string;
  response: string;
  language: "ar" | "en";
  domain: string;
}

export const SEED_CORPUS: CorpusRecord[] = [
  { instruction: "ما هو LAZAYNOVA؟", response: "LAZAYNOVA منصة ذكاء اصطناعي تعتمد على نواة أصلية وبوابة موحدة لتوجيه الطلبات.", language: "ar", domain: "platform" },
  { instruction: "ما معنى Native First؟", response: "Native First يعني أن النواة الأصلية هي الأساس، وأي نموذج خارجي مجرد جسر اختياري يمكن عزله أو إزالته.", language: "ar", domain: "principle" },
  { instruction: "ما هو النموذج L3؟", response: "L3 هو نموذج لغوي أصلي صغير من نوع decoder-only transformer يتم تدريبه من الصفر على وحدة المعالجة المركزية.", language: "ar", domain: "l3" },
  { instruction: "ما حجم مفردات L3؟", response: "حجم المفردات 260 رمزاً لأن المرمّز يعتمد على بايتات UTF-8 مع أربعة رموز خاصة.", language: "ar", domain: "l3" },
  { instruction: "ما هي الرموز الخاصة في المرمّز؟", response: "الرموز الخاصة هي PAD وUNK وBOS وEOS وقيمها 0 و1 و2 و3 وإزاحة البايت هي 4.", language: "ar", domain: "tokenizer" },
  { instruction: "ماذا يفعل L4؟", response: "L4 يفهم الشيفرة: يحلل الملفات، يستخرج الرموز، يبني graph الاعتمادات، ويفهرس البحث.", language: "ar", domain: "l4" },
  { instruction: "ماذا يفعل L5؟", response: "L5 يدير البحث والتطور ضمن حدود صارمة تمنع الحلقات غير المنتهية واختلاق المصادر.", language: "ar", domain: "l5" },
  { instruction: "ما هو المحرك الموحد؟", response: "المحرك الموحد يستقبل الطلب، يحدد النية، يختار النموذج المناسب، ويسجل مصدر كل استجابة.", language: "ar", domain: "engine" },
  { instruction: "ما هي بوابة الذكاء الاصطناعي؟", response: "البوابة طبقة وسيطة تتحقق من المصادقة والحدود الزمنية ومعدل الطلبات قبل تمرير أي طلب.", language: "ar", domain: "gateway" },
  { instruction: "كيف نتحقق من سلامة checkpoint؟", response: "نحسب بصمة sha256 للملف، ونختبر تحميله، ثم نشغّل استدلالاً حقيقياً قبل اعتباره صالحاً.", language: "ar", domain: "checkpoint" },
  { instruction: "لماذا لا نرفع الأوزان إلى GitHub؟", response: "لأن المستودع مخصص للكود، والأوزان الكبيرة ترفع إلى Hugging Face Hub مع بطاقة نموذج موثقة.", language: "ar", domain: "release" },
  { instruction: "ما هو التدريب الجاف dry run؟", response: "التدريب الجاف يمرر البيانات للأمام للتحقق فقط، ولا ينشئ محسّناً ولا يحفظ checkpoint.", language: "ar", domain: "training" },
  { instruction: "ما أهمية البذرة seed؟", response: "البذرة تجعل التهيئة وتقسيم البيانات قابلاً للتكرار، والقيمة الافتراضية في L3 هي 42.", language: "ar", domain: "training" },
  { instruction: "كيف نقسم البيانات؟", response: "نقسم البيانات تقسيماً طبقياً حسب اللغة بنسبة 20 بالمئة للتحقق مع بذرة ثابتة.", language: "ar", domain: "dataset" },
  { instruction: "ما هو perplexity؟", response: "perplexity هو الأس الطبيعي لمتوسط الخسارة، وكلما انخفض كان النموذج أفضل في التنبؤ.", language: "ar", domain: "evaluation" },
  { instruction: "ما قواعد الأمان في المشروع؟", response: "لا نرفع الأسرار، ولا نطبع قيمTokens، ولا نضع .env في Git، ونستخدم المصادقة الرسمية فقط.", language: "ar", domain: "security" },
  { instruction: "ما وظيفة rate limiting؟", response: "تحديد المعدل يحمي الخادم من الإغراق ويوزع السعة بعدل بين المستخدمين.", language: "ar", domain: "security" },
  { instruction: "كيف يعمل تطبيق أندرويد؟", response: "تطبيق أندرويد يكتب بلغة Kotlin ويخزن الرمز بأمان ويتصل بالـ Backend عبر HTTPS.", language: "ar", domain: "android" },
  { instruction: "ما هو Termux؟", response: "Termux بيئة طرفية على أندرويد تشغّل أوامر لينكس وتصلح لبناء المشروع واختباره على الهاتف.", language: "ar", domain: "tooling" },
  { instruction: "ما معنى fallback؟", response: "fallback هو مسار بديل يُستخدم عند فشل المحرك الأساسي مع تسجيل سبب التحويل بدقة.", language: "ar", domain: "engine" },
  { instruction: "كيف نحدد مصدر الاستجابة؟", response: "نسجل في كل طلب اسم المحرك ومعرف النموذج وعلامة native أو external_bridge.", language: "ar", domain: "engine" },
  { instruction: "ما هو Vercel في هذا المشروع؟", response: "Vercel ينشر واجهة التحكم وواجهات البرمجة، ولا يشغّل تدريباً يحتاج إلى GPU.", language: "ar", domain: "deploy" },
  { instruction: "ما هو Hugging Face Hub؟", response: "Hub مستودع للنماذج والبيانات وبطاقات التوثيق، ويستخدم للأوزان وليس للكود التنفيذي.", language: "ar", domain: "deploy" },
  { instruction: "ما شرط رفع النموذج؟", response: "لا يرفع النموذج قبل التحقق من البصمة وتحميله وتشغيل استدلال ناجح عليه.", language: "ar", domain: "release" },
  { instruction: "ما هو Model Registry؟", response: "السجل يحفظ إصدارات النماذج وبصماتها وحالتها ورخصتها ومصدر أوزانها.", language: "ar", domain: "registry" },
  { instruction: "ما الفرق بين native وexternal؟", response: "native وزن درّبناه بأنفسنا، وexternal جسر مؤقت لنموذج خارجي يجب عزله وتوثيقه.", language: "ar", domain: "principle" },
  { instruction: "كيف نمنع تلف checkpoint؟", response: "نكتب في ملف مؤقت ثم نستبدله ذرياً، ونرفض الكتابة فوق ملف موجود.", language: "ar", domain: "checkpoint" },
  { instruction: "ما هو استرجاع الأخطاء؟", response: "استرجاع الأخطاء يعني كشف الفشل وتسجيله وإعادة المحاولة ضمن حد أقصى معروف.", language: "ar", domain: "l5" },
  { instruction: "ما هو التقييم evaluation؟", response: "التقييم يقيس الخسارة على بيانات التحقق ويحفظ النتيجة مع الإعدادات والبذرة.", language: "ar", domain: "evaluation" },
  { instruction: "ماذا يعني CI/CD؟", response: "التكامل المستمر يبني المشروع ويشغّل الاختبارات تلقائياً عند كل دفعة إلى المستودع.", language: "ar", domain: "release" },

  { instruction: "What is the unified dispatch endpoint?", response: "POST /api/v1/unified/dispatch receives a prompt, classifies intent, selects an engine and records provenance.", language: "en", domain: "engine" },
  { instruction: "How does the L3 tokenizer work?", response: "The L3 tokenizer maps raw UTF-8 bytes to ids by adding an offset of four, giving a vocabulary of 260.", language: "en", domain: "tokenizer" },
  { instruction: "What is native first?", response: "Native first means the in-house core is the source of truth and any external model is an isolated optional bridge.", language: "en", domain: "principle" },
  { instruction: "How is a checkpoint verified?", response: "A checkpoint is verified by comparing its sha256 hash, loading the weights and running a real inference pass.", language: "en", domain: "checkpoint" },
  { instruction: "What does L4 code intelligence do?", response: "L4 parses Python, TypeScript, JavaScript and Kotlin, extracts symbols, builds a dependency graph and indexes search.", language: "en", domain: "l4" },
  { instruction: "What are the L5 guardrails?", response: "L5 enforces a step budget, refuses invented sources, never runs dangerous commands and marks unverified results.", language: "en", domain: "l5" },
  { instruction: "Why not upload weights to GitHub?", response: "GitHub stores source code; large weights belong on the Hugging Face Hub with a documented model card.", language: "en", domain: "release" },
  { instruction: "How is training made reproducible?", response: "Reproducibility comes from a fixed seed, deterministic initialisation and a stratified dataset split.", language: "en", domain: "training" },
  { instruction: "What is a dry run?", response: "A dry run performs a forward pass and dataset preflight without an optimizer and without writing a checkpoint.", language: "en", domain: "training" },
  { instruction: "What does the health endpoint return?", response: "GET /health returns service status, database reachability, engine availability and the active model version.", language: "en", domain: "backend" },
  { instruction: "How are secrets handled?", response: "Secrets are read from the environment at runtime, never committed, and never printed into logs.", language: "en", domain: "security" },
  { instruction: "What is the model registry?", response: "The model registry stores slugs, versions, parameters, licenses, hashes and native or external provenance.", language: "en", domain: "registry" },
  { instruction: "What is perplexity?", response: "Perplexity is the exponent of the average cross entropy loss measured on the validation split.", language: "en", domain: "evaluation" },
  { instruction: "How does fallback work?", response: "Fallback routes the request to a safe engine and records the reason so provenance stays accurate.", language: "en", domain: "engine" },
  { instruction: "What runs on Vercel?", response: "Vercel serves the control plane and the API routes; GPU training never runs inside a serverless function.", language: "en", domain: "deploy" },
  { instruction: "How does the Android app authenticate?", response: "The Android app signs in, stores the token in secure storage and calls the backend over HTTPS.", language: "en", domain: "android" },
  { instruction: "What is the dataset preflight?", response: "Dataset preflight validates schema, language coverage, token ranges and context length before training starts.", language: "en", domain: "dataset" },
  { instruction: "How are training batches built?", response: "Records are encoded to byte ids, concatenated with separators and cut into fixed length input target windows.", language: "en", domain: "training" },
  { instruction: "What is the knowledge factory?", response: "The knowledge factory turns repository files into knowledge units, question banks and deduplicated indexes.", language: "en", domain: "l4" },
  { instruction: "When is a release ready?", response: "A release is ready when builds pass, tests pass, the checkpoint verifies, security scans clean and docs match code.", language: "en", domain: "release" },
];

export function corpusToText(rec: CorpusRecord): string {
  return `${rec.instruction} ${rec.response}`;
}
