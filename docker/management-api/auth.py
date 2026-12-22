import json
import os
import secrets
from datetime import datetime

from fastapi import HTTPException, Security
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

import config

security = HTTPBearer()


def _load_keys() -> dict:
    if not os.path.exists(config.API_KEYS_FILE):
        return {}
    with open(config.API_KEYS_FILE) as f:
        return json.load(f)


def _save_keys(keys: dict):
    os.makedirs(os.path.dirname(config.API_KEYS_FILE), exist_ok=True)
    with open(config.API_KEYS_FILE, "w") as f:
        json.dump(keys, f, indent=2)


def validate_api_key(credentials: HTTPAuthorizationCredentials = Security(security)) -> str:
    token = credentials.credentials

    if config.MASTER_API_KEY and token == config.MASTER_API_KEY:
        return "master"

    keys = _load_keys()
    if token in keys and keys[token].get("active", True):
        return keys[token].get("name", "unknown")

    raise HTTPException(status_code=401, detail="Invalid or revoked API key")


def create_api_key(name: str) -> str:
    key = f"hsk-{secrets.token_urlsafe(32)}"
    keys = _load_keys()
    keys[key] = {
        "name": name,
        "created": datetime.utcnow().isoformat(),
        "active": True,
    }
    _save_keys(keys)
    return key


def list_api_keys() -> list[dict]:
    keys = _load_keys()
    return [
        {"key_prefix": k[:12] + "...", "name": v["name"], "created": v["created"], "active": v["active"]}
        for k, v in keys.items()
    ]


def revoke_api_key(key_prefix: str) -> bool:
    keys = _load_keys()
    for k in keys:
        if k.startswith(key_prefix):
            keys[k]["active"] = False
            _save_keys(keys)
            return True
    return False
