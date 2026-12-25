from contextlib import asynccontextmanager

from fastapi import Depends, FastAPI, HTTPException
from pydantic import BaseModel

import auth
import config
import models


@asynccontextmanager
async def lifespan(app: FastAPI):
    import os
    os.makedirs(config.DATA_DIR, exist_ok=True)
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
