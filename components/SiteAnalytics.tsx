"use client";
import { Analytics } from "@vercel/analytics/react";
export function SiteAnalytics() {
  return <Analytics beforeSend={event => {
    try {
      const url = new URL(event.url, window.location.origin);
      if (/^\/(?:pergunta|pergunte|admin)(?:\/|$)/.test(url.pathname)) return null;
      return event;
    } catch { return null; }
  }}/>;
}
