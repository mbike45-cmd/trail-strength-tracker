import { foodFromOpenFoodFacts, type Food } from "./meals";

// Open Food Facts is a free, public food database that needs no key, so the phone asks it directly.
// Only the barcode number is sent.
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
