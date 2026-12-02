# -*- coding: utf-8 -*-
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import json, logging, sys, os, subprocess
from datetime import datetime, timezone
from urllib.parse import urlparse

logging.basicConfig(level=logging.INFO, format="%(asctime)s [%(levelname)s] %(message)s")
MAX_BODY = 256 * 1024  
RATE_LIMIT_WINDOW = 60  
MAX_REQUESTS_PER_WINDOW = 30  
RATE_LIMIT_TRACKER = {}

class LazaynovaProductionHandler(BaseHTTPRequestHandler):
    server_version = "LAZAYNOVA-Production-Gateway/3.0"
    
    def _send_json(self, status, payload):
        body = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Access-Control-Allow-Origin", "*")  
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        if urlparse(self.path).path == "/health":
            return self._send_json(200, {"status": "healthy", "service": "LAZAYNOVA AI CORE"})
        return self._send_json(404, {"error": {"message": "Not found"}})

    def do_POST(self):
        if urlparse(self.path).path not in ("/v1/chat/completions", "/api/chat"):
            return self._send_json(404, {"error": {"message": "Not found"}})
        try:
            length = int(self.headers.get("Content-Length", "0"))
            data = json.loads(self.rfile.read(length).decode("utf-8"))
            prompt = data.get("message") or data.get("prompt")
            
            payload = {"prompt": prompt, "engine": data.get("engine", "L3")}
            process = subprocess.Popen(
                ["python3", "native_ai/runtime/local_gateway.py"],
                stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True
            )
            stdout, stderr = process.communicate(input=json.dumps(payload), timeout=130)
            return self._send_json(200, {"brand": "LAZAYNOVA", "response": json.loads(stdout.strip()).get("response", "")})
        except Exception as e:
            return self._send_json(500, {"error": {"message": str(e)}})

if __name__ == '__main__':
    print("=== Starting LAZAYNOVA AI Master Production API Gateway ===", flush=True)
    ThreadingHTTPServer(("127.0.0.1", 8788), LazaynovaProductionHandler).serve_forever()
