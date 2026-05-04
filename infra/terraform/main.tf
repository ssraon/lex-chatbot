terraform {
  required_version = ">= 1.5.0"

  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 5.0"
    }
    archive = {
      source  = "hashicorp/archive"
      version = "~> 2.4"
    }
  }
}

provider "aws" {
  region = var.aws_region
}

locals {
  bot_name            = var.bot_name
  lambda_name         = "${var.bot_name}-fulfillment"
  lambda_zip_out      = "${path.module}/.build/lex-fulfillment.zip"
}

resource "aws_iam_role" "lambda_exec" {
  name = "${local.lambda_name}-role"

  assume_role_policy = jsonencode({
    Version = "2012-10-17"
    Statement = [
      {
        Action = "sts:AssumeRole"
        Effect = "Allow"
        Principal = {
          Service = "lambda.amazonaws.com"
        }
      }
    ]
  })
}

resource "aws_iam_role_policy_attachment" "lambda_basic" {
  role       = aws_iam_role.lambda_exec.name
  policy_arn = "arn:aws:iam::aws:policy/service-role/AWSLambdaBasicExecutionRole"
}

data "archive_file" "lambda_zip" {
  type        = "zip"
  output_path = local.lambda_zip_out

  source {
    filename = "index.mjs"
    content  = file("${path.module}/../lambda/index.mjs")
  }

  source {
    filename = "contribution_transactions.json"
    content  = file(var.data_file_path)
  }
}

resource "aws_lambda_function" "lex_fulfillment" {
  function_name = local.lambda_name
  role          = aws_iam_role.lambda_exec.arn
  runtime       = "nodejs20.x"
  handler       = "index.handler"
  filename      = data.archive_file.lambda_zip.output_path

  source_code_hash = data.archive_file.lambda_zip.output_base64sha256

  depends_on = [aws_iam_role_policy_attachment.lambda_basic]
}

resource "aws_iam_role" "lex_bot" {
  name = "${var.bot_name}-lex-role"

  assume_role_policy = jsonencode({
    Version = "2012-10-17"
    Statement = [
      {
        Action = "sts:AssumeRole"
        Effect = "Allow"
        Principal = {
          Service = "lexv2.amazonaws.com"
        }
      }
    ]
  })
}

resource "aws_iam_role_policy" "lex_logs" {
  name = "${var.bot_name}-lex-logs"
  role = aws_iam_role.lex_bot.id

  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [
      {
        Effect = "Allow"
        Action = [
          "logs:CreateLogGroup",
          "logs:CreateLogStream",
          "logs:PutLogEvents"
        ]
        Resource = "*"
      }
    ]
  })
}

resource "aws_lexv2models_bot" "this" {
  name                        = local.bot_name
  role_arn                    = aws_iam_role.lex_bot.arn
  idle_session_ttl_in_seconds = 300

  data_privacy {
    child_directed = false
  }
}

resource "aws_lexv2models_bot_locale" "en_us" {
  bot_id                           = aws_lexv2models_bot.this.id
  bot_version                      = "DRAFT"
  locale_id                        = "en_US"
  n_lu_intent_confidence_threshold = 0.40
}

resource "aws_lexv2models_intent" "top_contributor" {
  bot_id      = aws_lexv2models_bot.this.id
  bot_version = "DRAFT"
  locale_id   = aws_lexv2models_bot_locale.en_us.locale_id
  name        = "TopContributorIntent"

  sample_utterance {
    utterance = "Who is the top contributor"
  }

  sample_utterance {
    utterance = "Show top donor"
  }

  fulfillment_code_hook {
    enabled = true
  }
}

resource "aws_lexv2models_intent" "top_state" {
  bot_id      = aws_lexv2models_bot.this.id
  bot_version = "DRAFT"
  locale_id   = aws_lexv2models_bot_locale.en_us.locale_id
  name        = "TopStateIntent"

  sample_utterance {
    utterance = "What is the top contribution state"
  }

  sample_utterance {
    utterance = "Which state has the most contributions"
  }

  fulfillment_code_hook {
    enabled = true
  }
}

resource "aws_lexv2models_intent" "top_zip" {
  bot_id      = aws_lexv2models_bot.this.id
  bot_version = "DRAFT"
  locale_id   = aws_lexv2models_bot_locale.en_us.locale_id
  name        = "TopZipIntent"

  sample_utterance {
    utterance = "What is the top contribution zip code"
  }

  sample_utterance {
    utterance = "Top zip for contributions"
  }

  fulfillment_code_hook {
    enabled = true
  }
}

resource "aws_lexv2models_bot_version" "version" {
  bot_id = aws_lexv2models_bot.this.id

  locale_specification = {
    en_US = {
      source_bot_version = "DRAFT"
    }
  }

  depends_on = [
    aws_lexv2models_intent.top_contributor,
    aws_lexv2models_intent.top_state,
    aws_lexv2models_intent.top_zip,
    aws_lexv2models_intent.filer_details,
    aws_lexv2models_slot.filer_id
  ]
}

resource "aws_lambda_permission" "allow_lex" {
  statement_id  = "AllowExecutionFromLex"
  action        = "lambda:InvokeFunction"
  function_name = aws_lambda_function.lex_fulfillment.function_name
  principal     = "lexv2.amazonaws.com"
}

resource "aws_lexv2models_intent" "filer_details" {
  bot_id      = aws_lexv2models_bot.this.id
  bot_version = "DRAFT"
  locale_id   = aws_lexv2models_bot_locale.en_us.locale_id
  name        = "FilerDetailsIntent"

  sample_utterance {
    utterance = "Show the filer details by filer ID"
  }

  sample_utterance {
    utterance = "Get details for {FilerId}"
  }

  sample_utterance {
    utterance = "Filer details for {FilerId}"
  }

  sample_utterance {
    utterance = "Show the filer details"
  }

  fulfillment_code_hook {
    enabled = true
  }
}

resource "aws_lexv2models_slot" "filer_id" {
  bot_id      = aws_lexv2models_bot.this.id
  bot_version = "DRAFT"
  locale_id   = aws_lexv2models_bot_locale.en_us.locale_id
  intent_id   = aws_lexv2models_intent.filer_details.intent_id
  name        = "FilerId"

  slot_type_id = "AMAZON.Number"

  
  value_elicitation_setting {
    slot_constraint = "Required"
    prompt_specification {
      max_retries = 2
      allow_interrupt = true
      message_selection_strategy = "Random"
      
      message_group {
        message {
          plain_text_message {
            value = "What is the Filer ID?"
          }
        }
      }

      prompt_attempts_specification {
        map_block_key = "Initial"
        allow_interrupt = true
        allowed_input_types {
          allow_audio_input = true
          allow_dtmf_input = true
        }
        audio_and_dtmf_input_specification {
          start_timeout_ms = 4000
          audio_specification {
            max_length_ms = 15000
            end_timeout_ms = 640
          }
          dtmf_specification {
            max_length = 513
            end_timeout_ms = 5000
            deletion_character = "*"
            end_character = "#"
          }
        }
        text_input_specification {
            start_timeout_ms = 30000
        }
      }

      prompt_attempts_specification {
        map_block_key = "Retry1"
        allow_interrupt = true
        allowed_input_types {
          allow_audio_input = true
          allow_dtmf_input = true
        }
        audio_and_dtmf_input_specification {
          start_timeout_ms = 4000
          audio_specification {
            max_length_ms = 15000
            end_timeout_ms = 640
          }
          dtmf_specification {
            max_length = 513
            end_timeout_ms = 5000
            deletion_character = "*"
            end_character = "#"
          }
        }
        text_input_specification {
            start_timeout_ms = 30000
        }
      }

      prompt_attempts_specification {
        map_block_key = "Retry2"
        allow_interrupt = true
        allowed_input_types {
          allow_audio_input = true
          allow_dtmf_input = true
        }
        audio_and_dtmf_input_specification {
          start_timeout_ms = 4000
          audio_specification {
            max_length_ms = 15000
            end_timeout_ms = 640
          }
          dtmf_specification {
            max_length = 513
            end_timeout_ms = 5000
            deletion_character = "*"
            end_character = "#"
          }
        }
        text_input_specification {
            start_timeout_ms = 30000
        }
      }
    }
  }
}