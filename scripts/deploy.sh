#!/bin/bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
PROJECT_DIR="$SCRIPT_DIR/.."
TERRAFORM_DIR="$PROJECT_DIR/terraform"

PUBLIC_IP=$(cd "$TERRAFORM_DIR" && terraform output -raw public_ip 2>/dev/null)
KEY_PATH=$(cd "$TERRAFORM_DIR" && terraform output -raw ssh_private_key_path 2>/dev/null)
REMOTE_DIR="/opt/harshu-ai"

if [ -z "$PUBLIC_IP" ] || [ -z "$KEY_PATH" ]; then
  echo "ERROR: Could not read Terraform outputs. Have you run 'terraform apply'?"
  exit 1
fi

SSH_OPTS="-i $KEY_PATH -o StrictHostKeyChecking=no -o UserKnownHostsFile=/dev/null"

echo "Deploying to $PUBLIC_IP..."

# Copy docker stack to server
echo "Uploading Docker stack..."
rsync -avz --delete \
  -e "ssh $SSH_OPTS" \
  "$PROJECT_DIR/docker/" \
  "ubuntu@$PUBLIC_IP:$REMOTE_DIR/"

# Copy .env file if it exists
if [ -f "$PROJECT_DIR/.env" ]; then
  echo "Uploading .env..."
  scp $SSH_OPTS "$PROJECT_DIR/.env" "ubuntu@$PUBLIC_IP:$REMOTE_DIR/.env"
fi

# Generate self-signed certs if they don't exist, then start services
echo "Starting services..."
ssh $SSH_OPTS "ubuntu@$PUBLIC_IP" << 'REMOTE_SCRIPT'
set -euo pipefail
cd /opt/harshu-ai

# Generate self-signed SSL certs if missing
CERT_DIR="/opt/harshu-ai/certs"
if [ ! -f "$CERT_DIR/selfsigned.crt" ]; then
  echo "Generating self-signed SSL certificate..."
  mkdir -p "$CERT_DIR"
  openssl req -x509 -nodes -days 365 -newkey rsa:2048 \
    -keyout "$CERT_DIR/selfsigned.key" \
    -out "$CERT_DIR/selfsigned.crt" \
    -subj "/CN=harshu-ai-server"
fi

# Create docker volume mount for certs
docker volume create --driver local \
  --opt type=none \
  --opt device="$CERT_DIR" \
  --opt o=bind \
  nginx-certs 2>/dev/null || true

# Pull latest images and restart
docker compose pull
docker compose up -d --build --remove-orphans

echo ""
echo "Services started. Checking health..."
sleep 10
docker compose ps
REMOTE_SCRIPT

echo ""
echo "=== Deployment complete ==="
echo "Web UI:  https://$PUBLIC_IP"
echo "API:     https://$PUBLIC_IP/api/health"
