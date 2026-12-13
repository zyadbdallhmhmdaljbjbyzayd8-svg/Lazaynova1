import json
import sys

NOT_IMPLEMENTED = {
    "image": "محرك توليد الصور الحقيقي غير موصول حالياً",
    "video": "محرك توليد الفيديو الحقيقي غير موصول حالياً",
    "music": "محرك توليد الموسيقى الحقيقي غير موصول حالياً",
    "research": "محرك البحث العميق الحقيقي غير موصول حالياً",
}

def run_multimodal_task(action, user_id, prompt):
    if action not in NOT_IMPLEMENTED:
        return {
            "status": "ERROR",
            "message": "Unknown multimodal action"
        }

    return {
        "status": "NOT_IMPLEMENTED",
        "action": action,
        "message": NOT_IMPLEMENTED[action]
    }

if __name__ == "__main__":
    try:
        data = json.loads(sys.stdin.read())
        result = run_multimodal_task(
            data.get("action"),
            data.get("user_id", "guest"),
            data.get("prompt", "")
        )
        print(json.dumps(result, ensure_ascii=False))
    except Exception:
        print(json.dumps({
            "status": "ERROR",
            "message": "Invalid multimodal request"
        }, ensure_ascii=False))
