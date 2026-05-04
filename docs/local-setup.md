# Local Setup

This project runs a React widget locally and sends chat requests directly to Amazon Lex V2 from the browser using Cognito Identity Pool credentials.

## Prerequisites

- Node.js 20+
- npm 10+
- AWS resources already created (Lex bot, alias, Cognito identity pool)

## 1. Install dependencies

```bash
npm install
```

## 2. Configure environment variables

Create the web env file:

```bash
cp apps/web/.env.example apps/web/.env.local
```

Set these values in `apps/web/.env.local`:

- `VITE_AWS_REGION`
- `VITE_COGNITO_POOL_ID`
- `VITE_LEX_BOT_ID`
- `VITE_LEX_BOT_ALIAS_ID`
- `VITE_LEX_LOCALE_ID` (usually `en_US`)

If you deployed with Terraform, you can auto-generate this file by running:

```bash
cd infra/terraform
./create_lex_alias.sh
```

That script writes `apps/web/.env.local` for you.

## 3. Start local dev server

```bash
npm run dev
```

Open:

- `http://localhost:5173`

## 4. Validate chat flow

Try these prompts:

- `Who is the top contributor?`
- `Which state has the highest contributions?`
- `Show me the filer details` and then provide a filer ID
- `What ZIP code has the highest contributions?`

## Notes

- The current app uses direct Lex Runtime calls from the browser.
- `apiBaseUrl`/`VITE_API_BASE_URL` is not used by the current `App.tsx` runtime path.
