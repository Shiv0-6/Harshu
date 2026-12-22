#!/bin/bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
TERRAFORM_DIR="$SCRIPT_DIR/../terraform"

# Get instance ID from Terraform state
INSTANCE_ID=$(cd "$TERRAFORM_DIR" && terraform output -raw instance_id 2>/dev/null)
REGION=$(cd "$TERRAFORM_DIR" && terraform output -raw 2>/dev/null | grep -o 'us-[a-z]*-[0-9]' | head -1 || echo "us-east-1")
PUBLIC_IP=$(cd "$TERRAFORM_DIR" && terraform output -raw public_ip 2>/dev/null)

if [ -z "$INSTANCE_ID" ]; then
  echo "ERROR: Could not find instance ID. Have you run 'terraform apply'?"
  exit 1
fi

echo "Starting instance $INSTANCE_ID..."
aws ec2 start-instances --instance-ids "$INSTANCE_ID" --region "$REGION"

echo "Waiting for instance to be running..."
aws ec2 wait instance-running --instance-ids "$INSTANCE_ID" --region "$REGION"

echo ""
echo "=== Server is running ==="
echo "Instance ID: $INSTANCE_ID"
echo "Public IP:   $PUBLIC_IP"
echo "Web UI:      https://$PUBLIC_IP"
echo "API:         https://$PUBLIC_IP/api"
echo "SSH:         ssh -i terraform/$( cd "$TERRAFORM_DIR" && terraform output -raw ssh_private_key_path | xargs basename ) ubuntu@$PUBLIC_IP"
echo ""
echo "Note: It may take 1-2 minutes for Docker services to fully start."
