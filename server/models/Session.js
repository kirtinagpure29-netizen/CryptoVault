import mongoose from 'mongoose';

const sessionSchema = new mongoose.Schema(
  {
    id: { type: String, required: true, unique: true },
    tokenHash: { type: String, required: true, unique: true, index: true },
    userId: { type: String, required: true, index: true },
    userEmail: { type: String, required: true },
    device: { type: String, default: 'Browser Session' },
    location: { type: String, default: 'Localhost' },
    ipAddress: { type: String, default: '127.0.0.1' },
    lastActive: { type: String, default: 'Active now' },
  },
  { timestamps: true }
);

const Session = mongoose.model('Session', sessionSchema);
export default Session;