import mongoose from 'mongoose';

const systemLogSchema = new mongoose.Schema({
  projectName: {
    type: String,
    required: true,
    index: true,
  },
  environment: {
    type: String,
    default: 'production',
  },
  level: {
    type: String,
    enum: ['info', 'warn', 'error', 'critical'],
    default: 'info',
    index: true,
  },
  type: {
    type: String,
    default: 'GENERAL_LOG',
    index: true,
  },
  message: {
    type: String,
    required: true,
  },
  details: {
    type: Object,
    default: {},
  },
  statusCode: {
    type: Number,
  },
  latencyMs: {
    type: Number,
  },
  telegramSent: {
    type: Boolean,
    default: false,
  },
  repeatCount: {
    type: Number,
    default: 0,
  },
  lastSeenAt: {
    type: Date,
  },
  // Set when the service works again. resolvedAt stays empty if the exact time is not known.
  resolved: {
    type: Boolean,
    default: false,
  },
  resolvedAt: {
    type: Date,
  },
  createdAt: {
    type: Date,
    default: Date.now,
    index: true,
  },
});

export default mongoose.model('SystemLog', systemLogSchema);
