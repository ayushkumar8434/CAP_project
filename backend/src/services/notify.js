import User from "../models/User.js";
import { sendMail, siteUrl } from "./mailer.js";

const inr = (n) => `₹${Number(n).toLocaleString("en-IN")}`;

/** Looks up a user and emails them. Fire and forget: it never throws and nobody waits for it. */
export function notifyUser(userId, mail) {
  User.findById(userId)
    .select("email name")
    .then((u) => u && sendMail({ to: u.email, ...mail(u.name.split(" ")[0]) }))
    .catch((err) => console.error("[notify] failed:", err.message));
}

const link = (path, label) => ({ label, url: `${siteUrl()}${path}` });

export const offerMails = {
  newOffer: (offer) => (name) => ({
    subject: `New offer of ${inr(offer.amount)} on ${offer.phoneTitle}`,
    title: "You have a new offer",
    lines: [`Hi ${name}, a buyer offered ${inr(offer.amount)} for your ${offer.phoneTitle} (asking ${inr(offer.listPrice)}).`, "You have 48 hours to accept, decline or counter."],
    button: link("/offers", "See the offer"),
  }),
  counter: (offer, from) => (name) => ({
    subject: `${from === "seller" ? "The seller" : "The buyer"} countered at ${inr(offer.amount)}`,
    title: "You got a counter offer",
    lines: [`Hi ${name}, the ${from} countered at ${inr(offer.amount)} for ${offer.phoneTitle}.`, "You have 48 hours to answer."],
    button: link("/offers", "Answer the offer"),
  }),
  // `by` is who accepted. The mail goes to the other person.
  accepted: (offer, by) => (name) => ({
    subject: `Offer accepted: ${offer.phoneTitle} at ${inr(offer.amount)}`,
    title: "Offer accepted",
    lines: [
      `Hi ${name}, the ${by} accepted ${inr(offer.amount)} for ${offer.phoneTitle}.`,
      by === "seller"
        ? "You have 24 hours to buy at this price. It is not a reservation: if someone else buys the phone first, the offer closes."
        : "The buyer now has 24 hours to buy at this price. It is not a reservation: if someone else buys the phone first, the offer closes.",
    ],
    button: link("/offers", "Open offers"),
  }),
  declined: (offer) => (name) => ({
    subject: `Offer declined: ${offer.phoneTitle}`,
    title: "Offer declined",
    lines: [`Hi ${name}, the offer of ${inr(offer.amount)} for ${offer.phoneTitle} was declined.`],
    button: link("/offers", "Open offers"),
  }),
};

export const orderMails = {
  placed: (order) => (name) => ({
    subject: `Order ${order.reference} placed`,
    title: "Thanks for your order",
    lines: [`Hi ${name}, we have your order ${order.reference} for ${inr(order.total)}.`, ...order.items.map((i) => `${i.title} (${inr(i.price)})`), "You can cancel for free until it ships.", ...(order.trackToken ? [`Share this link to show the progress without sharing your account: ${siteUrl()}/track/${order.trackToken}`] : [])],
    button: link("/orders", "Track my order"),
  }),
  status: (order, status) => (name) => ({
    subject: `Order ${order.reference} is ${status}`,
    title: `Your order is ${status}`,
    lines: [`Hi ${name}, order ${order.reference} is now ${status}.`, ...(status === "delivered" ? ["Enjoying it? Rate the seller from your orders page."] : [])],
    button: link("/orders", status === "delivered" ? "Rate the seller" : "Track my order"),
  }),
  cancelled: (order) => (name) => ({
    subject: `Order ${order.reference} cancelled`,
    title: "Order cancelled",
    lines: [`Hi ${name}, order ${order.reference} was cancelled.`, ...(order.payment.status === "refunded" ? ["Your card payment was refunded. It can take a few days to show on your statement."] : [])],
    button: link("/phones", "Keep browsing"),
  }),
  sold: (order, item) => (name) => ({
    subject: `Your ${item.title} was bought`,
    title: "You sold a phone",
    lines: [`Hi ${name}, ${item.title} was bought for ${inr(item.price)}.`, "We will update you when the order moves on."],
    button: link("/my-listings", "My listings"),
  }),
};

export const priceDropMail = (phone, oldPrice) => (name) => ({
  subject: `Price drop: ${phone.title} is now ${inr(phone.price)}`,
  title: "A phone you saved got cheaper",
  lines: [`Hi ${name}, ${phone.title} went from ${inr(oldPrice)} to ${inr(phone.price)}.`, "Phones sell fast, and each one can only be bought once."],
  button: link(`/phones/${phone._id}`, "View the phone"),
});

export const savedSearchMail = (phone, label) => (name) => ({
  subject: `New match: ${phone.title} for ${inr(phone.price)}`,
  title: "A new phone matches your search",
  lines: [`Hi ${name}, ${phone.title} (${phone.storage}, ${phone.condition}) was just listed for ${inr(phone.price)}.`, `Your saved search: ${label}.`],
  button: link(`/phones/${phone._id}`, "View the phone"),
});

export const verifyMail = (url) => (name) => ({
  subject: "Confirm your PocketPhone email",
  title: "Confirm your email",
  lines: [`Hi ${name}, welcome to PocketPhone. Please confirm this email address so you can list phones, make offers and place orders.`, "The link works for 24 hours."],
  button: { label: "Confirm my email", url },
});

export const reviewMails = {
  received: (review) => (name) => ({
    subject: `You got a ${review.rating}-star review`,
    title: "A buyer reviewed you",
    lines: [`Hi ${name}, a buyer gave you ${review.rating} out of 5 for ${review.phoneTitle}.`, ...(review.comment ? [`"${review.comment}"`] : []), "You can reply once, and your reply shows under the review."],
    button: link("/seller", "Open my dashboard"),
  }),
  replied: (review) => (name) => ({
    subject: `The seller replied to your review of ${review.phoneTitle}`,
    title: "The seller replied",
    lines: [`Hi ${name}, the seller answered your review:`, `"${review.reply.text}"`],
    button: link("/orders", "My orders"),
  }),
};
