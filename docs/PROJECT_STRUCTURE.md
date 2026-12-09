# هيكل مشروع LAZAYNOVA (`Lazaynova1`)

## توزيع المجلدات الأساسية
* `app/`: تطبيق أندرويد (Kotlin و Jetpack Compose) ويتضمن `AuthGate.kt`، `AuthSession.kt`، `ChatModels.kt`، `ChatRepository8787.kt`، `ChatViewModel8787.kt`، `MainActivity.kt`، `MainDashboardScreen.kt`، `LzParts.kt`، و `LzTheme.kt`.
* `backend/`: خدمة الواجهة الخلفية والمنسّق والاختبارات (`package.json`، `tsconfig.json`، `src/server.ts`، `src/auth.ts`، `src/userData.ts`، `src/routes/aiGateway.ts`، `src/engines/`، `src/orchestrator/`، `src/coordinator/`، `src/services/`، `src/bridge/`، واختبارات `src/*.test.ts`).
* `lz_core/`: مكونات النواة وبوابة الذكاء الاصطناعي بلغة Python (`ai_gateway/gateway.py`، `ai_gateway/server.py`).
* `native_ai/`: ملفات التوصيف والبيانات التعريفية للنماذج المحلية مثل `manifests/lz-chat-v1_manifest.json`.
* `docs/`: التوثيق المعماري، تفاصيل المنافذ والاختبارات، والخصوصية وعزل المستخدمين.

## المنافذ والخدمات واختبارات Backend
* **المنفذ `8787` (`Central API`):** نقطة الدخول المركزية للواجهة الخلفية ومسار الجاهزية (`/api/system/readiness`) وفحص الحالة (`/health`)، ويعمل عبر `backend/dist/server.js`.
* **المنفذ `8788` (`L3 Bridge`):** الجسر المحلي المرتبط بنموذج `LAZAYNOVA L3 V3` (`READY_NATIVE_V3`) لتوفير الاستدلال المحلي.
* **اختبارات `backend`:** تُشغّل عبر `npm run build` (`tsc -p tsconfig.json`) ثم `npm test` (`tsx --test src/*.test.ts`) للتحقق من كتالوج المحركات، البحث والفهرسة، اختيار المتخصص، وتسلسل المنسّق (`planner` -> `specialist` -> `reviewer`).
