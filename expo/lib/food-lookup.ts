import { foodFromOpenFoodFacts, foodsFromSearch, type Food } from "./meals";

// Open Food Facts is a free, public food database that needs no key, so the phone asks it directly.
// A barcode lookup sends only the barcode number; a name search sends only the food name typed, and only when the person asks for it.
const FIELDS = "product_name,brands,serving_size,nutriments";

export type LookupResult = { food: Food } | { problem: "missing" | "offline" };

export async function lookupBarcode(barcode: string): Promise<LookupResult> {
  try {
    const res = await fetch(`https://world.openfoodfacts.org/api/v2/product/${barcode}.json?fields=${FIELDS}`);
    // The database answers 404 for a barcode it has never seen.
    if (res.status === 404) return { problem: "missing" };
    if (!res.ok) return { problem: "offline" };
    const food = foodFromOpenFoodFacts(barcode, await res.json());
    return food ? { food } : { problem: "missing" };
  } catch {
    return { problem: "offline" };
  }
}

export type SearchResult = { foods: Food[] } | { problem: "offline" };

/** Packaged foods whose name matches, for filling in the nutrition of a meal typed by hand. */
export async function searchFoodDatabase(query: string): Promise<SearchResult> {
  try {
    const params = `q=${encodeURIComponent(query)}&page_size=24&fields=code,serving_quantity,${FIELDS}`;
    const res = await fetch(`https://search.openfoodfacts.org/search?${params}`);
    if (!res.ok) return { problem: "offline" };
    return { foods: foodsFromSearch(await res.json()) };
  } catch {
    return { problem: "offline" };
  }
}
