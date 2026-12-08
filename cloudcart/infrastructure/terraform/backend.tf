terraform {
  backend "s3" {
    bucket       = "saurabh-terraform-state-2026-unique123"
    key          = "cloudcart/terraform.tfstate"
    region       = "ap-south-1"
    encrypt      = true
    use_lockfile = true
  }
}
