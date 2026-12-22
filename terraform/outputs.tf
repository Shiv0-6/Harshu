output "instance_id" {
  description = "EC2 instance ID (use with start/stop scripts)"
  value       = aws_instance.gpu_server.id
}

output "public_ip" {
  description = "Elastic IP address for the server"
  value       = aws_eip.server_ip.public_ip
}

output "ssh_command" {
  description = "SSH command to connect to the server"
  value       = "ssh -i ${var.key_name}.pem ubuntu@${aws_eip.server_ip.public_ip}"
}

output "web_ui_url" {
  description = "URL to access the Open WebUI"
  value       = "https://${aws_eip.server_ip.public_ip}"
}

output "api_url" {
  description = "URL to access the Management API"
  value       = "https://${aws_eip.server_ip.public_ip}/api"
}

output "ssh_private_key_path" {
  description = "Path to the SSH private key"
  value       = local_file.ssh_private_key.filename
}
