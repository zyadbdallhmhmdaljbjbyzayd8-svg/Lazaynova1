# -*- coding: utf-8 -*-
import sys, os, json, subprocess
from datetime import datetime, timezone

LOG_FILE = "native_ai/runtime/chat_session_log.jsonl"

def log_transaction(prompt, response, engine, status="success"):
    entry = {
        "timestamp": datetime.now(timezone.utc).isoformat(),
        "engine": engine,
        "prompt_length": len(prompt),
        "status": status
    }
    try:
        with open(LOG_FILE, "a", encoding="utf-8") as f: f.write(json.dumps(entry, ensure_ascii=False) + "\n")
    except: pass

def main():
    current_engine = "L3"
    print("=====================================================")
    print("        LAZAYNOVA AI - MASTER CORE UTILITY          ")
    print("            Private. Autonomous. Yours.             ")
    print("=====================================================")
    print("شاشة التحكم بالمحركات الموحدة النشطة ومسار عزل البيانات المحلية.")
    print("أوامر النظام التوجيهي: [ /router | /status | exit ]")
    print(f"المحرك النشط حالياً ومسار الاستدعاء الفوري: >>> [ {current_engine} ] <<<\n")

    while True:
        try:
            user_input = input(f"[{current_engine}] You > ").strip()
            if not user_input: continue
            
            # معالجة أوامر التوجيه بين المحركات المختلفة
            if user_input.startswith("/router"):
                parts = user_input.split()
                if len(parts) > 1 and parts[1].upper() in ["L3", "L4", "L4.5", "L5", "L6"]:
                    current_engine = parts[1].upper()
                    print(f"🎯 تم تغيير وتوجيه مسار المعالجة فورا إلى المحرك: {current_engine}\n")
                else:
                    print("⚠️ الصيغة خاطئة. استخدم: /router [L3 | L4 | L4.5 | L5 | L6]\n")
                continue
                
            if user_input == "/status":
                print(f"\n[منظومة التوجيه الهيكلية] Status Profile:")
                print(" - L3 Native Language Engine : ACTIVE PRODUCTION (v14)")
                print(" - L4 Reasoning Engine       : INTEGRATION_PLACEHOLDER")
                print(" - L4.5 Coding Engine        : INTEGRATION_PLACEHOLDER")
                print(" - L5 Controlled Agent       : UNDER_DEVELOPMENT")
                print(" - L6 Orchestrator           : UNDER_DEVELOPMENT\n")
                continue

            if user_input.lower() in ["exit", "quit"]:
                print("Safely saving registry states. Exiting.")
                break
                
            # إرسال حزمة JSON المتكاملة إلى البوابة المحلية
            payload = {"prompt": user_input, "engine": current_engine}
            process = subprocess.Popen(["python3", "native_ai/runtime/local_gateway.py"], stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True)
            stdout, stderr = process.communicate(input=json.dumps(payload), timeout=125)
            
            try:
                result = json.loads(stdout.strip())
                if result.get("status") == "success":
                    print(f"\n{result.get('response')}\n")
                    log_transaction(user_input, result.get("response"), current_engine, "success")
                else:
                    print(f"\n[Error] {result.get('message')}\n")
                    log_transaction(user_input, result.get("message"), current_engine, "failed")
            except:
                print(f"\n[Engine Critical Error] Code: {process.returncode}\n")
                log_transaction(user_input, stdout, current_engine, "error")
                
        except (KeyboardInterrupt, EOFError):
            print("\nExiting safely.")
            break

if __name__ == '__main__':
    main()
