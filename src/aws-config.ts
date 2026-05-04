import { fromCognitoIdentityPool } from "@aws-sdk/credential-provider-cognito-identity";
import { LexRuntimeV2Client } from "@aws-sdk/client-lex-runtime-v2";

const region = import.meta.env.VITE_AWS_REGION || "us-east-1";
const identityPoolId = import.meta.env.VITE_COGNITO_POOL_ID;

export const lexBotId = import.meta.env.VITE_LEX_BOT_ID;
export const lexBotAliasId = import.meta.env.VITE_LEX_BOT_ALIAS_ID;
export const lexLocaleId = import.meta.env.VITE_LEX_LOCALE_ID || "en_US";

if (!identityPoolId) {
  console.warn("VITE_COGNITO_POOL_ID is missing from .env.local");
}

export const awsCredentials = fromCognitoIdentityPool({
    identityPoolId: identityPoolId || "",
    clientConfig: { region }
});

export const lexClient = new LexRuntimeV2Client({
    region,
    credentials: awsCredentials
});
