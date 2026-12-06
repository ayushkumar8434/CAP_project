export const PAYMENT_LABELS = {
  card: 'Card',
  upi: 'UPI',
  netbanking: 'Net Banking',
  wallet: 'Wallet',
  cod: 'Cash on Delivery',
}

export const PAYMENT_STATUS = {
  paid: 'Paid',
  pending: 'Payment pending',
  pay_on_delivery: 'Pay on delivery',
  refunded: 'Refunded',
}

export const ORDER_FLOW = [
  ['placed', 'Order placed'],
  ['shipped', 'Shipped'],
  ['delivered', 'Delivered'],
]

export const CANCEL_REASONS = [
  'Changed my mind',
  'Found a better price',
  'Ordered by mistake',
  'Wrong delivery address',
  'Other',
]
