output "vpc_id" {
  description = "CloudCart VPC ID"
  value       = aws_vpc.cloudcart.id
}

output "public_subnet_ids" {
  description = "CloudCart public subnet IDs"
  value       = aws_subnet.public[*].id
}

output "private_subnet_ids" {
  description = "CloudCart private subnet IDs"
  value       = aws_subnet.private[*].id
}

output "availability_zones" {
  description = "Selected availability zones"
  value       = local.availability_zones
}
