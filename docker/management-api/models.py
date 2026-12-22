import httpx

import config

OLLAMA = config.OLLAMA_HOST


async def list_models() -> dict:
    async with httpx.AsyncClient() as client:
        resp = await client.get(f"{OLLAMA}/api/tags")
        resp.raise_for_status()
        return resp.json()


async def pull_model(name: str) -> dict:
    async with httpx.AsyncClient(timeout=httpx.Timeout(600.0)) as client:
        resp = await client.post(f"{OLLAMA}/api/pull", json={"name": name, "stream": False})
        resp.raise_for_status()
        return resp.json()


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
