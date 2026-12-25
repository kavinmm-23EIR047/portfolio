import mongoose from 'mongoose';

/** Running time of one free Render service in one month. Saved because Render keeps metrics for only 7 days. */
const renderUsageSchema = new mongoose.Schema({
  serviceId: { type: String, required: true },
  month: { type: String, required: true }, // e.g. 2026-12, in UTC
  name: { type: String, required: true },
  url: { type: String, default: '' },
  workspaceId: { type: String, required: true },
  workspaceName: { type: String, default: '' },
  suspended: { type: Boolean, default: false },
  seconds: { type: Number, default: 0 },
  countedFrom: { type: Date, required: true },
  countedUntil: { type: Date, required: true },
});
renderUsageSchema.index({ serviceId: 1, month: 1 }, { unique: true });

export default mongoose.model('RenderUsage', renderUsageSchema);
