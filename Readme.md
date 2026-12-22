# Harshu AI - Self-Hosted AI Server on AWS

Run any open-source LLM (LLaMA, Mistral, Qwen, Mixtral, etc.) on your own AWS GPU instance. No rate limits, no subscriptions, no data leaving your server.

---

## What You Get

- **Chat UI** — A full ChatGPT-like web interface (Open WebUI) with conversation history, model switching, file uploads, and more
- **Management Dashboard** — Dark-themed control panel to manage models, API keys, monitor server status, and test completions in a playground
- **OpenAI-Compatible API** — Use from Postman, Python, JavaScript, or any tool that supports the OpenAI API format
- **Multiple Models** — Pull and swap between any Ollama-supported model with one command
- **API Key Auth** — Secure your API with generated keys; web UI has its own login system
- **Cost Control** — Start/stop the GPU instance manually; only pay when you're using it
- **Persistent Storage** — Models are stored on a separate EBS volume that survives instance stop/start

---

## Architecture

```
You (Browser / Postman / Code)
         │
         ▼
┌─────────────────────────────────────────────────────┐
│  AWS EC2 GPU Instance                                │
│                                                      │
│  ┌──────────┐  ┌──────────┐  ┌───────────────────┐  │
│  │  Nginx   │→ │ Open     │→ │  Ollama           │  │
│  │  (SSL)   │  │ WebUI    │  │  (Model Server)   │  │
│  │  :443    │  │ :3000    │  │  :11434           │  │
│  │          │  └──────────┘  │  LLaMA, Mistral,  │  │
│  │          │                │  Qwen, etc.        │  │
│  │          │→ ┌───────────┐ └───────────────────┘  │
│  │          │  │ Mgmt API  │         ↑               │
│  │          │  │ (FastAPI) │─────────┘               │
│  │          │  │ :8000     │                         │
│  │          │→ ┌───────────┐                         │
│  │          │  │ Dashboard │                         │
│  │          │  │ (React)   │                         │
│  │          │  │ :5173     │                         │
│  └──────────┘  └───────────┘                         │
│                                                      │
│  ┌──────────────────────────────────────────────┐    │
│  │  EBS Volume (200GB) - /data/models           │    │
│  │  Persists across stop/start                  │    │
│  └──────────────────────────────────────────────┘    │
└─────────────────────────────────────────────────────┘
```

| Component | Purpose |
|-----------|---------|
| **Nginx** | SSL termination, routes `/` to Web UI, `/api/` to Management API, `/dashboard/` to Dashboard |
| **Open WebUI** | ChatGPT-like interface with built-in login, conversation history, model selector |
| **Dashboard** | React management UI — server status, model management, API keys, chat playground |
| **Ollama** | Serves LLMs with GPU acceleration, OpenAI-compatible API, model management |
| **Management API** | FastAPI wrapper adding API key auth, model pull/delete, usage status |
| **EBS Volume** | 200GB persistent disk so models survive instance stop/start |

---

## Prerequisites

You need these installed on your **local machine** (the one you'll deploy from):

| Tool | Version | What It's For | Install |
|------|---------|---------------|---------|
| **AWS CLI** | v2+ | Start/stop instance, Terraform auth | [Install Guide](https://docs.aws.amazon.com/cli/latest/userguide/getting-started-install.html) |
| **Terraform** | v1.5+ | Provision AWS infrastructure | [Install Guide](https://developer.hashicorp.com/terraform/install) |
| **Git** | any | Clone this repo | [Install Guide](https://git-scm.com/downloads) |
| **SSH client** | any | Connect to the instance | Built into macOS/Linux; Windows: use Git Bash or WSL |
| **rsync** | any | Deploy files to server | Built into macOS/Linux; Windows: included in Git Bash |

### AWS Account Requirements

- An **AWS account** with billing enabled
- An **IAM user** with these permissions (or use AdministratorAccess for simplicity):
  - `ec2:*` (instances, VPCs, security groups, EBS, Elastic IPs)
  - `iam:CreateRole`, `iam:CreateInstanceProfile`, `iam:PassRole`
- **GPU instance quota** — By default, AWS gives you 0 quota for GPU instances. You must request a quota increase:
  1. Go to **AWS Console → Service Quotas → Amazon EC2**
  2. Search for **"Running On-Demand G and VT instances"** (for g5.xlarge)
  3. Request a quota increase to at least **4 vCPUs** (g5.xlarge uses 4)
  4. Approval usually takes 1-24 hours

### AWS CLI Configuration

```bash
aws configure
# Enter your Access Key ID, Secret Access Key, region (us-east-1), output format (json)
```

---

## Quick Start

### Step 1: Clone and Configure

```bash
git clone <your-repo-url>
cd Harshu

# Create your environment file
cp .env.example .env
```

Edit `.env` and fill in:
```bash
# Generate random keys:
# Linux/macOS:
openssl rand -hex 32    # Use output for WEBUI_SECRET_KEY
openssl rand -hex 32    # Use output for API_SECRET_KEY
openssl rand -base64 32 # Use output for MASTER_API_KEY

# Windows (PowerShell):
[Convert]::ToBase64String((1..32 | ForEach-Object { Get-Random -Max 256 }) -as [byte[]])
```

### Step 2: Provision AWS Infrastructure

```bash
cd terraform

# Create your variables file
cp terraform.tfvars.example terraform.tfvars
```

Edit `terraform.tfvars`:
```hcl
aws_region       = "us-east-1"
instance_type    = "g5.xlarge"      # See "Instance Types" section below
ebs_volume_size  = 200              # GB for model storage
allowed_ssh_cidr = "YOUR_IP/32"     # Find your IP: curl ifconfig.me
```

```bash
# Initialize and deploy
terraform init
terraform plan      # Review what will be created
terraform apply     # Type 'yes' to confirm

# Save the outputs — you'll need the IP and instance ID
terraform output
```

### Step 3: Wait for Instance Bootstrap

The instance runs a setup script on first boot (installs Docker, NVIDIA Container Toolkit, formats EBS). This takes **3-5 minutes**.

```bash
# Check if setup is complete
cd ..
bash scripts/setup-instance.sh
```

You should see:
- GPU detected (e.g., "NVIDIA A10G, 24576 MiB")
- Docker version
- NVIDIA Container Toolkit working
- Model volume mounted

### Step 4: Deploy the Application

```bash
bash scripts/deploy.sh
```

This uploads the Docker stack and starts all services. First deploy takes ~5 minutes (pulling Docker images).

### Step 5: Access Your Server

```
Web UI:     https://<your-elastic-ip>
Dashboard:  https://<your-elastic-ip>/dashboard/
API:        https://<your-elastic-ip>/api/health
```

> **Note:** The first time you visit the Web UI, your browser will warn about the self-signed SSL certificate. Click "Advanced" → "Proceed" to continue. See "Setting Up Let's Encrypt" below for a proper certificate.

1. **Create an admin account** on the Open WebUI signup page
2. **Pull your first model** — in the Open WebUI settings or via API:

```bash
# Via API (using your MASTER_API_KEY from .env)
curl -k -X POST https://<your-ip>/api/v1/models/pull \
  -H "Authorization: Bearer YOUR_MASTER_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"name": "llama3.2"}'
```

3. **Open the Dashboard** at `https://<your-ip>/dashboard/` — log in with your `MASTER_API_KEY`, then pull models and manage keys from the UI
4. Start chatting!

---

## Management Dashboard

The dashboard is a React-based control panel at `https://<your-ip>/dashboard/`. It provides:

| Page | What It Does |
|------|-------------|
| **Dashboard** | Server health, Ollama status, model count, storage usage |
| **Models** | Pull new models (with popular model quick-picks), view installed models, delete models |
| **API Keys** | Create named API keys, view all keys, revoke keys |
| **Playground** | Test chat completions against any installed model with temperature control |

You log in with your `MASTER_API_KEY` or any generated API key. The sidebar also has a quick link to Open WebUI for chat.

---

## Managing Your Server

### Start / Stop (Save Money)

```bash
# Stop the server (no GPU charges, models are preserved on EBS)
bash scripts/stop-server.sh

# Start it back up
bash scripts/start-server.sh
```

**Cost when stopped:** Only EBS storage (~$16/month for 200GB gp3)
**Cost when running:** Instance cost (see table below) + EBS

### Redeploy After Code Changes

```bash
bash scripts/deploy.sh
```

---

## API Reference

All API endpoints require an `Authorization: Bearer <api-key>` header.

Use your `MASTER_API_KEY` from `.env`, or create new keys via the API.

### Health Check

```
GET /api/health
```
No auth required. Returns `{"status": "ok"}`.

### Server Status

```
GET /api/v1/status
```
Returns Ollama connection status and number of loaded models.

### List Models

```
GET /api/v1/models
```
Returns all models available on the server.

**Example Response:**
```json
{
  "models": [
    {
      "name": "llama3.2:latest",
      "size": 4661224676,
      "digest": "a6990ed6be41...",
      "modified_at": "2024-12-20T10:30:00Z"
    }
  ]
}
```

### Pull a Model

```
POST /api/v1/models/pull
Content-Type: application/json

{"name": "mistral"}
```

This downloads the model from the Ollama registry. Large models (70B+) can take 10-30 minutes.

**Popular model names:**
| Model | Pull Name | Size |
|-------|-----------|------|
| LLaMA 3.2 3B | `llama3.2` | ~2GB |
| LLaMA 3.2 8B | `llama3.2:8b` | ~4.7GB |
| Mistral 7B | `mistral` | ~4.1GB |
| Qwen 2.5 7B | `qwen2.5` | ~4.4GB |
| Gemma 2 9B | `gemma2` | ~5.4GB |
| LLaMA 3.1 70B | `llama3.1:70b` | ~40GB |
| Mixtral 8x7B | `mixtral` | ~26GB |
| DeepSeek V3 | `deepseek-v3` | varies |
| CodeLlama 34B | `codellama:34b` | ~19GB |

Full list: [Ollama Model Library](https://ollama.com/library)

### Delete a Model

```
DELETE /api/v1/models/{model_name}
```

### Model Info

```
GET /api/v1/models/{model_name}/info
```

### Chat Completions (OpenAI-Compatible)

```
POST /api/v1/chat/completions
Content-Type: application/json

{
  "model": "llama3.2",
  "messages": [
    {"role": "system", "content": "You are a helpful assistant."},
    {"role": "user", "content": "Explain quantum computing in simple terms."}
  ],
  "temperature": 0.7,
  "max_tokens": 1000
}
```

**Example Response:**
```json
{
  "id": "chatcmpl-123",
  "object": "chat.completion",
  "model": "llama3.2",
  "choices": [
    {
      "index": 0,
      "message": {
        "role": "assistant",
        "content": "Quantum computing uses quantum bits (qubits)..."
      },
      "finish_reason": "stop"
    }
  ],
  "usage": {
    "prompt_tokens": 25,
    "completion_tokens": 150,
    "total_tokens": 175
  }
}
```

### API Key Management

**Create a new key:**
```
POST /api/v1/keys
Content-Type: application/json

{"name": "my-python-app"}
```
Returns: `{"api_key": "hsk-abc123...", "name": "my-python-app"}`

**List keys:**
```
GET /api/v1/keys
```

**Revoke a key:**
```
POST /api/v1/keys/revoke
Content-Type: application/json

{"key_prefix": "hsk-abc123..."}
```

---

## Using with Python (OpenAI SDK)

Since the API is OpenAI-compatible, you can use the official OpenAI Python SDK:

```python
from openai import OpenAI

client = OpenAI(
    base_url="https://<your-ip>/api/v1",
    api_key="YOUR_API_KEY",
)

response = client.chat.completions.create(
    model="llama3.2",
    messages=[
        {"role": "user", "content": "Write a haiku about coding"}
    ],
)

print(response.choices[0].message.content)
```

---

## Using with Postman

1. Create a new **POST** request to `https://<your-ip>/api/v1/chat/completions`
2. Under **Authorization**, select **Bearer Token** and paste your API key
3. Under **Body** → **raw** → **JSON**, paste:
```json
{
  "model": "llama3.2",
  "messages": [
    {"role": "user", "content": "Hello!"}
  ]
}
```
4. Click **Send**

> **Tip:** Disable SSL verification in Postman settings if using self-signed certs (Settings → General → SSL Certificate Verification → OFF)

---

## Instance Types & Costs

| Instance | GPU | VRAM | Best For | On-Demand $/hr | Spot $/hr (est.) |
|----------|-----|------|----------|----------------|------------------|
| g4dn.xlarge | 1x T4 | 16GB | 7B-13B models | ~$0.53 | ~$0.16 |
| g5.xlarge | 1x A10G | 24GB | 7B-30B models | ~$1.01 | ~$0.30 |
| g5.2xlarge | 1x A10G | 24GB | Same + more CPU/RAM | ~$1.21 | ~$0.36 |
| g5.12xlarge | 4x A10G | 96GB | 70B models | ~$5.67 | ~$1.70 |
| p4d.24xlarge | 8x A100 | 320GB | Largest models | ~$32.77 | ~$9.83 |

**Monthly cost estimate (running 4 hours/day):**
- g5.xlarge: ~$124/month ($1.01 × 4hr × 31days)
- Stopped hours: ~$16/month (EBS only)
- **Total: ~$140/month** for a g5.xlarge used 4 hours/day

---

## Project Structure

```
Harshu/
├── terraform/                    # AWS infrastructure as code
│   ├── main.tf                   # VPC, EC2, EBS, security groups, Elastic IP
│   ├── variables.tf              # Configurable parameters
│   ├── outputs.tf                # Instance ID, IP, SSH command
│   ├── user-data.sh              # Instance bootstrap (Docker, NVIDIA, EBS mount)
│   └── terraform.tfvars.example  # Template for your settings
├── docker/                       # Application stack
│   ├── docker-compose.yml        # All services: Ollama, Open WebUI, API, Dashboard, Nginx
│   ├── nginx/
│   │   └── nginx.conf            # Reverse proxy + SSL config
│   ├── management-api/
│   │   ├── Dockerfile            # Python 3.12 container
│   │   ├── main.py               # FastAPI endpoints
│   │   ├── auth.py               # API key management
│   │   ├── models.py             # Ollama API client
│   │   ├── config.py             # Environment config
│   │   └── requirements.txt      # Python dependencies
│   └── dashboard/                # React management UI
│       ├── Dockerfile            # Node build → Nginx static serve
│       ├── package.json          # React + Vite + Tailwind
│       ├── vite.config.js        # Vite config with API proxy
│       └── src/
│           ├── App.jsx           # Routes and auth guards
│           ├── api.js            # API client
│           ├── pages/            # Dashboard, Models, ApiKeys, Playground, Login
│           ├── components/       # Layout, Sidebar, StatusBadge
│           └── context/          # Auth context provider
├── scripts/
│   ├── start-server.sh           # Start the EC2 instance
│   ├── stop-server.sh            # Stop the EC2 instance
│   ├── deploy.sh                 # Upload and start Docker stack
│   └── setup-instance.sh         # Verify instance is ready
├── .env.example                  # Template for secrets
├── .gitignore                    # Keeps secrets and state out of git
└── Readme.md                     # This file
```

---

## Troubleshooting

### "GPU quota exceeded" when running terraform apply
You need to request a GPU instance quota increase in AWS. See the Prerequisites section above.

### Instance started but services aren't responding
SSH into the instance and check:
```bash
# SSH in (use the command from terraform output)
ssh -i terraform/harshu-ai-server.pem ubuntu@<your-ip>

# Check if user-data script finished
cat /var/log/user-data.log

# Check Docker services
cd /opt/harshu-ai
docker compose ps
docker compose logs
```

### Ollama can't see the GPU
```bash
# On the instance:
nvidia-smi                                    # Should show your GPU
docker run --rm --gpus all ollama/ollama ls    # Should work without errors
```

### Model download is slow
Ollama downloads from its CDN. On a g5.xlarge, expect ~100-500 MB/s. A 7B model (4GB) takes about 10-30 seconds; 70B models (40GB) take 5-15 minutes.

### "Certificate not trusted" in browser
This is expected with self-signed certs. Either:
1. Click through the browser warning (Advanced → Proceed)
2. Set up Let's Encrypt (see below)

### Forgot your Open WebUI admin password
```bash
# On the instance:
cd /opt/harshu-ai
docker compose exec open-webui python -c "
from apps.webui.models.auths import Auths
Auths.update_user_password_by_email('your@email.com', 'new-password')
"
```

---

## Setting Up Let's Encrypt (Optional)

For a proper SSL certificate instead of self-signed:

1. **Point a domain to your Elastic IP** (e.g., `ai.yourdomain.com` → A record → your Elastic IP)
2. SSH into the instance and run:
```bash
# Install certbot
sudo apt-get install -y certbot

# Get certificate (stop nginx first)
cd /opt/harshu-ai
docker compose stop nginx
sudo certbot certonly --standalone -d ai.yourdomain.com

# Copy certs to the nginx volume
sudo cp /etc/letsencrypt/live/ai.yourdomain.com/fullchain.pem /opt/harshu-ai/certs/selfsigned.crt
sudo cp /etc/letsencrypt/live/ai.yourdomain.com/privkey.pem /opt/harshu-ai/certs/selfsigned.key

# Restart nginx
docker compose start nginx
```

---

## Destroying Everything

To tear down all AWS resources and stop all charges:

```bash
cd terraform
terraform destroy    # Type 'yes' to confirm
```

This deletes: EC2 instance, EBS volume (and all models), VPC, security group, Elastic IP. **This is irreversible.**

---

## Security Notes

- The `.env` file contains secrets — never commit it to git
- SSH is restricted to your IP only (via `allowed_ssh_cidr`)
- The Management API requires a valid API key for all endpoints except `/health`
- Open WebUI has its own authentication (username/password)
- All traffic goes through Nginx with SSL encryption
- The instance has no public ports except 80 (redirect), 443 (HTTPS), and 22 (SSH from your IP)
