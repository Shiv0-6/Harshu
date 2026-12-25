"""Fine-tuning job server — manages training jobs via HTTP API."""
import json
import os
import subprocess
import threading
import time
import uuid
from http.server import HTTPServer, BaseHTTPRequestHandler

import yaml

JOBS_DIR = "/app/jobs"
DATASETS_DIR = "/data/datasets"
OLLAMA_HOST = os.environ.get("OLLAMA_HOST", "http://ollama:11434")

os.makedirs(JOBS_DIR, exist_ok=True)
os.makedirs(DATASETS_DIR, exist_ok=True)

running_jobs: dict[str, dict] = {}


def get_job_status(job_id: str) -> dict | None:
    status_file = os.path.join(JOBS_DIR, job_id, "status.json")
    if not os.path.exists(status_file):
        return None
    with open(status_file) as f:
        return json.load(f)


def list_jobs() -> list[dict]:
    jobs = []
    if not os.path.exists(JOBS_DIR):
        return jobs
    for job_id in sorted(os.listdir(JOBS_DIR), reverse=True):
        job_dir = os.path.join(JOBS_DIR, job_id)
        if not os.path.isdir(job_dir):
            continue
        config_file = os.path.join(job_dir, "config.yaml")
        status = get_job_status(job_id)
        config = {}
        if os.path.exists(config_file):
            with open(config_file) as f:
                config = yaml.safe_load(f)
        jobs.append({
            "job_id": job_id,
            "base_model": config.get("base_model", "unknown"),
            "dataset": config.get("dataset_path", "unknown"),
            "status": status.get("status", "unknown") if status else "unknown",
            "message": status.get("message", "") if status else "",
            "created": os.path.getctime(job_dir),
        })
    return jobs


def start_training_job(config: dict) -> str:
    job_id = f"ft-{int(time.time())}-{uuid.uuid4().hex[:6]}"
    job_dir = os.path.join(JOBS_DIR, job_id)
    os.makedirs(job_dir, exist_ok=True)

    config_path = os.path.join(job_dir, "config.yaml")
    with open(config_path, "w") as f:
        yaml.dump(config, f)

    status_file = os.path.join(job_dir, "status.json")
    with open(status_file, "w") as f:
        json.dump({"status": "queued", "message": "Job queued..."}, f)

    def run_job():
        log_file = os.path.join(job_dir, "train.log")
        with open(log_file, "w") as log:
            proc = subprocess.Popen(
                ["python3", "/app/train.py", config_path, job_dir],
                stdout=log, stderr=subprocess.STDOUT,
            )
            running_jobs[job_id] = {"process": proc, "pid": proc.pid}
            proc.wait()

            if proc.returncode != 0:
                with open(status_file, "w") as f:
                    json.dump({"status": "error", "message": f"Training failed (exit code {proc.returncode}). Check logs."}, f)
            else:
                merged_dir = os.path.join(job_dir, "merged")
                model_name = config.get("output_model_name", f"custom-{job_id}")
                quant = config.get("quantization", "q4_k_m")
                export_proc = subprocess.Popen(
                    ["python3", "/app/export_to_ollama.py", merged_dir, model_name, quant],
                    stdout=log, stderr=subprocess.STDOUT,
                    env={**os.environ, "OLLAMA_HOST": OLLAMA_HOST},
                )
                export_proc.wait()

            running_jobs.pop(job_id, None)

    thread = threading.Thread(target=run_job, daemon=True)
    thread.start()
    return job_id


class Handler(BaseHTTPRequestHandler):
    def _json(self, data, status=200):
        self.send_response(status)
        self.send_header("Content-Type", "application/json")
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Headers", "*")
        self.send_header("Access-Control-Allow-Methods", "*")
        self.end_headers()
        self.wfile.write(json.dumps(data).encode())

    def _body(self):
        length = int(self.headers.get("Content-Length", 0))
        return json.loads(self.rfile.read(length)) if length > 0 else {}

    def do_OPTIONS(self):
        self._json({})

    def _safe_dataset_name(self, name):
        base = os.path.basename(name)
        if not base or ".." in base:
            return None
        return base

    def _read_dataset(self, name):
        fpath = os.path.join(DATASETS_DIR, name)
        if not os.path.exists(fpath):
            return None
        with open(fpath) as f:
            return json.load(f)

    def _write_dataset(self, name, entries):
        fpath = os.path.join(DATASETS_DIR, name)
        with open(fpath, "w") as f:
            json.dump(entries, f, indent=2)

    def _detect_format(self, entries):
        if not entries:
            return "unknown"
        first = entries[0]
        if "instruction" in first:
            return "alpaca"
        if "conversations" in first:
            return "chat"
        if "text" in first:
            return "completion"
        return "unknown"

    def do_GET(self):
        if self.path == "/health":
            return self._json({"status": "ok", "service": "fine-tuning"})

        if self.path == "/jobs":
            return self._json({"jobs": list_jobs()})

        if self.path.startswith("/jobs/") and self.path.endswith("/status"):
            job_id = self.path.split("/")[2]
            status = get_job_status(job_id)
            if not status:
                return self._json({"detail": "Job not found"}, 404)
            return self._json(status)

        if self.path.startswith("/jobs/") and self.path.endswith("/logs"):
            job_id = self.path.split("/")[2]
            log_path = os.path.join(JOBS_DIR, job_id, "train.log")
            if not os.path.exists(log_path):
                return self._json({"detail": "Log not found"}, 404)
            with open(log_path) as f:
                lines = f.readlines()
            return self._json({"lines": lines[-100:]})

        if self.path == "/datasets":
            datasets = []
            for f in os.listdir(DATASETS_DIR):
                if f.endswith((".json", ".jsonl")):
                    fpath = os.path.join(DATASETS_DIR, f)
                    size = os.path.getsize(fpath)
                    with open(fpath) as fh:
                        try:
                            entries = json.load(fh)
                            count = len(entries) if isinstance(entries, list) else 0
                        except Exception:
                            count = 0
                    datasets.append({"name": f, "size": size, "path": fpath, "entries": count, "format": self._detect_format(entries) if count else "unknown"})
            return self._json({"datasets": datasets})

        if self.path.startswith("/datasets/") and "/entries" not in self.path:
            name = self._safe_dataset_name(self.path[len("/datasets/"):])
            if not name:
                return self._json({"detail": "Invalid name"}, 400)
            entries = self._read_dataset(name)
            if entries is None:
                return self._json({"detail": "Dataset not found"}, 404)
            return self._json({"name": name, "entries": entries, "count": len(entries), "format": self._detect_format(entries)})

        self._json({"detail": "Not found"}, 404)

    def do_POST(self):
        if self.path == "/jobs":
            body = self._body()
            required = ["base_model", "dataset_path"]
            for field in required:
                if field not in body:
                    return self._json({"detail": f"Missing field: {field}"}, 400)

            config = {
                "base_model": body["base_model"],
                "dataset_path": body["dataset_path"],
                "dataset_format": body.get("dataset_format", "alpaca"),
                "output_model_name": body.get("output_model_name", "custom-model"),
                "max_seq_length": body.get("max_seq_length", 2048),
                "load_in_4bit": body.get("load_in_4bit", True),
                "lora_r": body.get("lora_r", 16),
                "lora_alpha": body.get("lora_alpha", 16),
                "epochs": body.get("epochs", 3),
                "batch_size": body.get("batch_size", 2),
                "gradient_accumulation_steps": body.get("gradient_accumulation_steps", 4),
                "learning_rate": body.get("learning_rate", 2e-4),
                "warmup_steps": body.get("warmup_steps", 5),
                "quantization": body.get("quantization", "q4_k_m"),
            }

            job_id = start_training_job(config)
            return self._json({"job_id": job_id, "status": "queued"})

        if self.path.startswith("/jobs/") and self.path.endswith("/stop"):
            job_id = self.path.split("/")[2]
            job = running_jobs.get(job_id)
            if not job:
                return self._json({"detail": "Job not running"}, 404)
            job["process"].terminate()
            running_jobs.pop(job_id, None)
            status_file = os.path.join(JOBS_DIR, job_id, "status.json")
            with open(status_file, "w") as f:
                json.dump({"status": "stopped", "message": "Job stopped by user"}, f)
            return self._json({"status": "stopped"})

        if self.path == "/datasets":
            body = self._body()
            name = self._safe_dataset_name(body.get("name", ""))
            if not name:
                return self._json({"detail": "Invalid or missing name"}, 400)
            if not name.endswith(".json"):
                name += ".json"
            fpath = os.path.join(DATASETS_DIR, name)
            if os.path.exists(fpath):
                return self._json({"detail": "Dataset already exists"}, 409)
            entries = body.get("entries", [])
            self._write_dataset(name, entries)
            return self._json({"name": name, "entries": len(entries), "status": "created"})

        if self.path.startswith("/datasets/") and self.path.endswith("/entries"):
            name = self._safe_dataset_name(self.path[len("/datasets/"):-len("/entries")])
            if not name:
                return self._json({"detail": "Invalid name"}, 400)
            entries = self._read_dataset(name)
            if entries is None:
                return self._json({"detail": "Dataset not found"}, 404)
            body = self._body()
            entry = body.get("entry")
            if not entry:
                return self._json({"detail": "Missing entry"}, 400)
            entries.append(entry)
            self._write_dataset(name, entries)
            return self._json({"index": len(entries) - 1, "count": len(entries), "status": "added"})

        self._json({"detail": "Not found"}, 404)

    def do_PUT(self):
        if self.path.startswith("/datasets/") and "/entries/" in self.path:
            parts = self.path.split("/")
            name = self._safe_dataset_name(parts[2])
            try:
                index = int(parts[4])
            except (IndexError, ValueError):
                return self._json({"detail": "Invalid index"}, 400)
            if not name:
                return self._json({"detail": "Invalid name"}, 400)
            entries = self._read_dataset(name)
            if entries is None:
                return self._json({"detail": "Dataset not found"}, 404)
            if index < 0 or index >= len(entries):
                return self._json({"detail": "Index out of range"}, 400)
            body = self._body()
            entry = body.get("entry")
            if not entry:
                return self._json({"detail": "Missing entry"}, 400)
            entries[index] = entry
            self._write_dataset(name, entries)
            return self._json({"index": index, "status": "updated"})

        if self.path.startswith("/datasets/"):
            name = self._safe_dataset_name(self.path[len("/datasets/"):])
            if not name:
                return self._json({"detail": "Invalid name"}, 400)
            fpath = os.path.join(DATASETS_DIR, name)
            if not os.path.exists(fpath):
                return self._json({"detail": "Dataset not found"}, 404)
            body = self._body()
            entries = body.get("entries", [])
            self._write_dataset(name, entries)
            return self._json({"name": name, "entries": len(entries), "status": "updated"})

        self._json({"detail": "Not found"}, 404)

    def do_DELETE(self):
        if self.path.startswith("/datasets/") and "/entries/" in self.path:
            parts = self.path.split("/")
            name = self._safe_dataset_name(parts[2])
            try:
                index = int(parts[4])
            except (IndexError, ValueError):
                return self._json({"detail": "Invalid index"}, 400)
            if not name:
                return self._json({"detail": "Invalid name"}, 400)
            entries = self._read_dataset(name)
            if entries is None:
                return self._json({"detail": "Dataset not found"}, 404)
            if index < 0 or index >= len(entries):
                return self._json({"detail": "Index out of range"}, 400)
            entries.pop(index)
            self._write_dataset(name, entries)
            return self._json({"count": len(entries), "status": "deleted"})

        if self.path.startswith("/datasets/"):
            name = self._safe_dataset_name(self.path[len("/datasets/"):])
            if not name:
                return self._json({"detail": "Invalid name"}, 400)
            fpath = os.path.join(DATASETS_DIR, name)
            if not os.path.exists(fpath):
                return self._json({"detail": "Dataset not found"}, 404)
            os.remove(fpath)
            return self._json({"status": "deleted", "name": name})

        self._json({"detail": "Not found"}, 404)

    def log_message(self, format, *args):
        pass


if __name__ == "__main__":
    port = int(os.environ.get("PORT", "8001"))
    server = HTTPServer(("0.0.0.0", port), Handler)
    print(f"Fine-tuning server running on http://0.0.0.0:{port}")
    server.serve_forever()
