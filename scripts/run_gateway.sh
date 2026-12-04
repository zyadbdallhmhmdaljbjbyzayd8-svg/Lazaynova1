#!/bin/bash
PROJECT_DIR="$HOME/Lazaynova1"
cd "$PROJECT_DIR" || exit 1

echo "📦 جاري إطلاق تشغيل عملية البوابة على المنفذ 8788 في الخلفية..."
nohup python3 lz_core/ai_gateway/gateway.py > gateway_runtime.log 2>&1 &
GATEWAY_PID=$!

sleep 2
if ps -p $GATEWAY_PID > /dev/null; then
    echo "========================================================="
    echo "✓ PASS: تم سد الفجوة التشغيلية بنجاح وبوابة الذكاء الاصطناعي حية الآن!"
    echo "🔗 رابط الفحص الجاهز: http://127.0.0"
    echo "========================================================="
else
    echo "❌ خطأ في بدء عملية البوابة البايثون، راجع ملف gateway_runtime.log"
fi
