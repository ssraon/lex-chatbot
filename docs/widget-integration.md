# Widget Integration (Third-Party Website)

This project produces an embeddable widget bundle at:

- `apps/web/dist/chatbot-widget.umd.cjs`

## Before You Build

The widget uses build-time `VITE_*` values for Lex + Cognito.

Make sure `apps/web/.env.local` is correct before building:

- `VITE_AWS_REGION`
- `VITE_COGNITO_POOL_ID`
- `VITE_LEX_BOT_ID`
- `VITE_LEX_BOT_ALIAS_ID`
- `VITE_LEX_LOCALE_ID`

## 1. Build widget bundle

```bash
npm --workspace @chatbot/web run build
```

## 2. Host the bundle

Upload `apps/web/dist/chatbot-widget.umd.cjs` to a public/static location, for example:

- your app static assets bucket
- CDN path
- web server public directory

## 3. Add widget script to third-party site

```html
<script src="http://localhost:5173/chatbot-widget.umd.cjs"></script>
<script>
  const widget = ChatbotWidget.mountChatbotWidget({
    target: "#chat-widget-root", // optional
    shadowDom: true,
    assistantName: "Texas Ethics Commission",
    assistantSubtitle: "Official Virtual Assistant · State of Texas",
    welcomeMessage: "Hello. You are now speaking with the Texas Ethics Commission assistant. How can we help you?",
    privacyPolicyUrl: "https://your-site.example.com/privacy",
    initiallyOpen: true
  });

  // optional teardown:
  // widget.unmount();
</script>
```

If `target` is omitted, the widget renders as a floating launcher at bottom-right.

## 4. Add mount target (if using target)

```html
<div id="chat-widget-root"></div>
```

## 5. Verify in browser

- Script loads successfully (HTTP 200)
- Widget opens and sends messages
- Lex responses return for all intents

## Notes

- Current runtime path uses direct Lex calls from the browser.
- `apiBaseUrl` option is currently unused in `apps/web/src/App.tsx`.
- Build separate bundles per environment if bot IDs/aliases differ.
