// Shared stock helpers. Stock counts live in Netlify Blobs (free storage built into Netlify).
// A count is kept per product, colour and size, keyed "productId|Colour name|Size".
// A variant with no count entered is treated as "not counted" and stays on sale.
import { getStore } from "@netlify/blobs";

export const variantKey = (id, colour, size) => `${id}|${colour}|${size}`;
export const store = () => getStore({ name: "stock", consistency: "strong" });

export async function readStock() {
  return (await store().get("counts", { type: "json" })) || {};
}
export async function writeStock(counts) {
  await store().setJSON("counts", counts);
}
export const json = (body, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });
