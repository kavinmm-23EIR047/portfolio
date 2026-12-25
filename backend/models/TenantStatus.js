import mongoose from 'mongoose';

/** Last known state of each Ollaibooks tenant. Kept in the database so a redeploy does not repeat alerts. */
const tenantStatusSchema = new mongoose.Schema({
  tenantId: { type: String, required: true, unique: true },
  name: { type: String, required: true },
  state: { type: String, required: true },
  issue: { type: String, default: '' },
  plan: { type: String, default: '' },
  periodEnd: { type: Date, default: null },
  websites: { type: Number, default: 0 },
  // The state Telegram last accepted. Differs from "state" while an alert is undelivered.
  alertedState: { type: String, default: 'healthy' },
  lastChecked: { type: Date, default: null },
});

export default mongoose.model('TenantStatus', tenantStatusSchema);
