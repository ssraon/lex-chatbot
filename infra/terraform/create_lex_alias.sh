#!/usr/bin/env bash
set -eo pipefail

cd "$(dirname "$0")"

# ---------------------------------------------------------------------------
# Parse arguments
# ---------------------------------------------------------------------------
PROFILE_ARGS=()
while [[ $# -gt 0 ]]; do
  case "$1" in
    --profile) PROFILE_ARGS=(--profile "$2"); shift 2 ;;
    --profile=*) PROFILE_ARGS=(--profile "${1#*=}"); shift ;;
    *) echo "Unknown argument: $1" >&2; exit 1 ;;
  esac
done

# ---------------------------------------------------------------------------
# Dependency checks
# ---------------------------------------------------------------------------
if ! command -v aws >/dev/null 2>&1; then
  echo "aws CLI is required but not found in PATH." >&2; exit 1
fi
if ! command -v terraform >/dev/null 2>&1; then
  echo "terraform is required but not found in PATH." >&2; exit 1
fi

# ---------------------------------------------------------------------------
# Helper: get a terraform output and fail clearly if it is empty/warning text
# ---------------------------------------------------------------------------
tf_output() {
  local key="$1"
  local value
  value="$(terraform output -raw "$key" 2>/dev/null)" || true
  if [[ -z "$value" || "$value" == *$'\n'* || "$value" == *" "* ]]; then
    echo "ERROR: 'terraform output -raw $key' returned no value." >&2
    echo "       Run 'terraform apply' first, then re-run this script." >&2
    exit 1
  fi
  printf '%s' "$value"
}

# ---------------------------------------------------------------------------
# Resolve config
# ---------------------------------------------------------------------------
BOT_ID="${LEX_BOT_ID:-$(tf_output lex_bot_id)}"
BOT_VERSION="${LEX_BOT_VERSION:-$(tf_output lex_bot_version)}"
LAMBDA_NAME="${LEX_LAMBDA_NAME:-$(tf_output lambda_name)}"
REGION="${AWS_REGION:-${LEX_AWS_REGION:-us-east-1}}"
ALIAS_NAME="${LEX_BOT_ALIAS_NAME:-prod}"
LOCALE_ID="${LEX_LOCALE_ID:-en_US}"
COGNITO_POOL_ID="${COGNITO_POOL_ID:-$(tf_output cognito_identity_pool_id)}"

LAMBDA_ARN="$(aws lambda get-function \
  --function-name "$LAMBDA_NAME" \
  --region "$REGION" \
  "${PROFILE_ARGS[@]}" \
  --query "Configuration.FunctionArn" \
  --output text)"

LOCALE_SETTINGS="{\"${LOCALE_ID}\":{\"enabled\":true,\"codeHookSpecification\":{\"lambdaCodeHook\":{\"lambdaARN\":\"${LAMBDA_ARN}\",\"codeHookInterfaceVersion\":\"1.0\"}}}}"

EXISTING_ALIAS_ID="$(aws lexv2-models list-bot-aliases \
  --bot-id "$BOT_ID" \
  --region "$REGION" \
  "${PROFILE_ARGS[@]}" \
  --query "botAliasSummaries[?botAliasName==\`${ALIAS_NAME}\`].botAliasId | [0]" \
  --output text)"

if [[ "$EXISTING_ALIAS_ID" == "None" || -z "$EXISTING_ALIAS_ID" ]]; then
  echo "Creating Lex alias '${ALIAS_NAME}' for bot ${BOT_ID} v${BOT_VERSION} in ${REGION}"
  ALIAS_ID="$(aws lexv2-models create-bot-alias \
    --bot-id "$BOT_ID" \
    --bot-alias-name "$ALIAS_NAME" \
    --bot-version "$BOT_VERSION" \
    --bot-alias-locale-settings "$LOCALE_SETTINGS" \
    --region "$REGION" \
    "${PROFILE_ARGS[@]}" \
    --query "botAliasId" \
    --output text)"
else
  echo "Updating existing Lex alias '${ALIAS_NAME}' (${EXISTING_ALIAS_ID})"
  ALIAS_ID="$EXISTING_ALIAS_ID"
  aws lexv2-models update-bot-alias \
    --bot-id "$BOT_ID" \
    --bot-alias-id "$ALIAS_ID" \
    --bot-alias-name "$ALIAS_NAME" \
    --bot-version "$BOT_VERSION" \
    --bot-alias-locale-settings "$LOCALE_SETTINGS" \
    --region "$REGION" \
    "${PROFILE_ARGS[@]}" \
    >/dev/null
fi

ENV_FILE="../../apps/web/.env.local"
cat << ENV_EOF > "$ENV_FILE"
VITE_AWS_REGION=$REGION
VITE_COGNITO_POOL_ID=$COGNITO_POOL_ID
VITE_LEX_BOT_ID=$BOT_ID
VITE_LEX_BOT_ALIAS_ID=$ALIAS_ID
VITE_LEX_LOCALE_ID=$LOCALE_ID
ENV_EOF
echo "Written: apps/web/.env.local with Lex and Cognito configuration."

echo ""
echo "LEX_BOT_ID=$BOT_ID"
echo "LEX_BOT_ALIAS_ID=$ALIAS_ID"
echo "LEX_LOCALE_ID=$LOCALE_ID"
echo "AWS_REGION=$REGION"
echo "COGNITO_POOL_ID=$COGNITO_POOL_ID"
echo ""
echo "All done. Run: npm run dev"
