output "lex_bot_id" {
  value = aws_lexv2models_bot.this.id
}

output "lex_bot_arn" {
  value = aws_lexv2models_bot.this.arn
}

output "lex_bot_version" {
  value = aws_lexv2models_bot_version.version.bot_version
}

output "lambda_name" {
  value = aws_lambda_function.lex_fulfillment.function_name
}

output "cognito_identity_pool_id" {
  value = aws_cognito_identity_pool.lex_pool.id
}
