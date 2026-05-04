resource "aws_lexv2models_intent" "filer_details" {
  bot_id      = aws_lexv2models_bot.this.id
  bot_version = "DRAFT"
  locale_id   = aws_lexv2models_bot_locale.en_us.locale_id
  name        = "FilerDetailsIntent"

  sample_utterance {
    utterance = "Show the filer details by filer ID"
  }

  sample_utterance {
    utterance = "Filer details for {FilerId}"
  }

  slot {
    name = "FilerId"
    slot_type_id = "AMAZON.Number" # Wait, Amazon built-ins might have specific IDs for intent slot types?
  }
}
