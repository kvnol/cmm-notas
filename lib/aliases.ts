/**
 * Aliases de bandas da planilha → nome de busca nas APIs de capa.
 * Edite este arquivo quando algum álbum não achar capa.
 */
const ALIASES: Record<string, string> = {
  beatles: "The Beatles",
  "rolling stones": "The Rolling Stones",
  "who": "The Who",
  "doors": "The Doors",
  "smashing pumpkins": "The Smashing Pumpkins",
  "offspring": "The Offspring",
  "cure": "The Cure",
  "clash": "The Clash",
  "police": "The Police",
  "ramones": "Ramones",
  "ac/dc": "AC/DC",
  acdc: "AC/DC",
  "guns n roses": "Guns N' Roses",
  "guns n' roses": "Guns N' Roses",
  "guns and roses": "Guns N' Roses",
  "black sabbath": "Black Sabbath",
  "iron maiden": "Iron Maiden",
  metallica: "Metallica",
  megadeath: "Megadeth",
  megadeth: "Megadeth",
  "system of a down": "System of a Down",
  soad: "System of a Down",
  "rage against the machine": "Rage Against The Machine",
  ratm: "Rage Against The Machine",
  whitesnake: "Whitesnake",
};

function chave(banda: string): string {
  return banda
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/['']/g, "'");
}

/** Retorna o nome de busca (alias ou original). */
export function aliasBanda(banda: string): string {
  const k = chave(banda);
  return ALIASES[k] ?? banda.trim();
}
