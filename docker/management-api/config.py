import os

OLLAMA_HOST = os.environ.get("OLLAMA_HOST", "http://ollama:11434")
API_SECRET_KEY = os.environ.get("API_SECRET_KEY", "change-me-in-production")
MASTER_API_KEY = os.environ.get("MASTER_API_KEY", "")
DATA_DIR = os.environ.get("DATA_DIR", "/app/data")
API_KEYS_FILE = os.path.join(DATA_DIR, "api_keys.json")

# Dashboard login credentials
DASHBOARD_USERNAME = os.environ.get("DASHBOARD_USERNAME", "admin")
DASHBOARD_PASSWORD = os.environ.get("DASHBOARD_PASSWORD", "changeme")
