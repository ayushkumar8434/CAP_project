import { getModel } from "../data/phoneCatalog.js";

// Percent of the reference value. Negative = deduction, positive = bonus.
export const RULES = {
  screen: {
    label: "Screen",
    options: {
      flawless: { text: "Flawless", pct: 0 },
      scratches: { text: "Minor scratches", pct: -3 },
      cracked: { text: "Cracked glass", pct: -20 },
      faulty: { text: "Display faults (lines, dead spots, touch issues)", pct: -30 },
    },
  },
  body: {
    label: "Body",
    options: {
      perfect: { text: "Like new", pct: 0 },
      dents: { text: "Minor dents or scratches", pct: -3 },
      major: { text: "Major dents", pct: -8 },
      back_cracked: { text: "Cracked back panel", pct: -12 },
    },
  },
  battery: {
    label: "Battery health",
    options: {
      excellent: { text: "Above 90%", pct: 0 },
      good: { text: "80% to 90%", pct: -4 },
      weak: { text: "Below 80%", pct: -9 },
    },
  },
  warranty: {
    label: "Warranty",
    options: {
      expired: { text: "Out of warranty", pct: 0 },
      active: { text: "More than 6 months left", pct: 4 },
    },
  },
  age: {
    label: "Phone age",
    options: {
      "0-1": { text: "Under 1 year", pct: 0 },
      "1-2": { text: "1 to 2 years", pct: -3 },
      "2-3": { text: "2 to 3 years", pct: -6 },
      "3+": { text: "Over 3 years", pct: -10 },
    },
  },
};

export const FAULTS = {
  camera: { text: "Camera not working", pct: -8 },
  speaker_mic: { text: "Speaker or mic issue", pct: -4 },
  charging_port: { text: "Charging port issue", pct: -5 },
  buttons: { text: "Button not working", pct: -3 },
  biometrics: { text: "Face ID or fingerprint issue", pct: -6 },
  wifi_bluetooth: { text: "Wi-Fi or Bluetooth issue", pct: -5 },
  network: { text: "SIM or network issue", pct: -8 },
};

export const ACCESSORIES = {
  box: { text: "Original box", pct: 1.5 },
  bill: { text: "Purchase bill", pct: 2 },
  charger: { text: "Original charger", pct: 1 },
};

export const POWER_OFF_PCT = -80;
const STEP = 50;
const roundStep = (n) => Math.round(n / STEP) * STEP;

/**
 * Computes a quote from validated inputs. Always run on the server, never trust a price from the client.
 * Returns { error } for invalid input, otherwise { base, amount, min, max, breakdown }.
 */
export function computeQuote({ modelId, storage, powersOn, screen, body, battery, warranty, age, faults, accessories }) {
  const model = getModel(modelId);
  if (!model) return { error: "Unknown phone model." };
  const base = model.prices[storage];
  if (!base) return { error: "That storage option is not available for this model." };

  const breakdown = [{ label: `${model.name} ${storage} in flawless condition`, amount: base, kind: "base" }];
  const line = (label, pct, zone) => {
    const amount = roundStep((base * pct) / 100);
    if (amount !== 0) breakdown.push({ label, amount, kind: amount < 0 ? "deduction" : "bonus", zone });
  };

  if (powersOn === false) {
    line("Phone does not switch on (value for parts)", POWER_OFF_PCT, "power");
  } else {
    for (const [key, value] of Object.entries({ screen, body, battery, warranty, age })) {
      const opt = RULES[key]?.options[value];
      if (!opt) return { error: `Please choose a valid option for ${RULES[key]?.label || key}.` };
      line(`${RULES[key].label}: ${opt.text}`, opt.pct, key);
    }
    for (const f of new Set(Array.isArray(faults) ? faults : [])) {
      if (!FAULTS[f]) return { error: "Unknown fault selected." };
      line(FAULTS[f].text, FAULTS[f].pct, f);
    }
    for (const a of new Set(Array.isArray(accessories) ? accessories : [])) {
      if (!ACCESSORIES[a]) return { error: "Unknown accessory selected." };
      line(`${ACCESSORIES[a].text} included`, ACCESSORIES[a].pct, `acc_${a}`);
    }
  }

  const floor = roundStep(base * 0.1);
  const raw = breakdown.reduce((sum, l) => sum + l.amount, 0);
  const amount = Math.max(raw, floor);
  if (amount !== raw) breakdown.push({ label: "Minimum offer applied", amount: amount - raw, kind: "bonus" });

  return {
    model: { id: model.id, brand: model.brand, name: model.name },
    storage,
    base,
    amount,
    min: roundStep(amount * 0.95),
    max: amount,
    breakdown,
  };
}
