# المعمارية الطبقية لمنصة LAZAYNOVA AI

## الطبقات المعمارية
1. **LZ Core:** توجيه النوايا (Intent Router)، إدارة السياق والذاكرة (Context/Memory Manager)، وإدارة المهام والوكلاء (Task/Agent Manager).
2. **LAZAYNOVA Native Models:** النماذج الأصلية (`LZ-Chat`، `LZ-Reason`، `LZ-Research`، `LZ-Code`، `LZ-Translate`، `LZ-Embed`) مع دعم النموذج المحلي `LAZAYNOVA L3 V3`.
3. **LAZAYNOVA Engines:** محركات التشغيل متعددة المستويات (`L3 Lightweight`، `L4 Standard`، `L4.5 Orchestration`، `L5 Complex`).
4. **LZ Memory & LZ Knowledge Core:** إدارة الجلسات، السجل، سياق المشروع، والفهرسة والبحث (`RAG`).
5. **البنية التشغيلية والمنافذ (`8787` و `8788`):**
   * **المنفذ `8787` (`Central API`):** يخدم طلبات التطبيق والواجهة المركزية ويفحص الجاهزية عبر `getLaunchReadinessReport()`.
   * **المنفذ `8788` (`L3 Bridge`):** يربط الخدمة الخلفية بمحرك النموذج المحلي `LAZAYNOVA L3 V3` ويتحقق من جاهزية الاستدلال (`inferenceReady`).

## دورة البناء والاختبار في Backend
* بناء TypeScript عبر `npm run build` لإنتاج مخرجات `backend/dist/`.
* تشغيل اختبارات الوحدة والتكامل عبر `npm test` (`tsx --test src/*.test.ts`) قبل اعتماد أي دمج أو رفع.
