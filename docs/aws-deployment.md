# AWS Deployment

This guide provisions Lex, Lambda fulfillment, and Cognito identity pool resources with Terraform.

## Prerequisites

- AWS account with permissions for Lex V2, Lambda, IAM, Cognito
- AWS CLI configured (`aws configure`)
- Terraform >= 1.5

## 1. Initialize Terraform

```bash
cd infra/terraform
cp terraform.tfvars.example terraform.tfvars
terraform init
```

Optional: edit `terraform.tfvars` before apply.

## 2. Apply infrastructure

```bash
terraform apply
```

Useful outputs:

```bash
terraform output -raw lex_bot_id
terraform output -raw lex_bot_version
terraform output -raw lambda_name
terraform output -raw cognito_identity_pool_id
```

## 3. Create or update Lex alias and web env

Run:

```bash
./create_lex_alias.sh
```

This script:

- creates/updates alias `prod` (or your custom alias)
- attaches the Lambda code hook
- writes `apps/web/.env.local` with all required `VITE_*` values

Optional flags:

```bash
./create_lex_alias.sh --profile <aws-profile>
```

Optional env overrides:

- `LEX_BOT_ALIAS_NAME`
- `LEX_LOCALE_ID`
- `AWS_REGION`

## 4. Build and run web app

From repo root:

```bash
npm install
npm run dev
```

or build production bundle:

```bash
npm --workspace @chatbot/web run build
```

## 5. Verify runtime from CLI (optional)

```bash
aws lexv2-runtime recognize-text \
  --bot-id <LEX_BOT_ID> \
  --bot-alias-id <LEX_BOT_ALIAS_ID> \
  --locale-id en_US \
  --session-id smoke-test \
  --text "Who is the top contributor" \
  --region us-east-1
```

## When You Change Intents/Slots

After changing bot configuration in DRAFT, rebuild/publish and repoint alias:

```bash
terraform apply
./create_lex_alias.sh
```

This keeps your alias and frontend env synchronized.
