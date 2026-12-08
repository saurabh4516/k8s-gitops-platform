variable "aws_region" {
  description = "AWS region for CloudCart infrastructure"
  type        = string
  default     = "ap-south-1"
}

variable "project_name" {
  description = "Project name"
  type        = string
  default     = "cloudcart"
}

variable "environment" {
  description = "Deployment environment"
  type        = string
  default     = "dev"
}

variable "cluster_name" {
  description = "EKS cluster name"
  type        = string
  default     = "cloudcart-eks"
}

variable "kubernetes_version" {
  description = "EKS Kubernetes version"
  type        = string
  default     = "1.37"
}

variable "worker_instance_type" {
  description = "EC2 worker instance type"
  type        = string
  default     = "t3.large"
}

variable "worker_desired_size" {
  description = "Desired number of worker nodes"
  type        = number
  default     = 2
}

variable "worker_min_size" {
  description = "Minimum number of worker nodes"
  type        = number
  default     = 2
}

variable "worker_max_size" {
  description = "Maximum number of worker nodes"
  type        = number
  default     = 2
}

variable "allowed_admin_cidr" {
  description = "Your public IP in CIDR notation, restricted to /32"
  type        = string
  sensitive   = true

  validation {
    condition     = can(cidrnetmask(var.allowed_admin_cidr)) && can(regex("/32$", var.allowed_admin_cidr))
    error_message = "Provide a valid IPv4 address with /32, for example 203.0.113.10/32."
  }
}

variable "ssh_public_key_path" {
  description = "Path to the CloudCart SSH public key"
  type        = string
  default     = "~/.ssh/cloudcart-ansible.pub"
}
