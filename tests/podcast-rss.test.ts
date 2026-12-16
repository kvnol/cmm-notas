import { describe, expect, it } from "vitest";
import { episodioDoTitulo, parsePodcastRss } from "@/lib/podcast-rss";

const AMOSTRA = `<?xml version="1.0"?>
<rss><channel>
<item>
  <title><![CDATA[CMM #794 - U2: Carnaval de Luz]]></title>
  <link>https://example.com/794</link>
  <enclosure url="https://cdn.example/794.mp3" length="1" type="audio/mpeg"/>
  <itunes:duration>01:29:35</itunes:duration>
  <itunes:episode>794</itunes:episode>
</item>
<item>
  <title><![CDATA[CMM #727 - The Doors: Morrison Hotel]]></title>
  <enclosure url="https://cdn.example/727.mp3" type="audio/mpeg"/>
</item>
<item>
  <title><![CDATA[Sem número]]></title>
  <enclosure url="https://cdn.example/x.mp3" type="audio/mpeg"/>
</item>
</channel></rss>`;

describe("podcast-rss", () => {
  it("extrai episódio do título", () => {
    expect(episodioDoTitulo("CMM #794 - U2")).toBe(794);
    expect(episodioDoTitulo("CMM 01 - História")).toBe(1);
    expect(episodioDoTitulo("Sem número")).toBeNull();
  });

  it("parseia itunes:episode e fallback do título", () => {
    const mapa = parsePodcastRss(AMOSTRA);
    expect(mapa.get(794)?.audioUrl).toContain("794.mp3");
    expect(mapa.get(794)?.duracao).toBe("01:29:35");
    expect(mapa.get(727)?.audioUrl).toContain("727.mp3");
    expect(mapa.has(0)).toBe(false);
    expect(mapa.size).toBe(2);
  });

  it("prefere CMM #N do título quando itunes:episode está defasado", () => {
    // Caso real do feed: #112 marcado como 111; #111 marcado como 109.
    const xml = `<?xml version="1.0"?>
<rss><channel>
<item>
  <title><![CDATA[CMM #112 - Batalha de Bateristas]]></title>
  <enclosure url="https://cdn.example/112.mp3" type="audio/mpeg"/>
  <itunes:episode>111</itunes:episode>
</item>
<item>
  <title><![CDATA[CMM #111 - Megadeth: Rust in Peace]]></title>
  <enclosure url="https://cdn.example/111.mp3" type="audio/mpeg"/>
  <itunes:episode>109</itunes:episode>
</item>
</channel></rss>`;
    const mapa = parsePodcastRss(xml);
    expect(mapa.get(111)?.titulo).toContain("Rust in Peace");
    expect(mapa.get(111)?.audioUrl).toContain("111.mp3");
    expect(mapa.get(112)?.titulo).toContain("Batalha de Bateristas");
    expect(mapa.get(112)?.audioUrl).toContain("112.mp3");
    expect(mapa.has(109)).toBe(false);
  });
});
