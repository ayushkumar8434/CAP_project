import Stripe from 'stripe';
import mongoose from 'mongoose';
import Phone from '../models/Phone.js';
import { agreedPrices } from '../services/offers.js';

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY || 'sk_test_dummy_key');

// Create Payment Intent
export async function createPaymentIntent(req, res) {
  try {
    const { phoneIds } = req.body;
    if (!Array.isArray(phoneIds) || phoneIds.length === 0 || phoneIds.length > 10 || !phoneIds.every((id) => mongoose.isValidObjectId(id))) {
      return res.status(400).json({ success: false, message: 'Your cart is empty or invalid.' });
    }

    // The amount comes from our own prices, never from the browser.
    const ids = [...new Set(phoneIds.map(String))];
    const phones = await Phone.find({ _id: { $in: ids }, status: 'available', seller: { $ne: req.user.id } });
    if (phones.length !== ids.length) {
      return res.status(409).json({
        success: false,
        message: 'One of the phones in your cart is no longer available. Please review your cart.',
      });
    }
    // An accepted offer sets the price for that phone.
    const agreed = await agreedPrices(req.user.id, phones.map((p) => p._id));
    const amount = phones.reduce((sum, p) => sum + (agreed.get(String(p._id))?.amount ?? p.price), 0) * 100; // paise

    const paymentIntent = await stripe.paymentIntents.create({
      amount,
      currency: 'inr',
      automatic_payment_methods: { enabled: true },
    });

    res.status(200).json({
      success: true,
      clientSecret: paymentIntent.client_secret,
      paymentIntentId: paymentIntent.id,
      amount,
    });
  } catch (error) {
    console.error('Stripe Payment Intent Error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to create payment intent',
    });
  }
}

// Verify Payment Status
export async function verifyPayment(req, res) {
  try {
    const { paymentIntentId } = req.body;

    if (!paymentIntentId) {
      return res.status(400).json({
        success: false,
        message: 'Payment Intent ID is required',
      });
    }

    // Retrieve payment intent from Stripe
    const paymentIntent = await stripe.paymentIntents.retrieve(paymentIntentId);

    res.status(200).json({
      success: true,
      status: paymentIntent.status,
      amount: paymentIntent.amount,
      currency: paymentIntent.currency,
    });
  } catch (error) {
    console.error('Payment Verification Error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to verify payment',
      error: error.message,
    });
  }
}
