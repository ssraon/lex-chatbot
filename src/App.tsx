import "./App.css";
import { useEffect, useMemo, useRef, useState, type ChangeEvent, type KeyboardEvent, type ReactNode, useCallback } from "react";
import { RecognizeTextCommand } from "@aws-sdk/client-lex-runtime-v2";
import { lexClient, lexBotId, lexBotAliasId, lexLocaleId } from "./aws-config";

type ChatRole = "assistant" | "user";

interface ChatMessage {
  id: string;
  role: ChatRole;
  text: string;
  timestamp: string;
}

interface StructuredField {
  label: string;
  value: string;
}

export interface AppProps {
  apiBaseUrl?: string;
  assistantName?: string;
  assistantSubtitle?: string;
  welcomeMessage?: string;
  privacyPolicyUrl?: string;
  initiallyOpen?: boolean;
}

const DEFAULT_ERROR_MESSAGE = "Sorry, I am having trouble responding right now. Please try again.";

const DEFAULT_ASSISTANT_NAME = "Texas Ethics Commission";
const DEFAULT_ASSISTANT_SUBTITLE = "Official Virtual Assistant \u00b7 State of Texas";
const DEFAULT_WELCOME_MESSAGE = "Hello.\nYou are now speaking with the Texas Ethics Commission assistant. How can we help you?";

const QUICK_ACTIONS = [
  "Who is the top contributor?",
  "Which state has the highest contributions?",
  "Show me the filer details",
  "What ZIP code has the highest contributions?"
];

const PANEL_CLOSE_MS = 220;
const MAX_INPUT_HEIGHT = 104;
const DETAIL_FIELD_LABELS = new Set(["filer", "donor", "amount", "state", "zip", "contributor"]);

const createId = (): string => {
  if (typeof globalThis.crypto !== "undefined" && typeof globalThis.crypto.randomUUID === "function") {
    return globalThis.crypto.randomUUID();
  }
  return `id-${Date.now()}-${Math.random().toString(16).slice(2)}`;
};

const resizeComposerInput = (el: HTMLTextAreaElement | null): void => {
  if (!el) return;
  el.style.height = "0px";
  el.style.height = `${Math.min(el.scrollHeight, MAX_INPUT_HEIGHT)}px`;
};

const IconFrame = ({ children }: { children: ReactNode }) => (
  <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
    {children}
  </svg>
);

const BrandIcon = () => (
  <svg viewBox="0 0 28 28" fill="none" aria-hidden="true">
    <path d="M14 2.4 23 6v7.1c0 5.2-3.2 9.8-9 12.5-5.8-2.7-9-7.3-9-12.5V6l9-3.6Z" fill="currentColor" />
    <path d="m14 8.1 1.56 3.18 3.51.51-2.54 2.48.6 3.5-3.13-1.65-3.13 1.65.6-3.5-2.54-2.48 3.51-.51L14 8.1Z" fill="#194174" />
    <path d="M10.4 19.7h7.2" stroke="#194174" strokeWidth="1.6" strokeLinecap="round" />
  </svg>
);

const renderMultiline = (text: string) => {
  // Gracefully handle both literal backslash-n and actual newlines
  const normalizedText = text.replace(/\\n/g, "\n");
  const lines = normalizedText.split("\n");

  return lines.map((line, index) => (
    <span key={`${line}-${index}`}>
      {line}
      {index < lines.length - 1 && <br />}
    </span>
  ));
};

const parseStructuredFields = (text: string): StructuredField[] | null => {
  const normalizedText = text.replace(/\\n/g, "\n").trim();
  if (!normalizedText.includes(":")) return null;

  const fragments = normalizedText
    .split(/\n|,\s*(?=[A-Za-z][A-Za-z ]+:\s*)/g)
    .map((part) => part.trim())
    .filter(Boolean);

  if (fragments.length < 2) return null;

  const fields: StructuredField[] = [];
  for (const fragment of fragments) {
    const splitAt = fragment.indexOf(":");
    if (splitAt <= 0) return null;

    const label = fragment.slice(0, splitAt).trim();
    const value = fragment.slice(splitAt + 1).trim();
    if (!label || !value) return null;
    fields.push({ label, value });
  }

  const hasKnownLabel = fields.some((field) => DETAIL_FIELD_LABELS.has(field.label.toLowerCase()));
  return hasKnownLabel ? fields : null;
};

const formatStructuredValue = (field: StructuredField) => {
  if (field.label.toLowerCase() !== "amount") return field.value;
  return field.value.startsWith("$") ? field.value : `$${field.value}`;
};

const buildMessage = (role: ChatRole, text: string, timestamp: string): ChatMessage => ({
  id: createId(),
  role,
  text,
  timestamp
});

const renderPrivacy = (url?: string) => {
  if (!url?.trim()) return <span>Privacy Policy</span>;
  return (
    <a href={url} target="_blank" rel="noreferrer">
      Privacy Policy
    </a>
  );
};

export const App = ({
  assistantName = DEFAULT_ASSISTANT_NAME,
  assistantSubtitle = DEFAULT_ASSISTANT_SUBTITLE,
  welcomeMessage = DEFAULT_WELCOME_MESSAGE,
  privacyPolicyUrl,
  initiallyOpen = false
}: AppProps) => {
  const [message, setMessage] = useState("");
  const [messages, setMessages] = useState<ChatMessage[]>(() => [buildMessage("assistant", welcomeMessage, "Just now")]);
  const [isSending, setIsSending] = useState(false);
  const [isPanelMounted, setIsPanelMounted] = useState(initiallyOpen);
  const [isClosing, setIsClosing] = useState(false);
  const [isMenuOpen, setIsMenuOpen] = useState(false);

  const sessionId = useMemo(() => createId(), []);
  const messagesRef = useRef<HTMLElement>(null);
  const composerInputRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    const panel = messagesRef.current;
    if (panel) {
      panel.scrollTop = panel.scrollHeight;
    }
  }, [messages, isPanelMounted]);

  useEffect(() => {
    if (!isPanelMounted || isClosing) {
      setIsMenuOpen(false);
    }
  }, [isPanelMounted, isClosing]);

  useEffect(() => {
    resizeComposerInput(composerInputRef.current);
  }, [message, isPanelMounted]);

  useEffect(() => {
    if (!isPanelMounted || isClosing || isSending) return;
    const timer = window.setTimeout(() => composerInputRef.current?.focus(), 70);
    return () => window.clearTimeout(timer);
  }, [isPanelMounted, isClosing, isSending]);

  const resetConversation = useCallback(() => {
    setMessages([buildMessage("assistant", welcomeMessage, "Just now")]);
    setIsMenuOpen(false);
  }, [welcomeMessage]);

  const openPanel = useCallback(() => {
    setIsPanelMounted(true);
    setIsClosing(false);
  }, []);

  const closePanel = useCallback(() => {
    if (!isPanelMounted || isClosing) return;

    setIsMenuOpen(false);
    setIsClosing(true);
    window.setTimeout(() => {
      setIsPanelMounted(false);
      setIsClosing(false);
    }, PANEL_CLOSE_MS);
  }, [isPanelMounted, isClosing]);

  const togglePanel = useCallback(() => {
    if (isPanelMounted && !isClosing) {
      closePanel();
    } else {
      openPanel();
    }
  }, [isPanelMounted, isClosing, closePanel, openPanel]);

  const sendMessage = useCallback(async (presetMessage?: string) => {
    const outgoing = (presetMessage ?? message).trim();
    if (!outgoing || isSending) return;

    setIsSending(true);
    setIsMenuOpen(false);
    setMessages((prev) => [...prev, buildMessage("user", outgoing, "Just now")]);

    if (!presetMessage) setMessage("");

    try {
      let answer = DEFAULT_ERROR_MESSAGE;

      if (!lexBotId || !lexBotAliasId || !lexLocaleId) {
        answer = "Bot configuration is missing from the environment variables.";
      } else {
        const response = await lexClient.send(
          new RecognizeTextCommand({
            botId: lexBotId,
            botAliasId: lexBotAliasId,
            localeId: lexLocaleId,
            sessionId,
            text: outgoing,
          })
        );

        if (response.messages && response.messages.length > 0) {
          answer = response.messages[0].content || answer;
        } else if (response.sessionState?.intent?.name === "FallbackIntent") {
          answer = "I'm sorry, I couldn't understand that. Could you rephrase your question?";
        } else {
          answer = "I'm sorry, I couldn't find an answer for that.";
        }
      }

      setMessages((prev) => [...prev, buildMessage("assistant", answer, "Just now")]);
    } catch (error) {
      console.error("Direct Lex call failed:", error);
      setMessages((prev) => [...prev, buildMessage("assistant", DEFAULT_ERROR_MESSAGE, "Just now")]);
    } finally {
      setIsSending(false);
    }
  }, [message, isSending, sessionId]);

  const onInputChange = useCallback((event: ChangeEvent<HTMLTextAreaElement>) => {
    setMessage(event.target.value);
    resizeComposerInput(event.target);
  }, []);

  const onKeyDown = useCallback((event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      void sendMessage();
    }
  }, [sendMessage]);

  const loadingGroupedWithPrevious = messages.length > 0 && messages[messages.length - 1].role === "assistant";

  return (
    <div className={`chatbot-widget${isPanelMounted ? "" : " chatbot-widget-collapsed"}`}>
      {isPanelMounted && (
        <button
          type="button"
          className={`chatbot-backdrop${isClosing ? " chatbot-backdrop-closing" : ""}`}
          aria-label="Close chat"
          onClick={closePanel}
        />
      )}
      {isPanelMounted && (
        <div className={`chatbot-panel${isClosing ? " chatbot-panel-closing" : ""}`}>
          <header className="chatbot-header">
            <div className="chatbot-brand">
              <span className="chatbot-brand-icon">
                <BrandIcon />
              </span>
              <div className="chatbot-brand-copy">
                <p className="chatbot-brand-title">{assistantName}</p>
                <p className="chatbot-brand-subtitle">{assistantSubtitle}</p>
              </div>
            </div>
            <div className="chatbot-header-actions">
              <button
                className="chatbot-icon-button"
                type="button"
                aria-label="Open menu"
                aria-haspopup="menu"
                aria-expanded={isMenuOpen}
                onClick={() => setIsMenuOpen((prev) => !prev)}
              >
                <IconFrame>
                  <path d="M5.5 7.8h13m-13 4.2h13m-13 4.2h13" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" />
                </IconFrame>
              </button>
              <button className="chatbot-icon-button" type="button" aria-label="Close" onClick={closePanel}>
                <IconFrame>
                  <path d="m6.5 6.5 11 11m0-11-11 11" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
                </IconFrame>
              </button>
            </div>
            {isMenuOpen && (
              <div className="chatbot-menu" role="menu" aria-label="Chat options">
                <button className="chatbot-menu-item" type="button" role="menuitem" onClick={resetConversation}>
                  New conversation
                </button>
                <button className="chatbot-menu-item" type="button" role="menuitem" onClick={closePanel}>
                  Minimize
                </button>
              </div>
            )}
          </header>
          <section
            className={`chatbot-body${messages.length === 1 ? " chatbot-body-initial" : ""}`}
            aria-live="polite"
            ref={messagesRef}
          >
            {messages.map((entry, index) => {
              const previous = messages[index - 1];
              const next = messages[index + 1];
              const isGroupedWithPrevious = previous?.role === entry.role;
              const isGroupTail = next?.role !== entry.role;
              const structuredFields = entry.role === "assistant" ? parseStructuredFields(entry.text) : null;

              return (
                <article
                  key={entry.id}
                  className={`chatbot-message chatbot-message-${entry.role}${isGroupedWithPrevious ? " chatbot-message-grouped" : ""}`}
                >
                  <div className="chatbot-bubble">
                    {structuredFields ? (
                      <dl className="chatbot-fact-list">
                        {structuredFields.map((field) => (
                          <div key={`${entry.id}-${field.label}`} className="chatbot-fact-row">
                            <dt className="chatbot-fact-label">{field.label}</dt>
                            <dd className={`chatbot-fact-value${field.label.toLowerCase() === "amount" ? " chatbot-fact-value-amount" : ""}`}>
                              {formatStructuredValue(field)}
                            </dd>
                          </div>
                        ))}
                      </dl>
                    ) : (
                      renderMultiline(entry.text)
                    )}
                  </div>
                  {isGroupTail && (
                    <p className="chatbot-meta">
                      {entry.role === "assistant" ? `${assistantName} AI Agent ${entry.timestamp}` : `You ${entry.timestamp}`}
                    </p>
                  )}
                </article>
              );
            })}
            {isSending && (
              <article
                className={`chatbot-message chatbot-message-assistant chatbot-message-loading${loadingGroupedWithPrevious ? " chatbot-message-grouped" : ""}`}
                aria-live="polite"
              >
                <div className="chatbot-bubble chatbot-bubble-loading" aria-label="Assistant is typing">
                  <span className="chatbot-dot-spinner" aria-hidden="true">
                    <span />
                    <span />
                    <span />
                  </span>
                </div>
                <p className="chatbot-meta">{assistantName} \u2022 AI Agent \u2022 Thinking...</p>
              </article>
            )}
            {messages.length === 1 && (
              <>
                <div className="chatbot-quick-actions" aria-label="Suggested questions">
                  {QUICK_ACTIONS.map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      className="chatbot-quick-action"
                      onClick={() => void sendMessage(prompt)}
                      disabled={isSending}
                    >
                      {prompt}
                    </button>
                  ))}
                </div>
                <p className="chatbot-empty-state">Choose a suggestion or ask your own question below.</p>
              </>
            )}
          </section>
          <footer className="chatbot-footer">
            <div className="chatbot-composer">
              <textarea
                ref={composerInputRef}
                className="chatbot-input"
                value={message}
                onChange={onInputChange}
                onKeyDown={onKeyDown}
                placeholder="Ask about contributors, states, ZIP codes, or filer IDs..."
                aria-label="Ask a question"
                rows={1}
                disabled={isSending}
              />
              <div className="chatbot-tools-row">
                <div className="chatbot-tools">
                  <span className="chatbot-tool" aria-hidden="true">
                    <IconFrame>
                      <path d="M12 4.4a3.3 3.3 0 0 0-3.3 3.3v4.1a3.3 3.3 0 0 0 6.6 0V7.7A3.3 3.3 0 0 0 12 4.4Zm0 13.5v2.3m-4.4-5.1c.6 2 2.2 3.1 4.4 3.1s3.8-1.1 4.4-3.1" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
                    </IconFrame>
                  </span>
                </div>
                <button
                  className="chatbot-send-button"
                  type="button"
                  onClick={() => void sendMessage()}
                  aria-label={isSending ? "Sending message" : "Send message"}
                  aria-busy={isSending}
                  disabled={!message.trim() || isSending}
                >
                  {isSending ? (
                    <span className="chatbot-send-spinner" aria-hidden="true" />
                  ) : (
                    <IconFrame>
                      <path d="M12 5v14m0-14L6.8 10.2M12 5l5.2 5.2" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
                    </IconFrame>
                  )}
                </button>
              </div>
            </div>
            <p className="chatbot-legal">By chatting with us, you agree to our {renderPrivacy(privacyPolicyUrl)}</p>
          </footer>
        </div>
      )}
      <button
        className={`chatbot-collapse-button${isPanelMounted ? "" : " chatbot-launcher-button"}`}
        type="button"
        aria-label={isPanelMounted ? "Collapse widget" : "Open chat widget"}
        onClick={togglePanel}
      >
        {isPanelMounted ? (
          <IconFrame>
            <path d="m7 9.6 5 5 5-5" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
          </IconFrame>
        ) : (
          <IconFrame>
            <path d="M6.9 7h10.2a3.4 3.4 0 0 1 3.4 3.4v3.1a3.4 3.4 0 0 1-3.4 3.4h-3.8l-3.5 2.2v-2.2H6.9a3.4 3.4 0 0 1-3.4-3.4v-3.1A3.4 3.4 0 0 1 6.9 7Z" stroke="currentColor" strokeWidth="1.9" strokeLinejoin="round" />
            <path d="M8.6 11.2h7m-7 2.5h4.6" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" />
            <path d="m17.8 6.1.5 1 .9.2-.7.6.2.9-.9-.5-.9.5.2-.9-.7-.6.9-.2.5-1Z" fill="currentColor" opacity="0.9" />
          </IconFrame>
        )}
      </button>
    </div>
  );
};
