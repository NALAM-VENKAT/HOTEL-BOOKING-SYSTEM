const mongoose = require('mongoose');

// Mock payment record. In production this would be created/updated via
// payment-gateway webhooks (Stripe/Razorpay/etc). Idempotency is enforced
// via a unique gatewayReference so a webhook retry can't double-confirm.
const paymentSchema = new mongoose.Schema(
  {
    booking: { type: mongoose.Schema.Types.ObjectId, ref: 'Booking', required: true, index: true },
    amount: { type: Number, required: true },
    currency: { type: String, default: 'INR' },
    status: {
      type: String,
      enum: ['initiated', 'success', 'failed', 'refunded'],
      default: 'initiated',
    },
    gatewayReference: { type: String, unique: true, sparse: true },
    method: { type: String, default: 'mock' },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Payment', paymentSchema);
