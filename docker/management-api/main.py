from contextlib import asynccontextmanager

import httpx
from fastapi import Depends, FastAPI, HTTPException, Request
from pydantic import BaseModel

import auth
import config
import memory
import models
import profile as user_profile
import scraper
import search

FINETUNE_HOST = "http://fine-tuning:8001"


@asynccontextmanager
async def lifespan(app: FastAPI):
    import os
    os.makedirs(config.DATA_DIR, exist_ok=True)
    memory.init_db()
    yield


app = FastAPI(
    title="Harshu AI Management API",
    description="Manage models and access OpenAI-compatible completions on your self-hosted AI server",
    version="1.0.0",
    lifespan=lifespan,
)


class PullModelRequest(BaseModel):
    name: str


class ChatCompletionRequest(BaseModel):
    model: str
    messages: list[dict]
    temperature: float = 0.7
    max_tokens: int | None = None
    stream: bool = False


class CreateKeyRequest(BaseModel):
    name: str


class RevokeKeyRequest(BaseModel):
    key_prefix: str


# --- Auth ---

class LoginRequest(BaseModel):
    username: str
    password: str


@app.post("/v1/auth/login")
async def login(req: LoginRequest):
    if req.username != config.DASHBOARD_USERNAME or req.password != config.DASHBOARD_PASSWORD:
        raise HTTPException(status_code=401, detail="Invalid username or password")
    return {"token": config.MASTER_API_KEY, "username": req.username}


# --- Health ---

@app.get("/health")
async def health():
    return {"status": "ok"}


@app.get("/v1/status", dependencies=[Depends(auth.validate_api_key)])
async def status():
    try:
        model_list = await models.list_models()
        return {
            "status": "healthy",
            "ollama": "connected",
            "models_loaded": len(model_list.get("models", [])),
        }
    except Exception as e:
        return {"status": "degraded", "ollama": "error", "detail": str(e)}


# --- Model Management ---

@app.get("/v1/models", dependencies=[Depends(auth.validate_api_key)])
async def get_models():
    return await models.list_models()


@app.post("/v1/models/pull", dependencies=[Depends(auth.validate_api_key)])
async def pull_model(req: PullModelRequest):
    return await models.pull_model(req.name)


@app.get("/v1/models/pull/progress", dependencies=[Depends(auth.validate_api_key)])
async def pull_progress(task_id: str):
    result = models.get_pull_progress(task_id)
    if not result:
        raise HTTPException(status_code=404, detail="Task not found")
    return result


@app.delete("/v1/models/{name:path}", dependencies=[Depends(auth.validate_api_key)])
async def delete_model(name: str):
    return await models.delete_model(name)


@app.get("/v1/models/{name:path}/info", dependencies=[Depends(auth.validate_api_key)])
async def get_model_info(name: str):
    return await models.model_info(name)


# --- OpenAI-Compatible Chat Completions ---

@app.post("/v1/chat/completions", dependencies=[Depends(auth.validate_api_key)])
async def chat_completions(req: ChatCompletionRequest):
    return await models.chat_completion(req.model_dump(exclude_none=True))


# --- API Key Management ---

@app.post("/v1/keys", dependencies=[Depends(auth.validate_api_key)])
async def create_key(req: CreateKeyRequest):
    key = auth.create_api_key(req.name)
    return {"api_key": key, "name": req.name, "message": "Save this key — it won't be shown again"}


@app.get("/v1/keys", dependencies=[Depends(auth.validate_api_key)])
async def list_keys():
    return {"keys": auth.list_api_keys()}


@app.post("/v1/keys/revoke", dependencies=[Depends(auth.validate_api_key)])
async def revoke_key(req: RevokeKeyRequest):
    if auth.revoke_api_key(req.key_prefix):
        return {"status": "revoked"}
    raise HTTPException(status_code=404, detail="Key not found")


# --- System Monitoring ---

@app.get("/v1/system/stats", dependencies=[Depends(auth.validate_api_key)])
async def system_stats():
    return models.get_system_stats()


# --- Fine-Tuning Proxy ---

class FinetuneJobRequest(BaseModel):
    base_model: str
    dataset_path: str
    dataset_format: str = "alpaca"
    output_model_name: str = "custom-model"
    max_seq_length: int = 2048
    load_in_4bit: bool = True
    lora_r: int = 16
    lora_alpha: int = 16
    epochs: int = 3
    batch_size: int = 2
    gradient_accumulation_steps: int = 4
    learning_rate: float = 2e-4
    warmup_steps: int = 5
    quantization: str = "q4_k_m"


@app.post("/v1/finetune/jobs", dependencies=[Depends(auth.validate_api_key)])
async def create_finetune_job(req: FinetuneJobRequest):
    async with httpx.AsyncClient() as client:
        resp = await client.post(f"{FINETUNE_HOST}/jobs", json=req.model_dump())
        resp.raise_for_status()
        return resp.json()


@app.get("/v1/finetune/jobs", dependencies=[Depends(auth.validate_api_key)])
async def list_finetune_jobs():
    async with httpx.AsyncClient() as client:
        resp = await client.get(f"{FINETUNE_HOST}/jobs")
        resp.raise_for_status()
        return resp.json()


@app.get("/v1/finetune/jobs/{job_id}/status", dependencies=[Depends(auth.validate_api_key)])
async def finetune_job_status(job_id: str):
    async with httpx.AsyncClient() as client:
        resp = await client.get(f"{FINETUNE_HOST}/jobs/{job_id}/status")
        if resp.status_code == 404:
            raise HTTPException(status_code=404, detail="Job not found")
        resp.raise_for_status()
        return resp.json()


@app.get("/v1/finetune/jobs/{job_id}/logs", dependencies=[Depends(auth.validate_api_key)])
async def finetune_job_logs(job_id: str):
    async with httpx.AsyncClient() as client:
        resp = await client.get(f"{FINETUNE_HOST}/jobs/{job_id}/logs")
        if resp.status_code == 404:
            raise HTTPException(status_code=404, detail="Log not found")
        resp.raise_for_status()
        return resp.json()


@app.post("/v1/finetune/jobs/{job_id}/stop", dependencies=[Depends(auth.validate_api_key)])
async def stop_finetune_job(job_id: str):
    async with httpx.AsyncClient() as client:
        resp = await client.post(f"{FINETUNE_HOST}/jobs/{job_id}/stop")
        if resp.status_code == 404:
            raise HTTPException(status_code=404, detail="Job not running")
        resp.raise_for_status()
        return resp.json()


@app.get("/v1/finetune/datasets", dependencies=[Depends(auth.validate_api_key)])
async def list_finetune_datasets():
    async with httpx.AsyncClient() as client:
        resp = await client.get(f"{FINETUNE_HOST}/datasets")
        resp.raise_for_status()
        return resp.json()


@app.get("/v1/finetune/datasets/{name}", dependencies=[Depends(auth.validate_api_key)])
async def get_dataset(name: str):
    async with httpx.AsyncClient() as client:
        resp = await client.get(f"{FINETUNE_HOST}/datasets/{name}")
        if resp.status_code == 404:
            raise HTTPException(status_code=404, detail="Dataset not found")
        resp.raise_for_status()
        return resp.json()


class CreateDatasetRequest(BaseModel):
    name: str
    entries: list = []


@app.post("/v1/finetune/datasets", dependencies=[Depends(auth.validate_api_key)])
async def create_dataset(req: CreateDatasetRequest):
    async with httpx.AsyncClient() as client:
        resp = await client.post(f"{FINETUNE_HOST}/datasets", json=req.model_dump())
        if resp.status_code == 409:
            raise HTTPException(status_code=409, detail="Dataset already exists")
        resp.raise_for_status()
        return resp.json()


class UpdateDatasetRequest(BaseModel):
    entries: list


@app.put("/v1/finetune/datasets/{name}", dependencies=[Depends(auth.validate_api_key)])
async def update_dataset(name: str, req: UpdateDatasetRequest):
    async with httpx.AsyncClient() as client:
        resp = await client.put(f"{FINETUNE_HOST}/datasets/{name}", json=req.model_dump())
        if resp.status_code == 404:
            raise HTTPException(status_code=404, detail="Dataset not found")
        resp.raise_for_status()
        return resp.json()


@app.delete("/v1/finetune/datasets/{name}", dependencies=[Depends(auth.validate_api_key)])
async def delete_dataset(name: str):
    async with httpx.AsyncClient() as client:
        resp = await client.delete(f"{FINETUNE_HOST}/datasets/{name}")
        if resp.status_code == 404:
            raise HTTPException(status_code=404, detail="Dataset not found")
        resp.raise_for_status()
        return resp.json()


class AddEntryRequest(BaseModel):
    entry: dict


@app.post("/v1/finetune/datasets/{name}/entries", dependencies=[Depends(auth.validate_api_key)])
async def add_dataset_entry(name: str, req: AddEntryRequest):
    async with httpx.AsyncClient() as client:
        resp = await client.post(f"{FINETUNE_HOST}/datasets/{name}/entries", json=req.model_dump())
        if resp.status_code == 404:
            raise HTTPException(status_code=404, detail="Dataset not found")
        resp.raise_for_status()
        return resp.json()


class UpdateEntryRequest(BaseModel):
    entry: dict


@app.put("/v1/finetune/datasets/{name}/entries/{index}", dependencies=[Depends(auth.validate_api_key)])
async def update_dataset_entry(name: str, index: int, req: UpdateEntryRequest):
    async with httpx.AsyncClient() as client:
        resp = await client.put(f"{FINETUNE_HOST}/datasets/{name}/entries/{index}", json=req.model_dump())
        if resp.status_code == 404:
            raise HTTPException(status_code=404, detail="Dataset not found")
        resp.raise_for_status()
        return resp.json()


@app.delete("/v1/finetune/datasets/{name}/entries/{index}", dependencies=[Depends(auth.validate_api_key)])
async def delete_dataset_entry(name: str, index: int):
    async with httpx.AsyncClient() as client:
        resp = await client.delete(f"{FINETUNE_HOST}/datasets/{name}/entries/{index}")
        if resp.status_code == 404:
            raise HTTPException(status_code=404, detail="Dataset not found")
        resp.raise_for_status()
        return resp.json()


# --- Conversation Memory ---

class SaveConversationRequest(BaseModel):
    model: str
    messages: list[dict]


class ApproveRequest(BaseModel):
    approved: bool


class ExportDatasetRequest(BaseModel):
    format: str = "alpaca"
    name: str = "memory-training-data"


@app.post("/v1/memory/conversations", dependencies=[Depends(auth.validate_api_key)])
async def save_conversation(req: SaveConversationRequest):
    return memory.save_conversation(req.model, req.messages)


@app.get("/v1/memory/conversations", dependencies=[Depends(auth.validate_api_key)])
async def list_conversations(approved_only: bool = False, limit: int = 50):
    return {"conversations": memory.list_conversations(limit=limit, approved_only=approved_only)}


@app.get("/v1/memory/conversations/{cid}", dependencies=[Depends(auth.validate_api_key)])
async def get_conversation(cid: str):
    conv = memory.get_conversation(cid)
    if not conv:
        raise HTTPException(status_code=404, detail="Conversation not found")
    return conv


@app.get("/v1/memory/search", dependencies=[Depends(auth.validate_api_key)])
async def search_memory(q: str, limit: int = 5):
    return {"results": memory.search_conversations(q, limit=limit)}


@app.get("/v1/memory/context", dependencies=[Depends(auth.validate_api_key)])
async def get_memory_context(q: str):
    ctx = memory.get_memory_context(q)
    return {"context": ctx, "has_memory": bool(ctx)}


@app.put("/v1/memory/conversations/{cid}/approve", dependencies=[Depends(auth.validate_api_key)])
async def approve_conversation(cid: str, req: ApproveRequest):
    ok = memory.set_approved(cid, req.approved)
    if not ok:
        raise HTTPException(status_code=404, detail="Conversation not found")
    return {"status": "updated", "approved": req.approved}


@app.delete("/v1/memory/conversations/{cid}", dependencies=[Depends(auth.validate_api_key)])
async def delete_conversation_endpoint(cid: str):
    ok = memory.delete_conversation(cid)
    if not ok:
        raise HTTPException(status_code=404, detail="Conversation not found")
    return {"status": "deleted"}


@app.post("/v1/memory/export", dependencies=[Depends(auth.validate_api_key)])
async def export_memory_as_dataset(req: ExportDatasetRequest):
    entries = memory.export_as_dataset(format=req.format)
    if not entries:
        raise HTTPException(status_code=400, detail="No approved conversations to export")
    dataset_name = req.name if req.name.endswith(".json") else req.name + ".json"
    async with httpx.AsyncClient() as client:
        resp = await client.post(f"{FINETUNE_HOST}/datasets", json={"name": dataset_name, "entries": entries})
        if resp.status_code == 409:
            await client.put(f"{FINETUNE_HOST}/datasets/{dataset_name}", json={"entries": entries})
        elif resp.status_code not in (200, 201):
            resp.raise_for_status()
    return {"name": dataset_name, "entries": len(entries), "format": req.format, "status": "exported"}


# --- User Profile ---

class ProfileRequest(BaseModel):
    name: str = ""
    role: str = ""
    bio: str = ""
    goals: list = []
    projects: list = []
    people: list = []
    interests: list = []
    communication_style: str = "casual"
    response_length: str = "balanced"
    important_facts: str = ""
    custom_instructions: str = ""


class ProfileTrainingRequest(BaseModel):
    dataset_name: str = "my-profile-training"


@app.get("/v1/profile", dependencies=[Depends(auth.validate_api_key)])
async def get_profile():
    p = user_profile.load_profile()
    return {**p, "system_prompt": user_profile.build_system_prompt(p)}


@app.put("/v1/profile", dependencies=[Depends(auth.validate_api_key)])
async def save_profile(req: ProfileRequest):
    p = user_profile.save_profile(req.model_dump())
    return {**p, "system_prompt": user_profile.build_system_prompt(p)}


@app.get("/v1/profile/system-prompt", dependencies=[Depends(auth.validate_api_key)])
async def get_system_prompt():
    p = user_profile.load_profile()
    prompt = user_profile.build_system_prompt(p)
    return {"system_prompt": prompt, "has_profile": bool(p.get("name") or p.get("role"))}


@app.post("/v1/profile/generate-training", dependencies=[Depends(auth.validate_api_key)])
async def generate_profile_training(req: ProfileTrainingRequest):
    p = user_profile.load_profile()
    entries = user_profile.generate_training_data(p)
    if not entries:
        raise HTTPException(status_code=400, detail="Profile is empty — fill in your profile first")
    dataset_name = req.dataset_name if req.dataset_name.endswith(".json") else req.dataset_name + ".json"
    async with httpx.AsyncClient() as client:
        resp = await client.post(f"{FINETUNE_HOST}/datasets", json={"name": dataset_name, "entries": entries})
        if resp.status_code == 409:
            await client.put(f"{FINETUNE_HOST}/datasets/{dataset_name}", json={"entries": entries})
        elif resp.status_code not in (200, 201):
            resp.raise_for_status()
    return {"dataset_name": dataset_name, "entries": len(entries), "status": "ready"}


# --- Web Search (RAG) ---

class SearchRequest(BaseModel):
    query: str
    max_results: int = 5
    fetch_pages: bool = False


class FetchPageRequest(BaseModel):
    url: str


@app.post("/v1/search", dependencies=[Depends(auth.validate_api_key)])
async def web_search(req: SearchRequest):
    import asyncio
    loop = asyncio.get_event_loop()
    results = await loop.run_in_executor(None, search.web_search, req.query, req.max_results)
    context = await loop.run_in_executor(None, search.search_and_build_context, req.query, req.max_results, req.fetch_pages)
    return {"query": req.query, "results": results, "context": context}


@app.post("/v1/search/fetch", dependencies=[Depends(auth.validate_api_key)])
async def fetch_page(req: FetchPageRequest):
    import asyncio
    loop = asyncio.get_event_loop()
    result = await loop.run_in_executor(None, search.fetch_page, req.url)
    return result


# --- Web Scraper (Training Data) ---

class ScrapeRequest(BaseModel):
    url: str
    crawl: bool = False
    max_links: int = 5


class ScrapeToDatasetRequest(BaseModel):
    urls: list[str]
    dataset_name: str = "web-scraped-data"
    format: str = "completion"


@app.post("/v1/scraper/scrape", dependencies=[Depends(auth.validate_api_key)])
async def scrape_url(req: ScrapeRequest):
    import asyncio
    loop = asyncio.get_event_loop()
    if req.crawl:
        links = await loop.run_in_executor(None, scraper.discover_links, req.url, req.max_links)
        all_urls = [req.url] + [l for l in links if l != req.url]
        pages = await loop.run_in_executor(None, scraper.scrape_multiple, all_urls)
    else:
        page = await loop.run_in_executor(None, scraper.scrape_url, req.url)
        pages = [page]
    return {"pages": pages, "count": len(pages)}


@app.post("/v1/scraper/to-dataset", dependencies=[Depends(auth.validate_api_key)])
async def scrape_to_dataset(req: ScrapeToDatasetRequest):
    import asyncio
    loop = asyncio.get_event_loop()
    pages = await loop.run_in_executor(None, scraper.scrape_multiple, req.urls)
    entries = scraper.format_as_training(pages, fmt=req.format)
    if not entries:
        raise HTTPException(status_code=400, detail="No content could be scraped from the provided URLs")
    dataset_name = req.dataset_name if req.dataset_name.endswith(".json") else req.dataset_name + ".json"
    async with httpx.AsyncClient() as client:
        resp = await client.post(f"{FINETUNE_HOST}/datasets", json={"name": dataset_name, "entries": entries})
        if resp.status_code == 409:
            await client.put(f"{FINETUNE_HOST}/datasets/{dataset_name}", json={"entries": entries})
        elif resp.status_code not in (200, 201):
            resp.raise_for_status()
    successful = [p for p in pages if not p.get("error")]
    failed = [p for p in pages if p.get("error")]
    return {
        "dataset_name": dataset_name,
        "entries": len(entries),
        "pages_scraped": len(successful),
        "pages_failed": len(failed),
        "failed_urls": [p["url"] for p in failed],
        "status": "saved",
    }
