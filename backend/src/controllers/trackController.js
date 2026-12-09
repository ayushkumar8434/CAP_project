import Order from "../models/Order.js";

/**
 * GET /api/track/:token (public)
 * What a buyer is happy to show a friend or a family member: what was bought, where it is, and when it moved.
 * No name, address, phone, email, price or payment details.
 */
export const trackOrder = async (req, res) => {
  const token = req.params.token;
  if (!/^[a-f0-9]{32}$/.test(token)) return res.status(404).json({ success: false, message: "Tracking link not found." });
  const order = await Order.findOne({ trackToken: token });
  if (!order) return res.status(404).json({ success: false, message: "Tracking link not found." });
  res.json({
    success: true,
    order: {
      reference: order.reference,
      status: order.status,
      placedAt: order.createdAt,
      history: order.history.map((h) => ({ status: h.status, at: h.at })),
      city: order.customer?.city,
      items: order.items.map((i) => ({ title: i.title, brand: i.brand, storage: i.storage, condition: i.condition, image: i.image })),
    },
  });
};
