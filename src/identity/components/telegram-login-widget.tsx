"use client";

import { useEffect, useRef } from "react";
import { t } from "@/core/i18n";

type TelegramLoginWidgetProps = {
  botUsername: string;
  authUrl: string;
};

export function TelegramLoginWidget({
  botUsername,
  authUrl
}: TelegramLoginWidgetProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    container.replaceChildren();

    const script = document.createElement("script");
    script.src = "https://telegram.org/js/telegram-widget.js?22";
    script.async = true;
    script.setAttribute("data-telegram-login", botUsername.replace(/^@/, ""));
    script.setAttribute("data-size", "large");
    script.setAttribute("data-radius", "10");
    script.setAttribute("data-auth-url", authUrl);
    script.setAttribute("data-request-access", "write");

    container.appendChild(script);

    return () => {
      container.replaceChildren();
    };
  }, [authUrl, botUsername]);

  return (
    <div
      ref={containerRef}
      className="flex min-h-10 items-center justify-center"
      aria-label={t("auth.telegramLoginAria")}
    />
  );
}
