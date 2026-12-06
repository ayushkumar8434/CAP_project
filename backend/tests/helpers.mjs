// Shared helpers for the API tests. They talk to a running backend (default http://localhost:5001)
// and to the same MongoDB (default mongodb://localhost:27017/newphone) for things the API cannot do, like marking an order delivered.
import mongoose from "mongoose";

export const BASE = process.env.API_URL || "http://localhost:5001/api";
export const MONGO = process.env.TEST_MONGO_URI || "mongodb://localhost:27017/newphone";

let connected = false;
let pass = 0;
let fail = 0;
export const check = (name, ok, extra = "") => {
  ok ? pass++ : fail++;
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${ok ? "" : "  " + extra}`);
};
export const summary = (label) => {
  console.log(`\n${label}: ${pass}/${pass + fail} passed`);
  // Let the process end: an open database connection would keep it alive.
  if (connected) mongoose.disconnect();
  return fail;
};

export async function api(method, path, token, body) {
  const res = await fetch(BASE + path, {
    method,
    headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  let d = {};
  try {
    d = await res.json();
  } catch {
    // some answers have no JSON body
  }
  return { s: res.status, d };
}

/** Creates a user and returns { token, id, email }. Emails end in 10+ digits so cleanup can find them. */
export async function makeUser(prefix) {
  const email = `${prefix}${Date.now()}${Math.floor(Math.random() * 1000)}@example.com`;
  await api("POST", "/auth/register", null, { name: `${prefix} Kumar`, email, password: "Test@123456" });
  const { d } = await api("POST", "/auth/login", null, { email, password: "Test@123456" });
  return { token: d.token, id: d.user._id, email };
}

export const CUSTOMER = { fullName: "Test Buyer", email: "b@example.com", phone: "9876543210", address: "12 Test St", city: "Mumbai", pincode: "400001" };

export async function makePhone(user, title, price = 10000) {
  const r = await api("POST", "/phones", user.token, { title, brand: "Apple", model: "X", price, condition: "Good", storage: "64GB" });
  return r.d.phone._id;
}

export async function placeOrder(user, phoneIds, method = "cod") {
  const r = await api("POST", "/orders", user.token, { phoneIds, customer: CUSTOMER, payment: { method } });
  return r.d.order;
}

/** The raw database, for the few things the API cannot do. */
export async function db() {
  if (!connected) {
    await mongoose.connect(MONGO);
    connected = true;
  }
  return mongoose.connection.db;
}
export const oid = (id) => new mongoose.Types.ObjectId(id);
export async function closeDb() {
  if (connected) await mongoose.disconnect();
}

/** Deletes everything the tests created. */
export async function cleanup() {
  const d = await db();
  const users = await d.collection("users").find({ email: /\d{10,}@example\.com$/ }).project({ _id: 1 }).toArray();
  const ids = users.map((u) => u._id);
  await d.collection("phones").deleteMany({ seller: { $in: ids } });
  await d.collection("orders").deleteMany({ user: { $in: ids } });
  await d.collection("offers").deleteMany({ $or: [{ buyer: { $in: ids } }, { seller: { $in: ids } }] });
  await d.collection("reviews").deleteMany({ $or: [{ buyer: { $in: ids } }, { seller: { $in: ids } }] });
  await d.collection("wishlists").deleteMany({ user: { $in: ids } });
  await d.collection("sellrequests").deleteMany({ user: { $in: ids } });
  await d.collection("images").deleteMany({ owner: { $in: ids } });
  await d.collection("users").deleteMany({ _id: { $in: ids } });
}
