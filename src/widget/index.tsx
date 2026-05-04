import React from "react";
import ReactDOM from "react-dom/client";
import { App, type AppProps } from "../App";
import widgetStyles from "../App.css?inline";

export interface MountOptions extends AppProps {
  target?: string | HTMLElement;
  shadowDom?: boolean;
  zIndex?: number;
}

const STYLE_MARKER = "data-chatbot-widget-style";
const DEFAULT_Z_INDEX = 2147483000;

const ensureGlobalStyle = () => {
  if (document.head.querySelector(`style[${STYLE_MARKER}]`)) return;

  const style = document.createElement("style");
  style.setAttribute(STYLE_MARKER, "true");
  style.textContent = widgetStyles;
  document.head.appendChild(style);
};

const ensureShadowStyle = (shadowRoot: ShadowRoot) => {
  if (shadowRoot.querySelector(`style[${STYLE_MARKER}]`)) return;

  const style = document.createElement("style");
  style.setAttribute(STYLE_MARKER, "true");
  style.textContent = widgetStyles;
  shadowRoot.appendChild(style);
};

const createFloatingHost = (zIndex: number) => {
  const host = document.createElement("div");
  host.setAttribute("data-chatbot-widget-host", "true");
  host.style.position = "fixed";
  host.style.display = "flex";
  host.style.flexDirection = "column";
  host.style.alignItems = "flex-end";
  host.style.justifyContent = "flex-end";
  host.style.right = "20px";
  host.style.bottom = "20px";
  host.style.zIndex = String(zIndex);
  host.style.maxWidth = "calc(100vw - 24px)";
  document.body.appendChild(host);
  return host;
};

const resolveHost = (target: string | HTMLElement) => {
  if (typeof target === "string") {
    const element = document.querySelector(target);
    if (!element) {
      throw new Error(`Widget target not found: ${target}`);
    }
    return element as HTMLElement;
  }

  return target;
};

const alignMountPointRight = (mountPoint: HTMLElement) => {
  mountPoint.style.width = "100%";
  mountPoint.style.height = "100%";
  mountPoint.style.display = "flex";
  mountPoint.style.flexDirection = "column";
  mountPoint.style.alignItems = "flex-end";
  mountPoint.style.justifyContent = "flex-end";
};

export const mountChatbotWidget = (options: MountOptions = {}) => {
  const {
    target,
    shadowDom = true,
    zIndex = DEFAULT_Z_INDEX,
    apiBaseUrl,
    assistantName,
    assistantSubtitle,
    welcomeMessage,
    privacyPolicyUrl,
    initiallyOpen
  } = options;

  const cleanupHostOnUnmount = !target;
  const host = cleanupHostOnUnmount ? createFloatingHost(zIndex) : resolveHost(target);
  let mountPoint: HTMLElement;

  if (shadowDom) {
    const shadowRoot = host.shadowRoot ?? host.attachShadow({ mode: "open" });
    ensureShadowStyle(shadowRoot);
    mountPoint = document.createElement("div");
    shadowRoot.appendChild(mountPoint);
  } else {
    ensureGlobalStyle();
    mountPoint = document.createElement("div");
    host.appendChild(mountPoint);
  }

  if (target) {
    alignMountPointRight(mountPoint);
  }

  const root = ReactDOM.createRoot(mountPoint);
  root.render(
    <React.StrictMode>
      <App
        apiBaseUrl={apiBaseUrl}
        assistantName={assistantName}
        assistantSubtitle={assistantSubtitle}
        welcomeMessage={welcomeMessage}
        privacyPolicyUrl={privacyPolicyUrl}
        initiallyOpen={initiallyOpen}
      />
    </React.StrictMode>
  );

  return {
    unmount: () => {
      root.unmount();
      mountPoint.remove();
      if (cleanupHostOnUnmount) {
        host.remove();
      }
    }
  };
};
