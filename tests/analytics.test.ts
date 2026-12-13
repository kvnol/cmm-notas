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
    global.window = {
      location: { href: "https://padrinhoscmm.com.br/" },
      document: doc,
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
});
