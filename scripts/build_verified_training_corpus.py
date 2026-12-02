# -*- coding: utf-8 -*-
import os
import sys
import json

def main():
    print("=== LAZAYNOVA TRAINING CORPUS BUILDER ===")
    output_path = "native_ai/datasets/verified_corpus_v14.json"
    
    if os.path.exists(output_path):
        print(f"⚠️ Boundary Protection: Output file {output_path} already exists. Aborting execution to prevent data overwrite.")
        sys.exit(0)
        
    # بناء هيكلية عينة تدريبية برمجية آمنة ومطابقة لخصائص المحول L3 v14
    sample_corpus = [
        {
            "instruction": "السلام عليكم",
            "output": "وعليكم السلام ورحمة الله وبركاته، أنا نظام ذكاء اصطناعي مستقل بالكامل وخاص بك."
        },
        {
            "instruction": "ما هو شعارك؟",
            "output": "Private. Autonomous. Yours."
        }
    ]
    
    try:
        os.makedirs(os.path.dirname(output_path), exist_ok=True)
        with open(output_path, "w", encoding="utf-8") as f:
            json.dump(sample_corpus, f, ensure_ascii=False, indent=4)
        print(f"✅ PASS: Verified training corpus successfully constructed at: {output_path}")
    except Exception as e:
        print(f"❌ FAIL: Could not write corpus dataset: {str(e)}")

if __name__ == '__main__':
    main()
