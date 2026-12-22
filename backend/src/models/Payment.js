const mongoose = require('mongoose');

// Mock payment record. In production this would be created/updated via
// payment-gateway webhooks (Stripe/Razorpay/etc). Idempotency is enforced
// via a unique gatewayReference so a webhook retry can't double-confirm.
const paymentSchema = new mongoose.Schema(
  {
    booking: { type: mongoose.Schema.Types.ObjectId, ref: 'Booking', required: true },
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

// at most one successful payment per booking (makes confirmation idempotent under concurrency)
paymentSchema.index({ booking: 1 });
paymentSchema.index(
  { booking: 1 },
  { name: 'one_success_per_booking', unique: true, partialFilterExpression: { status: 'success' } }
);

module.exports = mongoose.model('Payment', paymentSchema);
