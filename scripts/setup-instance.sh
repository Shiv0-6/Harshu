#!/bin/bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
TERRAFORM_DIR="$SCRIPT_DIR/../terraform"

PUBLIC_IP=$(cd "$TERRAFORM_DIR" && terraform output -raw public_ip 2>/dev/null)
KEY_PATH=$(cd "$TERRAFORM_DIR" && terraform output -raw ssh_private_key_path 2>/dev/null)

if [ -z "$PUBLIC_IP" ] || [ -z "$KEY_PATH" ]; then
  echo "ERROR: Could not read Terraform outputs. Have you run 'terraform apply'?"
  exit 1
fi

SSH_OPTS="-i $KEY_PATH -o StrictHostKeyChecking=no -o UserKnownHostsFile=/dev/null"

echo "Checking instance setup at $PUBLIC_IP..."
echo "(The user-data script should have already installed everything. This verifies and fixes if needed.)"
echo ""

ssh $SSH_OPTS "ubuntu@$PUBLIC_IP" << 'REMOTE_SCRIPT'
set -euo pipefail

echo "=== Checking GPU ==="
if nvidia-smi &>/dev/null; then
  nvidia-smi --query-gpu=name,memory.total --format=csv,noheader
else
  echo "WARNING: nvidia-smi not found. GPU drivers may not be installed."
  echo "The Deep Learning AMI should have NVIDIA drivers pre-installed."
fi

echo ""
echo "=== Checking Docker ==="
if docker --version &>/dev/null; then
  docker --version
else
  echo "ERROR: Docker not installed. user-data script may not have finished."
  echo "Check /var/log/user-data.log on the instance."
  exit 1
fi

echo ""
echo "=== Checking NVIDIA Container Toolkit ==="
if docker run --rm --gpus all nvidia/cuda:12.0.0-base-ubuntu22.04 nvidia-smi &>/dev/null; then
  echo "NVIDIA Container Toolkit is working."
else
  echo "WARNING: GPU not accessible from Docker. Check NVIDIA Container Toolkit."
fi

echo ""
echo "=== Checking EBS Model Volume ==="
if mountpoint -q /data/models; then
  echo "Model volume mounted at /data/models"
  df -h /data/models
else
  echo "WARNING: /data/models not mounted. Check user-data.sh logs."
fi

echo ""
echo "=== Setup check complete ==="
REMOTE_SCRIPT

echo ""
echo "If all checks passed, run: ./scripts/deploy.sh"
