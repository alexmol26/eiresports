// Public: tells the shop which colour/size combinations are sold out.
import { readStock, json } from "../lib/stock.mjs";

export default async () => {
  const counts = await readStock();
  const soldOut = Object.keys(counts).filter((k) => Number(counts[k]) <= 0);
  return json({ soldOut });
};
