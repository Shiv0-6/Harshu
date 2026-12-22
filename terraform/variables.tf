variable "aws_region" {
  description = "AWS region to deploy in"
  type        = string
  default     = "us-east-1"
}

variable "instance_type" {
  description = "EC2 instance type (must be a GPU instance)"
  type        = string
  default     = "g5.xlarge"
}

variable "ami_id" {
  description = "AMI ID - defaults to Ubuntu 22.04 Deep Learning AMI (looked up per region)"
  type        = string
  default     = ""
}

variable "ebs_volume_size" {
  description = "Size of the EBS volume for model storage in GB"
  type        = number
  default     = 200
}

variable "key_name" {
  description = "Name for the SSH key pair"
  type        = string
  default     = "harshu-ai-server"
}

variable "allowed_ssh_cidr" {
  description = "CIDR block allowed to SSH (your IP, e.g. 203.0.113.50/32)"
  type        = string
}

variable "allowed_https_cidrs" {
  description = "CIDR blocks allowed to access HTTPS"
  type        = list(string)
  default     = ["0.0.0.0/0"]
}

variable "project_name" {
  description = "Project name used for tagging resources"
  type        = string
  default     = "harshu-ai"
}
