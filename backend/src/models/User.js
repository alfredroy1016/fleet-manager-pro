import mongoose from 'mongoose';

const RefreshTokenSchema = new mongoose.Schema({
  token: String,
  createdAt: { type: Date, default: Date.now }
});

const UserSchema = new mongoose.Schema({
  username: { type: String, unique: true, required: true },
  passwordHash: { type: String, required: true },
  role: { type: String, enum: ['admin', 'driver'], required: true },
  name: String,
  vehicle: String,
  refreshTokens: [RefreshTokenSchema]
}, { timestamps: true });


export default mongoose.model('User', UserSchema);
