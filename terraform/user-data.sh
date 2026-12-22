#!/bin/bash
set -euo pipefail

LOG_FILE="/var/log/user-data.log"
exec > >(tee -a "$LOG_FILE") 2>&1

echo "=== Starting instance bootstrap $(date) ==="

# Wait for cloud-init to finish
cloud-init status --wait

# Format and mount the EBS volume for model storage
DEVICE="/dev/xvdf"
MOUNT_POINT="/data/models"

mkdir -p "$MOUNT_POINT"

if ! blkid "$DEVICE"; then
  echo "Formatting $DEVICE..."
  mkfs.ext4 "$DEVICE"
fi

if ! mountpoint -q "$MOUNT_POINT"; then
  mount "$DEVICE" "$MOUNT_POINT"
  echo "$DEVICE $MOUNT_POINT ext4 defaults,nofail 0 2" >> /etc/fstab
fi

# Install Docker
if ! command -v docker &> /dev/null; then
  echo "Installing Docker..."
  apt-get update
  apt-get install -y apt-transport-https ca-certificates curl software-properties-common
  curl -fsSL https://download.docker.com/linux/ubuntu/gpg | gpg --dearmor -o /usr/share/keyrings/docker-archive-keyring.gpg
  echo "deb [arch=amd64 signed-by=/usr/share/keyrings/docker-archive-keyring.gpg] https://download.docker.com/linux/ubuntu $(lsb_release -cs) stable" > /etc/apt/sources.list.d/docker.list
  apt-get update
  apt-get install -y docker-ce docker-ce-cli containerd.io docker-compose-plugin
  usermod -aG docker ubuntu
fi

# Install NVIDIA Container Toolkit
if ! command -v nvidia-ctk &> /dev/null; then
  echo "Installing NVIDIA Container Toolkit..."
  curl -fsSL https://nvidia.github.io/libnvidia-container/gpgkey | gpg --dearmor -o /usr/share/keyrings/nvidia-container-toolkit-keyring.gpg
  curl -s -L https://nvidia.github.io/libnvidia-container/stable/deb/nvidia-container-toolkit.list | \
    sed 's#deb https://#deb [signed-by=/usr/share/keyrings/nvidia-container-toolkit-keyring.gpg] https://#g' > /etc/apt/sources.list.d/nvidia-container-toolkit.list
  apt-get update
  apt-get install -y nvidia-container-toolkit
  nvidia-ctk runtime configure --runtime=docker
  systemctl restart docker
fi

# Create app directory
APP_DIR="/opt/harshu-ai"
mkdir -p "$APP_DIR"

# Set correct permissions
chown -R ubuntu:ubuntu "$MOUNT_POINT"
chown -R ubuntu:ubuntu "$APP_DIR"

echo "=== Bootstrap complete $(date) ==="
echo "Deploy the Docker stack to $APP_DIR to start the services."
