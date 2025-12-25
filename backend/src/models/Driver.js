import mongoose from 'mongoose';

const DriverSchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    unique: true
  },
  name: { type: String, required: true },
 mobile: { type: String, unique: true, required: true },

  dl: String,
  vehicle: String,
  pending: { type: Number, default: 0 },
  tripPending: { type: Number, default: 0 },
  uberReimbursement: { type: Number, default: 0 }
}, { timestamps: true });

export default mongoose.model('Driver', DriverSchema);
