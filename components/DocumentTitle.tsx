"use client";

import { useLayoutEffect } from "react";

/**
 * Reaplica o título após hidratação.
 * No App Router o metadata do layout às vezes sobrescreve o da página no client.
 */
export function DocumentTitle({ title }: { title: string }) {
  useLayoutEffect(() => {
    if (!title) return;
    document.title = title;
    const a = window.setTimeout(() => {
      document.title = title;
    }, 0);
    const b = window.setTimeout(() => {
      document.title = title;
    }, 100);
    return () => {
      window.clearTimeout(a);
      window.clearTimeout(b);
    };
  }, [title]);
  return null;
}
