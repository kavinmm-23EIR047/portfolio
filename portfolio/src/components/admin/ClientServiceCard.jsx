const TONES = {
  good: { badge: "bg-emerald-50 text-emerald-700 border-emerald-200", dot: "bg-emerald-500" },
  warn: { badge: "bg-amber-50 text-amber-700 border-amber-200", dot: "bg-amber-500" },
  bad: { badge: "bg-rose-50 text-rose-700 border-rose-200", dot: "bg-rose-500 animate-ping" },
};
const EMAIL_STATES = {
  healthy: ["good", "HEALTHY (ACTIVE)"],
  quota_warning: ["warn", "QUOTA WARNING"],
  quota_exceeded: ["bad", "LIMIT EXCEEDED"],
};
const DAILY_LIMIT = 300; // Brevo free plan

function Detail({ label, value }) {
  return (
    <div className="bg-[#F8FAFC] p-2 rounded-xl border border-[#E2E8F0] min-w-0">
      <span className="text-[10px] font-bold text-[#64748B] block">{label}</span>
      <span className="font-mono text-[11px] font-bold text-[#0F172A] truncate block" title={value}>{value}</span>
    </div>
  );
}

/** Email or Telegram status of one client. Every client uses this same card. */
export default function ClientServiceCard({ service }) {
  const details = service.details || {};
  const isTelegram = service.id.endsWith("-telegram");
  const [tone, label] = isTelegram
    ? service.status === "healthy" ? ["good", "ONLINE (ACTIVE)"] : ["bad", "BOT OFFLINE"]
    : EMAIL_STATES[service.status] || ["bad", "API ERROR"];
  const credits = typeof details.credits === "number" ? details.credits : null;
  const latency = service.latencyMs ? `${service.latencyMs} ms` : "--";

  return (
    <div className="bg-white rounded-3xl p-6 border border-[#CBD5E1] shadow-xs flex flex-col justify-between space-y-4 hover:shadow-md transition-shadow">
      <div className="space-y-3">
        <div className="flex items-start justify-between gap-2">
          <div>
            <span className="text-[10px] font-bold uppercase text-[#64748B] tracking-wider">{service.projectName}</span>
            <h5 className="text-base font-extrabold text-[#0F172A] leading-snug">
              {isTelegram ? "Telegram Orders Bot" : "Brevo Transactional Email"}
            </h5>
          </div>
          <span className={`px-3 py-1 rounded-full text-[11px] font-extrabold flex items-center gap-1.5 border ${TONES[tone].badge}`}>
            <span className={`w-2 h-2 rounded-full shrink-0 ${TONES[tone].dot}`} />
            {label}
          </span>
        </div>

        {isTelegram ? (
          <div className="p-3 rounded-2xl bg-gradient-to-br from-[#F8FAFC] to-[#F1F5F9] border border-[#E2E8F0] space-y-1">
            <span className="text-[10px] font-bold text-[#64748B] uppercase tracking-wide block">Bot Identity</span>
            <p className="text-xs font-bold text-[#0F172A]">{details.botUsername || "--"}</p>
            <p className="text-[10px] text-[#64748B] font-mono">Order Chat: {details.connectedGroup || "--"}</p>
          </div>
        ) : (
          <div className="p-3 rounded-2xl bg-gradient-to-br from-[#F8FAFC] to-[#F1F5F9] border border-[#E2E8F0] space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="text-[11px] font-bold text-[#64748B]">Remaining Daily Credits</span>
              <span className="font-mono font-black text-sm text-[#0F172A]">{credits === null ? "--" : `${credits} / ${DAILY_LIMIT}`}</span>
            </div>
            <div className="w-full bg-[#E2E8F0] h-2 rounded-full overflow-hidden">
              <div
                className={`h-full transition-all duration-500 ${credits > 50 ? "bg-emerald-500" : credits > 15 ? "bg-amber-500" : "bg-rose-500"}`}
                style={{ width: `${Math.min(100, Math.max(0, ((credits ?? 0) / DAILY_LIMIT) * 100))}%` }}
              />
            </div>
            <p className="text-[10px] text-[#64748B] font-medium pt-0.5">
              Plan: <b className="text-[#0F172A] capitalize">{details.plan || "--"}</b> • Relay:{" "}
              <b className={details.relayActive ? "text-emerald-600" : "text-[#0F172A]"}>
                {details.relayActive === undefined ? "--" : details.relayActive ? "Enabled" : "Disabled"}
              </b>
            </p>
          </div>
        )}

        <div className="grid grid-cols-2 gap-2 text-xs">
          <Detail label={isTelegram ? "Response Latency" : "API Latency"} value={latency} />
          {isTelegram
            ? <Detail label="Bot Scope" value="Order Notifications" />
            : <Detail label="Account" value={details.accountEmail || "--"} />}
        </div>

        {details.error && (
          <div className="p-2 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-[11px] font-medium">
            <span className="font-bold">Error:</span> {details.error}
          </div>
        )}
      </div>

      <div className="pt-2 border-t border-[#F1F5F9] text-[10px] text-[#94A3B8] font-mono flex justify-between">
        <span>Telegram Alerts: ON</span>
        <span>{service.lastChecked ? new Date(service.lastChecked).toLocaleTimeString() : "Pending"}</span>
      </div>
    </div>
  );
}
