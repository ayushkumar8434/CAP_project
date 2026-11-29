/**
 * Re-prices ONLY the original demo phones (seeded by seedPhones.js) so they sit near the reference
 * values used by the fair-price meter. Phones created by real users and the DummyJSON catalogue are untouched.
 *
 *   node src/fixSeedPrices.js            -> shows what would change
 *   node src/fixSeedPrices.js --apply    -> applies it and writes a backup to seed-prices-backup.json
 */
import fs from "fs";
import dotenv from "dotenv";
import mongoose from "mongoose";
import { connectDB } from "./config/db.js";
import Phone from "./models/Phone.js";
import User from "./models/User.js";
import { MODELS } from "./data/phoneCatalog.js";

dotenv.config();
const APPLY = process.argv.includes("--apply");
const FACTOR = { Excellent: 0.95, Good: 0.85, Fair: 0.72, Poor: 0.55 };

await connectDB();
const owner = await User.findOne({ email: "seller@test.com" });
const phones = owner ? await Phone.find({ seller: owner._id }) : [];

const changes = [];
for (const p of phones) {
  const ref = MODELS.find((m) => m.name.toLowerCase() === p.model.trim().toLowerCase());
  const base = ref?.prices[p.storage];
  if (!base) continue; // model or storage not in the catalogue: leave alone
  // Slightly different from the median so the meter shows a mix of verdicts.
  const spread = [0.84, 0.95, 1.0, 1.06][changes.length % 4];
  const next = Math.round((base * (FACTOR[p.condition] ?? 0.85) * spread) / 100) * 100;
  if (next !== p.price) changes.push({ id: p._id, title: p.title, from: p.price, to: next });
}

console.table(changes.map(({ title, from, to }) => ({ title, from, to })));
if (APPLY && changes.length) {
  fs.writeFileSync(new URL("../seed-prices-backup.json", import.meta.url), JSON.stringify(changes, null, 2));
  for (const c of changes) await Phone.updateOne({ _id: c.id }, { $set: { price: c.to } });
  console.log(`Updated ${changes.length} phones. Backup: backend/seed-prices-backup.json`);
} else {
  console.log(APPLY ? "Nothing to change." : "Dry run only. Add --apply to save.");
}
await mongoose.disconnect();
