variable "aws_region" {
  description = "AWS region for Lex and Lambda"
  type        = string
  default     = "us-east-1"
}

variable "bot_name" {
  description = "Name for Lex bot"
  type        = string
  default     = "contribution-insights-bot"
}

variable "bot_alias_name" {
  description = "Lex bot alias name"
  type        = string
  default     = "prod"
}

variable "data_file_path" {
  description = "Absolute or relative path to contribution transactions JSON"
  type        = string
  default     = "../../contribution_transactions.json"
}
