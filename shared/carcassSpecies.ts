/**
 * Carcass receive species (halal butcher shop — pork excluded)
 */

export interface CarcassSpeciesOption {
  id: string;
  nameEn: string;
  nameAr: string;
  /** Product category / name aliases used when filtering SKUs for allocation */
  aliases: string[];
}

export const CARCASS_SPECIES: CarcassSpeciesOption[] = [
  { id: "goat", nameEn: "Goat", nameAr: "ماعز", aliases: ["goat"] },
  { id: "sheep", nameEn: "Sheep", nameAr: "خروف", aliases: ["sheep", "lamb"] },
  { id: "lamb", nameEn: "Lamb", nameAr: "ضأن", aliases: ["lamb", "sheep"] },
  { id: "cow", nameEn: "Cow", nameAr: "بقرة", aliases: ["cow", "beef", "cattle"] },
  { id: "beef", nameEn: "Beef (Cattle)", nameAr: "لحم بقري", aliases: ["beef", "cow", "cattle"] },
  { id: "buffalo", nameEn: "Buffalo", nameAr: "جاموس", aliases: ["buffalo", "water buffalo"] },
  { id: "camel", nameEn: "Camel", nameAr: "جمل", aliases: ["camel"] },
  { id: "deer", nameEn: "Deer", nameAr: "غزال", aliases: ["deer", "venison"] },
  { id: "chicken", nameEn: "Chicken", nameAr: "دجاج", aliases: ["chicken", "poultry"] },
  { id: "turkey", nameEn: "Turkey", nameAr: "ديك رومي", aliases: ["turkey"] },
  { id: "duck", nameEn: "Duck", nameAr: "بط", aliases: ["duck"] },
  { id: "rabbit", nameEn: "Rabbit", nameAr: "أرنب", aliases: ["rabbit"] },
  { id: "ostrich", nameEn: "Ostrich", nameAr: "نعام", aliases: ["ostrich"] },
];

export function getCarcassSpeciesLabel(id: string, language: "en" | "ar"): string {
  const found = CARCASS_SPECIES.find((s) => s.id === id.toLowerCase());
  if (!found) return id;
  return language === "ar" ? found.nameAr : found.nameEn;
}

export function getSpeciesAliases(species: string): string[] {
  const key = species.toLowerCase();
  const found = CARCASS_SPECIES.find((s) => s.id === key);
  if (found) return found.aliases.map((a) => a.toLowerCase());
  return [key];
}

export function productMatchesSpecies(product: { category: string; name: string }, species: string): boolean {
  const aliases = getSpeciesAliases(species);
  const category = product.category.toLowerCase();
  const name = product.name.toLowerCase();
  return aliases.some((a) => category === a || category.includes(a) || name.includes(a));
}
