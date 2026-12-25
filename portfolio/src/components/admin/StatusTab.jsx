import { useCallback, useEffect, useState } from "react";
import { AlertTriangle, CheckCircle2, RefreshCw } from "lucide-react";

const REFRESH_MS = 30000;
const SERVICE_LABELS = {
  online: ["Working", "text-emerald-700"],
  cold_boot: ["Working, just woke up", "text-amber-700"],
  offline: ["Down", "text-rose-700"],
  unknown: ["Waiting for first check", "text-slate-500"],
};
const CLIENT_LABELS = {
  healthy: ["Working", "text-emerald-700"],
  quota_warning: ["Email limit almost used", "text-amber-700"],
  quota_exceeded: ["Email limit used up", "text-rose-700"],
  error: ["Not working", "text-rose-700"],
};

const formatTime = (value) =>
  value ? new Date(value).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" }) : "Never";

/** An old check means the monitor itself has stopped, so "Working" can no longer be trusted. */
const isStale = (service) =>
  service.isActive !== false &&
  service.lastChecked &&
  Date.now() - new Date(service.lastChecked) > ((service.checkIntervalMinutes || 10) + 15) * 60000;

function findProblems({ services, clientServices, tenants, usage }) {
  const problems = [];
  for (const service of services?.services || []) {
    if (service.isActive === false) continue;
    if (service.lastStatus === "offline") {
      problems.push({ project: service.name, issue: service.lastError || "Not answering", since: service.downSince });
    } else if (isStale(service)) {
      problems.push({ project: service.name, issue: "Has not been checked recently. The central monitor may be asleep.", since: service.lastChecked });
    }
  }
  for (const item of clientServices?.services || []) {
    if (item.status === "healthy") continue;
    problems.push({
      project: item.projectName || item.id,
      issue: `${item.serviceType || "Service"}: ${item.details?.error || CLIENT_LABELS[item.status]?.[0] || item.status}`,
    });
  }
  if (tenants?.error) problems.push({ project: "Ollaibooks tenants", issue: `Not being checked: ${tenants.error}` });
  for (const tenant of tenants?.tenants || []) {
    if (tenant.state !== "healthy") problems.push({ project: `Ollaibooks: ${tenant.name}`, issue: tenant.issue });
  }
  for (const workspace of usage?.workspaces || []) {
    if (workspace.state !== "healthy") {
      problems.push({
        project: `Render: ${workspace.name}`,
        issue: `${workspace.state === "nearly_used" ? "Free hours are almost used up" : "Free hours will run out this month"}. Render then suspends every free service in this workspace.`,
      });
    }
  }
  return problems;
}

function Card({ title, note, children }) {
  return (
    <section className="bg-white rounded-2xl p-5 border border-[#CBD5E1]">
      <h4 className="text-base font-extrabold text-[#0F172A]">{title}</h4>
      {note && <p className="text-xs text-[#64748B] mt-0.5">{note}</p>}
      <div className="mt-3 overflow-x-auto">{children}</div>
    </section>
  );
}

function Table({ headings, children }) {
  return (
    <table className="w-full text-xs text-left">
      <thead className="text-[#64748B]">
        <tr>{headings.map((heading) => <th key={heading} className="py-2 pr-4 font-bold">{heading}</th>)}</tr>
      </thead>
      <tbody>{children}</tbody>
    </table>
  );
}

export default function StatusTab({ backendUrl, adminToken, onOpenLogs }) {
  const [data, setData] = useState({});
  const [failed, setFailed] = useState([]);
  const [updatedAt, setUpdatedAt] = useState(null);
  const [isChecking, setIsChecking] = useState(false);
  const [notice, setNotice] = useState("");

  const load = useCallback(async () => {
    const sources = [
      ["services", "/api/monitor/services", "project status"],
      ["clientServices", "/api/monitor/client-services", "email and Telegram status"],
      ["tenants", "/api/monitor/tenants", "Ollaibooks tenants"],
      ["errors", "/api/logs/summary", "recent errors"],
      ["usage", "/api/monitor/render-usage", "Render hours"],
    ];
    const results = await Promise.all(
      sources.map(async ([key, path, label]) => {
        try {
          const response = await fetch(`${backendUrl}${path}`, {
            headers: { Authorization: `Bearer ${adminToken}` },
            signal: AbortSignal.timeout(60000),
          });
          if (!response.ok) {
            throw new Error(response.status === 401 ? "session expired, log in again" : `HTTP ${response.status}`);
          }
          return { key, value: await response.json() };
        } catch (error) {
          return { key, error: `${label} (${error.name === "TypeError" ? "backend not reachable" : error.message})` };
        }
      })
    );
    // Failed sources are cleared, so old values are never shown as current.
    setData(Object.fromEntries(results.map(({ key, value }) => [key, value])));
    setFailed(results.filter((result) => result.error).map((result) => result.error));
    setUpdatedAt(new Date());
  }, [backendUrl, adminToken]);

  useEffect(() => {
    load();
    const timer = setInterval(load, REFRESH_MS);
    return () => clearInterval(timer);
  }, [load]);

  const checkAll = async () => {
    setIsChecking(true);
    setNotice("");
    try {
      const response = await fetch(`${backendUrl}/api/monitor/ping-all`, {
        method: "POST",
        headers: { Authorization: `Bearer ${adminToken}` },
      });
      if (!response.ok) throw new Error();
    } catch {
      setNotice("The check is taking long, usually because a server is waking up. Results will appear here when it finishes.");
    }
    await load();
    setIsChecking(false);
  };

  const problems = findProblems(data);
  const services = data.services?.services || [];
  const waiting = services.filter((service) => (service.lastStatus || "unknown") === "unknown").length;
  const allGood = updatedAt && !problems.length && !failed.length && !waiting && services.length > 0;
  let headline = "Loading status...";
  if (updatedAt) {
    if (problems.length) headline = `${problems.length} problem${problems.length === 1 ? "" : "s"} found`;
    else if (failed.length) headline = "Status is incomplete";
    else if (!services.length) headline = "No projects are monitored yet";
    else if (waiting) headline = `${waiting} project${waiting === 1 ? " is" : "s are"} waiting for the first check`;
    else headline = "Everything is working";
  }

  return (
    <div className="space-y-5 select-text">
      <div
        className={`rounded-2xl p-5 border flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
          problems.length ? "bg-rose-50 border-rose-200" : allGood ? "bg-emerald-50 border-emerald-200" : "bg-amber-50 border-amber-200"
        }`}
      >
        <div className="flex items-center gap-3">
          {allGood ? <CheckCircle2 className="text-emerald-600" size={28} /> : <AlertTriangle className={problems.length ? "text-rose-600" : "text-amber-600"} size={28} />}
          <div role="status">
            <h3 className="text-xl font-black text-[#0F172A]">{headline}</h3>
            <p className="text-xs text-[#475569]">{updatedAt ? `Updated ${formatTime(updatedAt)}. Refreshes every 30 seconds.` : "Please wait"}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={checkAll}
          disabled={isChecking}
          className="flex items-center justify-center gap-2 bg-[#0A4FE0] hover:bg-[#0639A8] text-white font-extrabold px-4 py-2.5 rounded-xl text-xs cursor-pointer disabled:opacity-50"
        >
          <RefreshCw size={14} className={isChecking ? "animate-spin" : ""} />
          {isChecking ? "Checking..." : "Check all now"}
        </button>
      </div>

      {notice && <p className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs font-medium">{notice}</p>}
      {failed.length > 0 && (
        <p role="alert" className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium">
          Could not load: {failed.join("; ")}
        </p>
      )}

      {problems.length > 0 && (
        <Card title="Needs attention">
          <ul className="divide-y divide-[#F1F5F9]">
            {problems.map((problem, index) => (
              <li key={`${problem.project}-${index}`} className="py-2.5 text-xs">
                <span className="font-extrabold text-[#0F172A]">{problem.project}</span>
                {problem.since && <span className="text-[#64748B]"> since {formatTime(problem.since)}</span>}
                <p className="text-rose-700 font-medium mt-0.5 break-words">{problem.issue}</p>
              </li>
            ))}
          </ul>
        </Card>
      )}

      <Card title="Errors in the last 24 hours" note="Reported by each project. Repeated errors are counted.">
        {data.errors?.projects?.length > 0 ? (
          <Table headings={["Project", "Errors", "Latest error", "Last seen", ""]}>
            {data.errors.projects.map((row) => (
              <tr key={row.projectName} className="border-t border-[#F1F5F9] text-[#0F172A] align-top">
                <td className="py-2.5 pr-4 font-bold whitespace-nowrap">{row.projectName}</td>
                <td className="py-2.5 pr-4 font-bold text-rose-700">{row.count}</td>
                <td className="py-2.5 pr-4 min-w-56 break-words">
                  {row.lastStatusCode ? `HTTP ${row.lastStatusCode}: ` : ""}{row.lastMessage.slice(0, 160)}
                  {row.lastResolved && <span className="font-bold text-emerald-700"> (recovered)</span>}
                </td>
                <td className="py-2.5 pr-4 whitespace-nowrap">{formatTime(row.lastSeen)}</td>
                <td className="py-2.5 whitespace-nowrap">
                  <button type="button" onClick={() => onOpenLogs(row.projectName)} className="font-bold text-[#0A4FE0] hover:underline cursor-pointer">
                    View logs
                  </button>
                </td>
              </tr>
            ))}
          </Table>
        ) : (
          <p className="text-xs text-[#64748B]">{data.errors ? "No errors were reported." : "Not available."}</p>
        )}
      </Card>

      <Card title="Projects" note="A sleeping server is started automatically. You get a DOWN alert only if it does not start.">
        <Table headings={["Project", "Status", "Response", "HTTP", "Last checked"]}>
          {services.map((service) => {
            const [label, color] = service.isActive === false
              ? ["Paused", "text-slate-500"]
              : isStale(service) ? ["Not checked recently", "text-amber-700"] : SERVICE_LABELS[service.lastStatus] || SERVICE_LABELS.unknown;
            return (
              <tr key={service._id} className="border-t border-[#F1F5F9] text-[#0F172A]">
                <td className="py-2.5 pr-4 font-bold">
                  <a href={service.url} target="_blank" rel="noopener noreferrer" className="hover:underline">{service.name}</a>
                </td>
                <td className={`py-2.5 pr-4 font-bold ${color}`}>{label}</td>
                <td className="py-2.5 pr-4">{service.lastLatencyMs ? `${service.lastLatencyMs} ms` : "--"}</td>
                <td className="py-2.5 pr-4">{service.lastStatusCode || "--"}</td>
                <td className="py-2.5 whitespace-nowrap">{formatTime(service.lastChecked)}</td>
              </tr>
            );
          })}
        </Table>
      </Card>

      <Card title="Render free hours this month" note="Each Render workspace gets 750 hours a month, shared by all its free services. Counted every hour. Render's own Billing page can be about a day behind.">
        {data.usage && !data.usage.configured && (
          <p className="text-xs text-[#64748B]">Not set up yet. Add RENDER_API_KEYS to the central backend in Render.</p>
        )}
        {data.usage?.errors?.length > 0 && (
          <p className="text-xs text-rose-700 font-medium">Not fully counted: {data.usage.errors.join("; ")}</p>
        )}
        {data.usage?.configured && !data.usage.workspaces.length && !data.usage.errors.length && (
          <p className="text-xs text-[#64748B]">Waiting for the first count.</p>
        )}
        {(data.usage?.workspaces || []).map((workspace) => (
          <div key={workspace.id} className="mb-5 last:mb-0">
            <div className="flex flex-wrap justify-between gap-x-4 text-xs text-[#0F172A]">
              <span className="font-extrabold">{workspace.name}</span>
              <span>
                <b>{workspace.hours.toFixed(1)}</b> of {workspace.limit} hours, about {Math.round(workspace.projectedHours)} by month end. Resets {formatTime(data.usage.resetsAt)}
              </span>
            </div>
            <progress
              max={workspace.limit}
              value={Math.min(workspace.hours, workspace.limit)}
              aria-label={`Hours used by ${workspace.name}`}
              className={`w-full h-2 mt-1.5 ${workspace.state === "healthy" ? "accent-emerald-600" : "accent-rose-600"}`}
            />
            <Table headings={["Project", "This month", "Last month", "Counted since"]}>
              {workspace.services.map((service) => (
                <tr key={service.id} className="border-t border-[#F1F5F9] text-[#0F172A]">
                  <td className="py-2.5 pr-4 font-bold">
                    {service.project || service.name}
                    {service.suspended && <span className="text-rose-700"> (suspended)</span>}
                  </td>
                  <td className="py-2.5 pr-4">{service.hours.toFixed(1)}</td>
                  <td className="py-2.5 pr-4">{service.lastMonthHours?.toFixed(1) ?? "--"}</td>
                  <td className="py-2.5 whitespace-nowrap">{formatTime(service.countedFrom)}</td>
                </tr>
              ))}
            </Table>
          </div>
        ))}
      </Card>

      <Card title="Email and Telegram">
        <Table headings={["Project", "Service", "Status", "Emails left", "Last checked"]}>
          {(data.clientServices?.services || []).map((item) => {
            const [label, color] = CLIENT_LABELS[item.status] || CLIENT_LABELS.error;
            return (
              <tr key={item.id} className="border-t border-[#F1F5F9] text-[#0F172A]">
                <td className="py-2.5 pr-4 font-bold">{item.projectName || item.id}</td>
                <td className="py-2.5 pr-4">{item.serviceType || "--"}</td>
                <td className={`py-2.5 pr-4 font-bold ${color}`}>{label}</td>
                <td className="py-2.5 pr-4">{item.details?.credits ?? "--"}</td>
                <td className="py-2.5 whitespace-nowrap">{formatTime(item.lastChecked)}</td>
              </tr>
            );
          })}
        </Table>
      </Card>
    </div>
  );
}
