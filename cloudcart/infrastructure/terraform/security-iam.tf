# ==========================================
# CLOUDCART SECURITY GROUPS
# ==========================================

resource "aws_security_group" "eks_cluster" {
  name        = "${var.project_name}-eks-cluster-sg"
  description = "Security group for CloudCart EKS control plane"
  vpc_id      = aws_vpc.cloudcart.id

  egress {
    description = "Allow outbound traffic"
    from_port   = 0
    to_port     = 0
    protocol    = "-1"
    cidr_blocks = ["0.0.0.0/0"]
  }

  tags = {
    Name = "${var.project_name}-eks-cluster-sg"
  }
}

resource "aws_security_group" "eks_workers" {
  name        = "${var.project_name}-eks-workers-sg"
  description = "Security group for CloudCart EKS worker nodes"
  vpc_id      = aws_vpc.cloudcart.id

  egress {
    description = "Allow outbound traffic"
    from_port   = 0
    to_port     = 0
    protocol    = "-1"
    cidr_blocks = ["0.0.0.0/0"]
  }

  tags = {
    Name = "${var.project_name}-eks-workers-sg"
  }
}

# ==========================================
# SECURITY GROUP INGRESS RULES
# ==========================================

resource "aws_vpc_security_group_ingress_rule" "cluster_from_workers" {
  security_group_id            = aws_security_group.eks_cluster.id
  referenced_security_group_id = aws_security_group.eks_workers.id
  ip_protocol                  = "tcp"
  from_port                    = 443
  to_port                      = 443
  description                  = "HTTPS from worker nodes to Kubernetes API"
}

resource "aws_vpc_security_group_ingress_rule" "workers_ssh" {
  security_group_id = aws_security_group.eks_workers.id
  cidr_ipv4         = var.allowed_admin_cidr
  ip_protocol       = "tcp"
  from_port         = 22
  to_port           = 22
  description       = "SSH restricted to administrator IP"
}

resource "aws_vpc_security_group_ingress_rule" "workers_self" {
  security_group_id            = aws_security_group.eks_workers.id
  referenced_security_group_id = aws_security_group.eks_workers.id
  ip_protocol                  = "-1"
  description                  = "Worker-to-worker communication"
}

resource "aws_vpc_security_group_ingress_rule" "workers_from_cluster" {
  security_group_id            = aws_security_group.eks_workers.id
  referenced_security_group_id = data.aws_eks_cluster.cloudcart.vpc_config[0].cluster_security_group_id
  ip_protocol                  = "tcp"
  from_port                    = 1025
  to_port                      = 65535
  description                  = "Kubernetes control plane to worker nodes"
}

resource "aws_vpc_security_group_ingress_rule" "workers_https_from_cluster" {
  security_group_id            = aws_security_group.eks_workers.id
  referenced_security_group_id = data.aws_eks_cluster.cloudcart.vpc_config[0].cluster_security_group_id
  ip_protocol                  = "tcp"
  from_port                    = 443
  to_port                      = 443
  description                  = "Kubernetes control plane HTTPS to workers"
}

# ==========================================
# EKS CLUSTER IAM ROLE
# ==========================================

data "aws_iam_policy_document" "eks_cluster_assume_role" {
  statement {
    actions = ["sts:AssumeRole"]

    principals {
      type        = "Service"
      identifiers = ["eks.amazonaws.com"]
    }
  }
}

resource "aws_iam_role" "eks_cluster" {
  name               = "${var.project_name}-eks-cluster-role"
  assume_role_policy = data.aws_iam_policy_document.eks_cluster_assume_role.json
}

resource "aws_iam_role_policy_attachment" "eks_cluster_policy" {
  role       = aws_iam_role.eks_cluster.name
  policy_arn = "arn:aws:iam::aws:policy/AmazonEKSClusterPolicy"
}

# ==========================================
# WORKER NODE IAM ROLE
# ==========================================

data "aws_iam_policy_document" "eks_workers_assume_role" {
  statement {
    actions = ["sts:AssumeRole"]

    principals {
      type        = "Service"
      identifiers = ["ec2.amazonaws.com"]
    }
  }
}

resource "aws_iam_role" "eks_workers" {
  name               = "${var.project_name}-eks-node-role"
  assume_role_policy = data.aws_iam_policy_document.eks_workers_assume_role.json
}

resource "aws_iam_role_policy_attachment" "eks_worker_node_policy" {
  role       = aws_iam_role.eks_workers.name
  policy_arn = "arn:aws:iam::aws:policy/AmazonEKSWorkerNodePolicy"
}

resource "aws_iam_role_policy_attachment" "eks_worker_cni_policy" {
  role       = aws_iam_role.eks_workers.name
  policy_arn = "arn:aws:iam::aws:policy/AmazonEKS_CNI_Policy"
}

resource "aws_iam_role_policy_attachment" "eks_worker_ecr_policy" {
  role       = aws_iam_role.eks_workers.name
  policy_arn = "arn:aws:iam::aws:policy/AmazonEC2ContainerRegistryPullOnly"
}

# ==========================================
# EC2 SSH KEY PAIR
# ==========================================

resource "aws_key_pair" "cloudcart" {
  key_name   = "${var.project_name}-ansible-key"
  public_key = file(pathexpand(var.ssh_public_key_path))

  tags = {
    Name = "${var.project_name}-ansible-key"
  }
}
