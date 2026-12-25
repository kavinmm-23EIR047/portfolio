import { useCallback, useEffect, useRef, useState } from "react";
import { RefreshCw, Search, Trash2 } from "lucide-react";

const REFRESH_MS = 10000;
const PAGE_SIZE = 50;
const LEVEL_STYLES = {
  critical: "bg-rose-600 text-white",
  error: "bg-red-100 text-red-800",
  warn: "bg-amber-100 text-amber-800",
  info: "bg-slate-100 text-slate-700",
};
const FIELD = "bg-white border border-[#CBD5E1] text-xs font-bold text-[#0F172A] px-3 py-2 rounded-xl";

const formatTime = (value) => new Date(value).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "medium" });

// Errors the monitor checks again by itself, so it knows when they are over.
const CHECKED_AGAIN = /^(SERVER_DOWN|EMAIL_|TELEGRAM_FAILURE)/;

function formatDuration(ms) {
  const minutes = Math.max(1, Math.round(ms / 60000));
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  return `${hours} h${minutes % 60 ? ` ${minutes % 60} min` : ""}`;
}

/** The story of one error, from start to recovery. */
function ErrorTree({ log }) {
  const startedAt = log.details?.downSince || log.createdAt;
  const steps = [
    { color: "bg-rose-600", title: "Problem started", text: `${formatTime(startedAt)}: ${log.message}` },
    { color: "bg-[#0A4FE0]", title: log.telegramSent ? "Telegram alert sent" : "No Telegram alert was sent", text: "" },
    log.resolved
      ? {
          color: "bg-emerald-600",
          title: "Recovered",
          text: log.resolvedAt
            ? `${formatTime(log.resolvedAt)}, after about ${formatDuration(new Date(log.resolvedAt) - new Date(startedAt))}`
            : "Working again. The exact time was not recorded.",
        }
      : { color: "bg-amber-500", title: "Not recovered yet", text: "The monitor keeps checking and updates this by itself." },
    {
      color: "bg-slate-400",
      title: "What to do next",
      text: log.resolved
        ? "Nothing now. If it happens often, open this project's logs on Render at the time above."
        : "Follow \"How to fix\" below.",
    },
  ];
  return (
    <ol className="mb-4 ml-1.5 border-l-2 border-[#CBD5E1]">
      {steps.map((step) => (
        <li key={step.title} className="relative pl-5 pb-3 last:pb-0">
          <span className={`absolute -left-[7px] top-1 w-3 h-3 rounded-full ${step.color}`} />
          <p className="font-extrabold text-[#0F172A]">{step.title}</p>
          {step.text && <p className="text-[#334155] break-words">{step.text}</p>}
        </li>
      ))}
    </ol>
  );
}

function LogRow({ log }) {
  const { details = {} } = log;
  const hasTree = log.level !== "info" && CHECKED_AGAIN.test(log.type || "");
  const rows = [
    ["Problem", details.issue],
    ["Reason", details.whatHappened],
    ["How to fix", details.resolution],
    ["Where", [details.method, details.endpoint || details.url].filter(Boolean).join(" ")],
    ["Code line", details.source],
    ["First seen", log.lastSeenAt ? formatTime(log.createdAt) : ""],
    ["Telegram", hasTree ? "" : log.telegramSent ? "Alert sent" : "No alert sent"],
  ].filter(([, value]) => value);

  return (
    <details className="group border-t border-[#F1F5F9]">
      <summary className="py-2.5 px-1 flex flex-wrap items-baseline gap-x-3 gap-y-1 text-xs cursor-pointer hover:bg-[#F8FAFC] list-none">
        <span className="font-mono text-[#64748B] shrink-0">{formatTime(log.lastSeenAt || log.createdAt)}</span>
        <span className={`px-2 py-0.5 rounded-md text-[10px] font-black uppercase shrink-0 ${log.resolved ? LEVEL_STYLES.info : LEVEL_STYLES[log.level] || LEVEL_STYLES.info}`}>
          {log.level}{log.statusCode ? ` ${log.statusCode}` : ""}
        </span>
        <span className="font-extrabold text-[#0F172A] shrink-0">{log.projectName}</span>
        {log.resolved && <span className="px-2 py-0.5 rounded-md text-[10px] font-black uppercase shrink-0 bg-emerald-100 text-emerald-800">Recovered</span>}
        {log.environment === "test" && <span className="font-bold text-[#64748B]">Test</span>}
        {log.repeatCount > 0 && <span className="font-bold text-rose-700 shrink-0">{log.repeatCount + 1} times</span>}
        <span className="basis-full md:basis-0 md:flex-1 md:truncate md:group-open:whitespace-normal min-w-0 text-[#334155] break-words">{log.message}</span>
      </summary>
      <div className="mb-3 p-4 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] text-xs">
        {hasTree && <ErrorTree log={log} />}
        <dl className="space-y-1.5">
          {rows.map(([label, value]) => (
            <div key={label} className="flex flex-col sm:flex-row gap-x-3">
              <dt className="font-extrabold text-[#0F172A] sm:w-24 shrink-0">{label}</dt>
              <dd className="text-[#334155] min-w-0 break-words">{String(value)}</dd>
            </div>
          ))}
        </dl>
        {details.stack && <pre className="mt-3 p-3 rounded-lg bg-[#0F172A] text-slate-100 text-[11px] overflow-x-auto">{details.stack}</pre>}
      </div>
    </details>
  );
}

export default function LogsTab({ backendUrl, adminToken, project, onProjectChange, onOpenGuide, children }) {
  const [filters, setFilters] = useState({ level: "problems", status: "ALL", hours: "168", search: "" });
  const [page, setPage] = useState(1);
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const [autoRefresh, setAutoRefresh] = useState(true);
  const latestRequest = useRef(0);

  const load = useCallback(async () => {
    const request = ++latestRequest.current;
    const params = new URLSearchParams({ ...filters, project, page, limit: PAGE_SIZE });
    try {
      const response = await fetch(`${backendUrl}/api/logs?${params}`, { headers: { Authorization: `Bearer ${adminToken}` } });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || `HTTP ${response.status}`);
      // Ignore a slow answer to an older filter.
      if (request !== latestRequest.current) return;
      setResult(data);
      setError("");
    } catch (failure) {
      if (request !== latestRequest.current) return;
      setError(failure.name === "TypeError" ? "The backend is not reachable." : failure.message);
    }
  }, [backendUrl, adminToken, filters, project, page]);

  useEffect(() => {
    const delay = setTimeout(load, 300); // wait until typing stops
    const timer = autoRefresh ? setInterval(load, REFRESH_MS) : null;
    return () => {
      clearTimeout(delay);
      if (timer) clearInterval(timer);
    };
  }, [load, autoRefresh]);

  const change = (name) => (event) => {
    setPage(1);
    setFilters((current) => ({ ...current, [name]: event.target.value }));
  };

  const removeLogs = async (olderThanDays) => {
    const question = olderThanDays
      ? `Delete logs of all projects older than ${olderThanDays} days? This cannot be undone.`
      : "Delete ALL logs of all projects? This cannot be undone.";
    if (!window.confirm(question)) return;
    try {
      const response = await fetch(`${backendUrl}/api/logs/clear${olderThanDays ? `?olderThanDays=${olderThanDays}` : ""}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${adminToken}` },
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      setPage(1);
      await load();
    } catch (failure) {
      setError(`Logs were not deleted: ${failure.message}`);
    }
  };

  const logs = result?.logs || [];
  const pages = result?.pages || 1;
  const projects = [...new Set([...(result?.projects || []), ...(project === "ALL" ? [] : [project])])].sort();

  return (
    <div className="bg-white rounded-2xl p-5 border border-[#CBD5E1] space-y-4 select-text">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <h3 className="text-xl font-black text-[#0F172A]">Logs</h3>
          <p className="text-xs text-[#64748B]" role="status">
            {result ? `${result.totalCount} matching entries. Open one to see the reason and the fix.` : "Loading logs..."}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <label className="flex items-center gap-1.5 text-xs font-bold text-[#475569] cursor-pointer">
            <input type="checkbox" checked={autoRefresh} onChange={(event) => setAutoRefresh(event.target.checked)} />
            Auto refresh
          </label>
          <button type="button" onClick={load} className={`${FIELD} flex items-center gap-1.5 cursor-pointer`}><RefreshCw size={13} /> Refresh</button>
          <button type="button" onClick={onOpenGuide} className={`${FIELD} cursor-pointer`}>Error guide</button>
          <button type="button" onClick={() => removeLogs(30)} className={`${FIELD} flex items-center gap-1.5 cursor-pointer`}><Trash2 size={13} /> Delete older than 30 days</button>
          <button type="button" onClick={() => removeLogs()} className={`${FIELD} text-rose-700 cursor-pointer`}>Delete all</button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-[#94A3B8]" size={14} />
          <input type="search" aria-label="Search logs" placeholder="Search logs" value={filters.search} onChange={change("search")} className={`${FIELD} w-full pl-9`} />
        </div>
        <select aria-label="Project" value={project} onChange={(event) => { setPage(1); onProjectChange(event.target.value); }} className={FIELD}>
          <option value="ALL">All projects</option>
          {projects.map((name) => <option key={name} value={name}>{name}</option>)}
        </select>
        <select aria-label="Type" value={filters.level} onChange={change("level")} className={FIELD}>
          <option value="problems">Errors only</option>
          <option value="open">Errors not recovered</option>
          <option value="warn">Warnings only</option>
          <option value="info">Info only</option>
          <option value="ALL">Everything</option>
        </select>
        <select aria-label="HTTP status" value={filters.status} onChange={change("status")} className={FIELD}>
          <option value="ALL">Any HTTP status</option>
          <option value="5xx">5xx server errors</option>
          <option value="4xx">4xx request errors</option>
          {[400, 401, 403, 404, 422, 429, 500, 502, 503, 504].map((code) => <option key={code} value={code}>{code}</option>)}
        </select>
        <select aria-label="Period" value={filters.hours} onChange={change("hours")} className={FIELD}>
          <option value="1">Last hour</option>
          <option value="24">Last 24 hours</option>
          <option value="168">Last 7 days</option>
          <option value="720">Last 30 days</option>
          <option value="">All time</option>
        </select>
      </div>

      {error && <p role="alert" className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium">{error}</p>}

      <div>
        {logs.map((log) => <LogRow key={log._id} log={log} />)}
        {result && logs.length === 0 && (
          <p className="p-8 text-center text-xs font-bold text-[#64748B] bg-[#F8FAFC] rounded-xl">
            No logs match these filters.
          </p>
        )}
      </div>

      {pages > 1 && (
        <div className="flex items-center justify-center gap-3 text-xs font-bold text-[#475569]">
          <button type="button" disabled={page <= 1} onClick={() => setPage(page - 1)} className={`${FIELD} cursor-pointer disabled:opacity-40`}>Newer</button>
          <span>Page {page} of {pages}</span>
          <button type="button" disabled={page >= pages} onClick={() => setPage(page + 1)} className={`${FIELD} cursor-pointer disabled:opacity-40`}>Older</button>
        </div>
      )}

      {children}
    </div>
  );
}
