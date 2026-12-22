#!/bin/bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
TERRAFORM_DIR="$SCRIPT_DIR/../terraform"

INSTANCE_ID=$(cd "$TERRAFORM_DIR" && terraform output -raw instance_id 2>/dev/null)
REGION=$(cd "$TERRAFORM_DIR" && terraform output -raw 2>/dev/null | grep -o 'us-[a-z]*-[0-9]' | head -1 || echo "us-east-1")

if [ -z "$INSTANCE_ID" ]; then
  echo "ERROR: Could not find instance ID. Have you run 'terraform apply'?"
  exit 1
fi

echo "Stopping instance $INSTANCE_ID..."
aws ec2 stop-instances --instance-ids "$INSTANCE_ID" --region "$REGION"

echo "Waiting for instance to stop..."
aws ec2 wait instance-stopped --instance-ids "$INSTANCE_ID" --region "$REGION"

echo ""
echo "=== Server stopped ==="
echo "EBS volume with your models is preserved."
echo "No GPU charges while stopped (only EBS storage costs apply)."
