# ==========================================
# CLOUDCART EKS CLUSTER
# ==========================================

resource "aws_eks_cluster" "cloudcart" {
  name     = var.cluster_name
  role_arn = aws_iam_role.eks_cluster.arn
  version  = var.kubernetes_version

  vpc_config {
    subnet_ids = aws_subnet.private[*].id

    security_group_ids = [
      aws_security_group.eks_cluster.id
    ]

    endpoint_private_access = true
    endpoint_public_access  = true

    public_access_cidrs = [
      var.allowed_admin_cidr
    ]
  }

  access_config {
    authentication_mode                         = "API_AND_CONFIG_MAP"
    bootstrap_cluster_creator_admin_permissions = true
  }

  depends_on = [
    aws_iam_role_policy_attachment.eks_cluster_policy
  ]

  tags = {
    Name = var.cluster_name
  }
}

# ==========================================
# WORKER NODE LAUNCH TEMPLATE
# ==========================================

resource "aws_launch_template" "cloudcart_workers" {
  name = "${var.project_name}-workers-template"

  key_name = aws_key_pair.cloudcart.key_name

  vpc_security_group_ids = [
    aws_security_group.eks_workers.id
  ]

  block_device_mappings {
    device_name = "/dev/xvda"

    ebs {
      volume_size           = 20
      volume_type           = "gp3"
      encrypted             = true
      delete_on_termination = true
    }
  }

  metadata_options {
    http_endpoint               = "enabled"
    http_tokens                 = "required"
    http_put_response_hop_limit = 2
  }

  tag_specifications {
    resource_type = "instance"

    tags = {
      Name = "${var.project_name}-worker"
    }
  }

  tags = {
    Name = "${var.project_name}-workers-template"
  }
}

# ==========================================
# EKS MANAGED WORKER NODE GROUP
# ==========================================

resource "aws_eks_node_group" "cloudcart_workers" {
  cluster_name    = aws_eks_cluster.cloudcart.name
  node_group_name = "${var.project_name}-workers"
  node_role_arn   = aws_iam_role.eks_workers.arn

  subnet_ids = aws_subnet.public[*].id

  instance_types = [
    var.worker_instance_type
  ]

  capacity_type = "ON_DEMAND"
  ami_type      = "AL2023_x86_64_STANDARD"

  scaling_config {
    desired_size = var.worker_desired_size
    min_size     = var.worker_min_size
    max_size     = var.worker_max_size
  }

  launch_template {
    id      = aws_launch_template.cloudcart_workers.id
    version = aws_launch_template.cloudcart_workers.latest_version
  }

  update_config {
    max_unavailable = 1
  }

  depends_on = [
    aws_iam_role_policy_attachment.eks_worker_node_policy,
    aws_iam_role_policy_attachment.eks_worker_cni_policy,
    aws_iam_role_policy_attachment.eks_worker_ecr_policy,
    aws_eks_cluster.cloudcart,
    aws_vpc_security_group_ingress_rule.workers_ssh,
    aws_vpc_security_group_ingress_rule.workers_self,
    aws_vpc_security_group_ingress_rule.workers_from_cluster,
    aws_vpc_security_group_ingress_rule.workers_https_from_cluster
  ]

  tags = {
    Name = "${var.project_name}-workers"
  }
}

# Retrieve the primary security group created by EKS.
data "aws_eks_cluster" "cloudcart" {
  name = aws_eks_cluster.cloudcart.name

  depends_on = [
    aws_eks_cluster.cloudcart
  ]
}
