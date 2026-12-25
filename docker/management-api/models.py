import asyncio
import json
import shutil
import subprocess
import time
import uuid

import httpx
import psutil

import config

OLLAMA = config.OLLAMA_HOST

pull_tasks: dict[str, dict] = {}
_server_start_time = time.time()


async def list_models() -> dict:
    async with httpx.AsyncClient() as client:
        resp = await client.get(f"{OLLAMA}/api/tags")
        resp.raise_for_status()
        return resp.json()


async def pull_model(name: str) -> dict:
    task_id = f"pull-{uuid.uuid4().hex[:8]}"
    pull_tasks[task_id] = {
        "name": name,
        "status": "downloading",
        "downloaded": 0,
        "total": 0,
        "speed": "",
        "progress": 0,
        "done": False,
    }
    asyncio.create_task(_stream_pull(task_id, name))
    return {"task_id": task_id, "status": "pulling"}


async def _stream_pull(task_id: str, name: str):
    task = pull_tasks[task_id]
    start = time.time()
    try:
        async with httpx.AsyncClient(timeout=httpx.Timeout(600.0)) as client:
            async with client.stream(
                "POST", f"{OLLAMA}/api/pull", json={"name": name, "stream": True}
            ) as resp:
                resp.raise_for_status()
                async for line in resp.aiter_lines():
                    if not line.strip():
                        continue
                    data = json.loads(line)
                    total = data.get("total", 0)
                    completed = data.get("completed", 0)
                    status = data.get("status", "downloading")

                    if total > 0:
                        task["total"] = total
                        task["downloaded"] = completed
                        task["progress"] = min(100, round(completed / total * 100))
                        elapsed = time.time() - start
                        if elapsed > 0:
                            task["speed"] = _format_bytes(completed / elapsed) + "/s"

                    task["status"] = status

        task["status"] = "complete"
        task["progress"] = 100
        task["done"] = True
        task["speed"] = ""
    except Exception as e:
        task["status"] = f"error: {e}"
        task["done"] = True


def get_pull_progress(task_id: str) -> dict | None:
    task = pull_tasks.get(task_id)
    if not task:
        return None
    return {
        "progress": task["progress"],
        "status": task["status"],
        "downloaded": _format_bytes(task["downloaded"]),
        "total": _format_bytes(task["total"]),
        "speed": task["speed"],
    }


async def delete_model(name: str) -> dict:
    async with httpx.AsyncClient() as client:
        resp = await client.delete(f"{OLLAMA}/api/delete", json={"name": name})
        resp.raise_for_status()
        return {"status": "deleted", "model": name}


async def model_info(name: str) -> dict:
    async with httpx.AsyncClient() as client:
        resp = await client.post(f"{OLLAMA}/api/show", json={"name": name})
        resp.raise_for_status()
        return resp.json()


async def chat_completion(payload: dict) -> dict:
    async with httpx.AsyncClient(timeout=httpx.Timeout(300.0)) as client:
        resp = await client.post(f"{OLLAMA}/v1/chat/completions", json=payload)
        resp.raise_for_status()
        return resp.json()


def get_system_stats() -> dict:
    gpu = _get_gpu_stats()
    disk = shutil.disk_usage("/data/models")
    mem = psutil.virtual_memory()
    uptime_seconds = int(time.time() - _server_start_time)

    return {
        "gpu": gpu,
        "cpu": {
            "utilization": round(psutil.cpu_percent(interval=0.5)),
            "cores": psutil.cpu_count(logical=True),
        },
        "memory": {
            "used": round(mem.used / (1024**3), 1),
            "total": round(mem.total / (1024**3), 1),
        },
        "disk": {
            "used": round(disk.used / (1024**3), 1),
            "total": round(disk.total / (1024**3), 1),
        },
        "uptime": uptime_seconds,
        "requests_today": 0,
    }


def _get_gpu_stats() -> dict:
    fallback = {
        "name": "No GPU detected",
        "utilization": 0,
        "memory_used": 0,
        "memory_total": 0,
        "temperature": 0,
        "power_draw": 0,
        "power_limit": 0,
    }
    try:
        result = subprocess.run(
            [
                "nvidia-smi",
                "--query-gpu=name,utilization.gpu,memory.used,memory.total,temperature.gpu,power.draw,power.limit",
                "--format=csv,noheader,nounits",
            ],
            capture_output=True,
            text=True,
            timeout=5,
        )
        if result.returncode != 0:
            return fallback
        parts = [p.strip() for p in result.stdout.strip().split(",")]
        if len(parts) < 7:
            return fallback
        return {
            "name": parts[0],
            "utilization": int(float(parts[1])),
            "memory_used": round(float(parts[2]) / 1024, 1),
            "memory_total": round(float(parts[3]) / 1024, 1),
            "temperature": int(float(parts[4])),
            "power_draw": int(float(parts[5])),
            "power_limit": int(float(parts[6])),
        }
    except Exception:
        return fallback


def _format_bytes(b: float) -> str:
    if b <= 0:
        return "0 B"
    if b < 1024:
        return f"{b:.0f} B"
    if b < 1e6:
        return f"{b / 1024:.1f} KB"
    if b < 1e9:
        return f"{b / 1e6:.1f} MB"
    return f"{b / 1e9:.2f} GB"
