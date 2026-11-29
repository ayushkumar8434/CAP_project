/**
 * Reference resale values (INR) for a phone that is in flawless working condition.
 * These are ESTIMATES for the demo, not live market prices. Tune them freely.
 * Shape: [brand, model, release year, { storage: price }]
 */
const ROWS = [
  ["Apple", "iPhone 11", 2019, { "64GB": 15500, "128GB": 17500 }],
  ["Apple", "iPhone 12", 2020, { "64GB": 21000, "128GB": 24000, "256GB": 27000 }],
  ["Apple", "iPhone 13", 2021, { "128GB": 33000, "256GB": 38000, "512GB": 43000 }],
  ["Apple", "iPhone 14", 2022, { "128GB": 41000, "256GB": 46000 }],
  ["Apple", "iPhone 14 Pro", 2022, { "128GB": 55000, "256GB": 60000 }],
  ["Apple", "iPhone 15", 2023, { "128GB": 50000, "256GB": 56000 }],
  ["Apple", "iPhone 15 Pro", 2023, { "128GB": 68000, "256GB": 74000, "512GB": 82000 }],
  ["Samsung", "Galaxy S21", 2021, { "128GB": 22000, "256GB": 25000 }],
  ["Samsung", "Galaxy S22", 2022, { "128GB": 27000, "256GB": 30000 }],
  ["Samsung", "Galaxy S23", 2023, { "128GB": 36000, "256GB": 41000 }],
  ["Samsung", "Galaxy S24", 2024, { "128GB": 48000, "256GB": 54000 }],
  ["Samsung", "Galaxy A54", 2023, { "128GB": 17000, "256GB": 20000 }],
  ["Samsung", "Galaxy A34", 2023, { "128GB": 12500, "256GB": 14500 }],
  ["OnePlus", "OnePlus 9 Pro", 2021, { "128GB": 22000, "256GB": 25000 }],
  ["OnePlus", "OnePlus 10 Pro", 2022, { "128GB": 26000, "256GB": 29000 }],
  ["OnePlus", "OnePlus 11", 2023, { "128GB": 30000, "256GB": 34000 }],
  ["OnePlus", "OnePlus 12", 2024, { "256GB": 45000, "512GB": 50000 }],
  ["OnePlus", "OnePlus Nord CE 3 Lite", 2023, { "128GB": 9500 }],
  ["Google", "Pixel 6a", 2022, { "128GB": 15500 }],
  ["Google", "Pixel 7", 2022, { "128GB": 21000, "256GB": 24000 }],
  ["Google", "Pixel 8", 2023, { "128GB": 33000, "256GB": 37000 }],
  ["Google", "Pixel 8 Pro", 2023, { "128GB": 45000, "256GB": 49000 }],
  ["Xiaomi", "Redmi Note 12 Pro", 2023, { "128GB": 12500, "256GB": 14500 }],
  ["Xiaomi", "Poco X5 Pro", 2023, { "128GB": 12000, "256GB": 13500 }],
  ["Xiaomi", "Xiaomi 13 Pro", 2023, { "256GB": 38000, "512GB": 42000 }],
  ["Vivo", "Vivo V27", 2023, { "128GB": 17000, "256GB": 19000 }],
  ["Vivo", "Vivo V29", 2023, { "256GB": 21000 }],
  ["Oppo", "Oppo Reno 8", 2022, { "128GB": 15000, "256GB": 17000 }],
  ["Oppo", "Oppo Reno 10", 2023, { "256GB": 19000 }],
  ["Realme", "Realme 11 Pro", 2023, { "128GB": 14500, "256GB": 16500 }],
  ["Nothing", "Nothing Phone (1)", 2022, { "128GB": 14500, "256GB": 17000 }],
  ["Nothing", "Nothing Phone (2)", 2023, { "128GB": 28000, "256GB": 32000 }],
  ["Motorola", "Motorola Edge 40", 2023, { "256GB": 18500 }],
];

const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");

export const MODELS = ROWS.map(([brand, name, year, prices]) => ({
  id: slug(name),
  brand,
  name,
  year,
  prices,
}));

export const getModel = (id) => MODELS.find((m) => m.id === id);

/** Safe-to-send version for the browser (no business logic). */
export const publicCatalog = () => {
  const brands = {};
  for (const m of MODELS) {
    (brands[m.brand] ||= []).push({
      id: m.id,
      name: m.name,
      year: m.year,
      storages: Object.keys(m.prices),
    });
  }
  return brands;
};
