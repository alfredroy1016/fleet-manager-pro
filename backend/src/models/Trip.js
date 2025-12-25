import mongoose from 'mongoose';

const TripSchema = new mongoose.Schema(
  {
    date: {
      type: Date,
      required: true
    },

    driver: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Driver',
      required: true,
      index: true
    },

    totalTrips: {
      type: Number,
      min: 0,
      default: 0
    },

    earnings: {
      type: Number,
      min: 0,
      default: 0
    },

    subscription: {
      type: Number,
      min: 0,
      default: 150
    },

    cash: {
      type: Number,
      min: 0,
      default: 0
    },

    cng: {
      type: Number,
      min: 0,
      default: 0
    },

    carRent: {
      type: Number,
      min: 0,
      default: 0
    },

    roomRent: {
      type: Number,
      min: 0,
      default: 0
    },

    tripPenalty: {
      type: Number,
      min: 0,
      default: 0
    },

    uberAmount: {
      type: Number,
      min: 0,
      default: 0
    },

    driverAmount: {
      type: Number,
      min: 0,
      default: 0
    }
  },
  { timestamps: true }
);

/**
 * 🚫 Prevent duplicate trips for same driver on same date
 */
TripSchema.index(
  { driver: 1, date: 1 },
  { unique: true }
);

export default mongoose.model('Trip', TripSchema);
