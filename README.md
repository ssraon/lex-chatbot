# Chatbot Monorepo

This repository contains a React-based chatbot widget that connects to Amazon Lex V2 using Cognito Identity Pool credentials.

## Documentation

- Local setup: [docs/local-setup.md](docs/local-setup.md)
- AWS deployment (Terraform + Lex alias): [docs/aws-deployment.md](docs/aws-deployment.md)
- Third-party website integration: [docs/widget-integration.md](docs/widget-integration.md)

## Quick Start

```bash
npm install
npm run dev
```

Open `http://localhost:5173`.

## Repository Structure

- `apps/web`: React app + embeddable widget build
- `infra/terraform`: AWS infrastructure (Lex, Lambda fulfillment, Cognito)
- `infra/lambda`: Lex fulfillment Lambda source
- `shared`: shared TypeScript types
