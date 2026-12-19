import { afterEach, describe, expect, it, vi } from "vitest";
import { avisarGtagPronto, trackPageView } from "@/lib/analytics";

describe("trackPageView", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    // @ts-expect-error limpa o stub do browser
    delete global.window;
  });

  it("não dispara sem measurement id", () => {
    vi.stubEnv("NEXT_PUBLIC_GA_MEASUREMENT_ID", "");
    const gtag = vi.fn();
    global.window = { gtag } as unknown as Window & typeof globalThis;
    trackPageView("/");
    expect(gtag).not.toHaveBeenCalled();
  });

  it("enfileira a pageview até o gtag existir", () => {
    vi.stubEnv("NEXT_PUBLIC_GA_MEASUREMENT_ID", "G-TEST1234");
    const doc = { title: "Padrinhos CMM" };
    const store = new Map<string, string>([["cmm_analytics_consent", "granted"]]);
    global.window = {
      location: { href: "https://padrinhoscmm.com.br/" },
      document: doc,
      localStorage: {
        getItem: (k: string) => store.get(k) ?? null,
        setItem: (k: string, v: string) => {
          store.set(k, v);
        },
      },
    } as unknown as Window & typeof globalThis;

    trackPageView("/");
    const gtag = vi.fn();
    (global.window as Window).gtag = gtag;
    avisarGtagPronto();

    expect(gtag).toHaveBeenCalledWith(
      "event",
      "page_view",
      expect.objectContaining({
        page_path: "/",
        send_to: "G-TEST1234",
      })
    );
  });

  it("não dispara sem consentimento", () => {
    vi.stubEnv("NEXT_PUBLIC_GA_MEASUREMENT_ID", "G-TEST1234");
    const gtag = vi.fn();
    global.window = {
      gtag,
      localStorage: {
        getItem: () => null,
        setItem: () => undefined,
      },
    } as unknown as Window & typeof globalThis;
    trackPageView("/");
    expect(gtag).not.toHaveBeenCalled();
  });
});
