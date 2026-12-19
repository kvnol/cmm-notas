import { describe, expect, it } from "vitest";
import {
  capaPodeOtimizar,
  capaUrlOtimizada,
} from "@/lib/capa-url";

describe("capaUrlOtimizada", () => {
  it("reduz Deezer 1000→500", () => {
    const src =
      "https://cdn-images.dzcdn.net/images/cover/abc/1000x1000-000000-80-0-0.jpg";
    expect(capaUrlOtimizada(src, 500)).toBe(
      "https://cdn-images.dzcdn.net/images/cover/abc/500x500-000000-80-0-0.jpg"
    );
  });

  it("reduz Deezer para thumb 250", () => {
    const src =
      "https://e-cdns-images.dzcdn.net/images/cover/xyz/1000x1000-000000-80-0-0.jpg";
    expect(capaUrlOtimizada(src, 250)).toContain("/250x250-");
  });

  it("reduz mzstatic", () => {
    const src =
      "https://is1-ssl.mzstatic.com/image/thumb/Music/v4/xx/1000x1000bb.jpg";
    expect(capaUrlOtimizada(src, 500)).toContain("/500x500bb.jpg");
  });

  it("null / URL estranha", () => {
    expect(capaUrlOtimizada(null)).toBeNull();
    expect(capaUrlOtimizada("https://example.com/a.jpg", 500)).toBe(
      "https://example.com/a.jpg"
    );
  });
});

describe("capaPodeOtimizar", () => {
  it("deezer, mzstatic e gstatic sim; genérico não", () => {
    expect(
      capaPodeOtimizar(
        "https://cdn-images.dzcdn.net/images/cover/a/500x500.jpg"
      )
    ).toBe(true);
    expect(
      capaPodeOtimizar("https://encrypted-tbn0.gstatic.com/images?q=x")
    ).toBe(true);
    expect(capaPodeOtimizar("https://example.com/a.jpg")).toBe(false);
  });
});
