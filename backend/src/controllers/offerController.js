import mongoose from "mongoose";
import Offer from "../models/Offer.js";
import Phone from "../models/Phone.js";
import {
  ACCEPTED_HOURS,
  MAX_ACTIVE_PER_BUYER,
  MAX_ROUNDS,
  OPEN_HOURS,
  closeOffersForPhones,
  expireOldOffers,
  hoursFromNow,
  minOffer,
} from "../services/offers.js";
import { notifyUser, offerMails } from "../services/notify.js";

const fail = (res, status, message) => res.status(status).json({ success: false, message });
const isRupees = (n) => Number.isSafeInteger(n) && n > 0;
const idOf = (v) => String(v?._id ?? v);

/** The range a counter may fall in, as whole rupees (inclusive), for the party whose turn it is. */
function counterRange(offer, role) {
  const own = [...offer.rounds].reverse().find((r) => r.by === role);
  if (role === "seller") {
    // Come down from the asking price (or your last counter) but stay above the buyer's offer.
    return { min: offer.amount + 1, max: (own ? own.amount : offer.listPrice) - 1 };
  }
  // Go up from your last offer but stay below the seller's counter.
  return { min: (own ? own.amount : 0) + 1, max: offer.amount - 1 };
}

/** The JSON the app shows: the offer plus what this user can do with it. */
function present(offer, userId) {
  const o = offer.toObject();
  const role = idOf(o.buyer) === userId ? "buyer" : "seller";
  const open = o.status === "open";
  const yourTurn = open && o.turn === role;
  const range = counterRange(o, role);
  const canCounter = yourTurn && o.rounds.length < MAX_ROUNDS && range.min <= range.max;
  return {
    ...o,
    role,
    yourTurn,
    canCounter,
    counterMin: canCounter ? range.min : null,
    counterMax: canCounter ? range.max : null,
    canWithdraw: role === "buyer" && o.active,
    canBuy: role === "buyer" && o.status === "accepted",
  };
}

// Works on both a query and a saved document.
const populate = (q) => q.populate([{ path: "buyer", select: "name" }, { path: "seller", select: "name" }]);

/** POST /api/offers  { phoneId, amount } */
export const createOffer = async (req, res) => {
  const { phoneId, amount } = req.body;
  if (!mongoose.isValidObjectId(phoneId)) return fail(res, 400, "Invalid phone.");
  if (!isRupees(amount)) return fail(res, 400, "Enter your offer in whole rupees.");
  await expireOldOffers();
  const phone = await Phone.findById(phoneId);
  if (!phone) return fail(res, 404, "Phone not found.");
  if (phone.status !== "available") return fail(res, 409, "This phone is no longer available.");
  if (idOf(phone.seller) === req.user.id) return fail(res, 400, "You cannot make an offer on your own phone.");
  const floor = minOffer(phone.price);
  if (amount >= phone.price) return fail(res, 400, "Your offer is not below the asking price. Just buy it at that price.");
  if (amount < floor) return fail(res, 400, `Offers must be at least ₹${floor.toLocaleString("en-IN")} (70% of the asking price).`);
  if ((await Offer.countDocuments({ buyer: req.user.id, active: true })) >= MAX_ACTIVE_PER_BUYER) {
    return fail(res, 400, `You can have up to ${MAX_ACTIVE_PER_BUYER} live offers at a time.`);
  }
  try {
    const offer = await Offer.create({
      phone: phone._id,
      buyer: req.user.id,
      seller: phone.seller,
      phoneTitle: phone.title,
      phoneImage: phone.images?.[0],
      listPrice: phone.price,
      amount,
      turn: "seller",
      rounds: [{ by: "buyer", amount }],
      expiresAt: hoursFromNow(OPEN_HOURS),
    });
    await populate(offer);
    notifyUser(phone.seller, offerMails.newOffer(offer));
    return res.status(201).json({ success: true, offer: present(offer, req.user.id) });
  } catch (err) {
    if (err?.code === 11000) return fail(res, 409, "You already have a live offer on this phone.");
    throw err;
  }
};

/** GET /api/offers?role=buyer|seller */
export const listOffers = async (req, res) => {
  await expireOldOffers();
  const role = req.query.role === "seller" ? "seller" : "buyer";
  const offers = await populate(Offer.find({ [role]: req.user.id }).sort({ updatedAt: -1 }).limit(100));
  res.json({ success: true, count: offers.length, offers: offers.map((o) => present(o, req.user.id)) });
};

/** GET /api/offers/summary: numbers for the navbar badge. */
export const offerSummary = async (req, res) => {
  await expireOldOffers();
  const me = req.user.id;
  const [needsAction, readyToBuy] = await Promise.all([
    Offer.countDocuments({
      status: "open",
      $or: [
        { buyer: me, turn: "buyer" },
        { seller: me, turn: "seller" },
      ],
    }),
    Offer.countDocuments({ buyer: me, status: "accepted" }),
  ]);
  res.json({ success: true, needsAction, readyToBuy });
};

/** GET /api/offers/phone/:phoneId: the logged-in buyer's latest offer on a phone, if any. */
export const offerForPhone = async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.phoneId)) return fail(res, 400, "Invalid phone.");
  await expireOldOffers();
  const offer = await populate(Offer.findOne({ phone: req.params.phoneId, buyer: req.user.id }).sort({ createdAt: -1 }));
  const phone = await Phone.findById(req.params.phoneId).select("price");
  res.json({
    success: true,
    offer: offer ? present(offer, req.user.id) : null,
    minOffer: phone ? minOffer(phone.price) : null,
  });
};

/** PATCH /api/offers/:id/respond  { action: "accept" | "decline" | "counter", amount? } */
export const respondToOffer = async (req, res) => {
  const { action, amount } = req.body;
  if (!mongoose.isValidObjectId(req.params.id)) return fail(res, 400, "Invalid offer.");
  if (!["accept", "decline", "counter"].includes(action)) return fail(res, 400, "Choose accept, decline or counter.");
  await expireOldOffers();
  const offer = await Offer.findById(req.params.id);
  const me = req.user.id;
  if (!offer || (idOf(offer.buyer) !== me && idOf(offer.seller) !== me)) return fail(res, 404, "Offer not found.");
  const role = idOf(offer.buyer) === me ? "buyer" : "seller";
  if (offer.status !== "open") return fail(res, 409, "This offer is no longer open.");
  if (offer.turn !== role) return fail(res, 409, "It is the other person's turn to answer.");
  const phone = await Phone.findById(offer.phone).select("status price");
  if (!phone || phone.status !== "available" || phone.price !== offer.listPrice) {
    await closeOffersForPhones([offer.phone]);
    return fail(res, 409, "This listing was sold or changed, so the offer is closed.");
  }
  // Every update checks the offer is still in the state we just read, so two taps cannot both win.
  const same = { _id: offer._id, status: "open", turn: role, amount: offer.amount };
  let update;
  if (action === "accept") {
    update = { $set: { status: "accepted", acceptedAt: new Date(), expiresAt: hoursFromNow(ACCEPTED_HOURS) } };
  } else if (action === "decline") {
    update = { $set: { status: "declined", active: false } };
  } else {
    if (offer.rounds.length >= MAX_ROUNDS) return fail(res, 400, "That is the last round. You can accept or decline.");
    if (!isRupees(amount)) return fail(res, 400, "Enter your price in whole rupees.");
    const { min, max } = counterRange(offer, role);
    if (min > max) return fail(res, 400, "There is no room left to counter. You can accept or decline.");
    if (amount < min || amount > max) {
      return fail(res, 400, `Your price must be between ₹${min.toLocaleString("en-IN")} and ₹${max.toLocaleString("en-IN")}.`);
    }
    update = {
      $set: { amount, turn: role === "seller" ? "buyer" : "seller", expiresAt: hoursFromNow(OPEN_HOURS) },
      $push: { rounds: { by: role, amount, at: new Date() } },
    };
  }
  const updated = await populate(Offer.findOneAndUpdate(same, update, { returnDocument: "after" }));
  if (!updated) return fail(res, 409, "This offer just changed. Please refresh.");
  const otherId = idOf(role === "buyer" ? updated.seller : updated.buyer);
  if (action === "accept") notifyUser(otherId, offerMails.accepted(updated, role));
  else if (action === "decline") notifyUser(otherId, offerMails.declined(updated));
  else notifyUser(otherId, offerMails.counter(updated, role));
  res.json({ success: true, offer: present(updated, me) });
};

/** PATCH /api/offers/:id/withdraw: the buyer takes the offer back. */
export const withdrawOffer = async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return fail(res, 400, "Invalid offer.");
  await expireOldOffers();
  const updated = await populate(
    Offer.findOneAndUpdate(
      { _id: req.params.id, buyer: req.user.id, active: true },
      { $set: { status: "withdrawn", active: false } },
      { returnDocument: "after" }
    )
  );
  if (!updated) return fail(res, 404, "No live offer to withdraw.");
  res.json({ success: true, offer: present(updated, req.user.id) });
};
