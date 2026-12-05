import mongoose from 'mongoose';

const activitySchema = new mongoose.Schema(
  {
    id: { type: String, required: true, unique: true },
    userId: { type: String, required: true, index: true },
    userEmail: { type: String, required: true },
    event: { type: String, required: true },
    category: { type: String, required: true },
    outcome: { type: String, required: true },
    ipAddress: { type: String, default: '127.0.0.1' },
    location: { type: String, default: 'Verified Endpoint' },
    timestamp: { type: String, required: true },
  },
  { timestamps: true }
);

const Activity = mongoose.model('Activity', activitySchema);
export default Activity;