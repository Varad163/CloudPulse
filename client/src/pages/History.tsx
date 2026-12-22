import { useState } from "react";
import { Link } from "react-router-dom";
import type { Monitor, Check, Page, Incident } from "../types";
import { useData } from "../hooks/useData";
import { Loading, Empty, Badge, ms, date } from "../components/ui/common";
export function History({
  monitors,
  incident = false,
  compact = false,
  id,
  version,
  retry,
}: {
  monitors: Monitor[];
  incident?: boolean;
  compact?: boolean;
  id?: string;
  version: number;
  retry: () => void;
}) {
  const [page, setPage] = useState(1),
    [service, select] = useState(id || ""),
    [status, filter] = useState("");
  const path = incident ? "incidents" : "health-checks";
  const { data, error } = useData<Page<Check | Incident>>(
    "/" +
      path +
      "?page=" +
      page +
      "&limit=" +
      (compact ? 5 : 15) +
      (service ? "&monitorId=" + service : "") +
      (status ? "&status=" + status : ""),
    version,
  );
  return (
    <section>
      <header>
        <h2>
          {compact ? "Recent " : ""}
          {incident
            ? compact
              ? "incidents"
              : "Incidents"
            : compact
              ? "health checks"
              : "Health checks"}
        </h2>
        {compact ? (
          <Link to={"/" + (incident ? "incidents" : "activity")}>
            View all →
          </Link>
        ) : (
          <div className="flex flex-wrap gap-2">
            {!id && (
              <select
                aria-label="Service"
                value={service}
                onChange={(e) => {
                  select(e.target.value);
                  setPage(1);
                }}
              >
                <option value="">All services</option>
                {monitors.map((m) => (
                  <option key={m._id} value={m._id}>
                    {m.name}
                  </option>
                ))}
              </select>
            )}
            <select
              aria-label="Status"
              value={status}
              onChange={(e) => {
                filter(e.target.value);
                setPage(1);
              }}
            >
              <option value="">All statuses</option>
              {(incident
                ? ["Ongoing", "Resolved"]
                : ["Operational", "Down"]
              ).map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </div>
        )}
      </header>
      {!data ? (
        <Loading error={error} retry={retry} />
      ) : !data.items.length ? (
        <Empty>
          {incident ? "No incidents to display" : "No matching checks yet"}
        </Empty>
      ) : (
        <div className="overflow-auto">
          <table>
            <thead>
              <tr>
                {(incident
                  ? [
                      "Service",
                      "Status",
                      "Started",
                      "Recovered",
                      "Duration",
                      "Reason",
                    ]
                  : [
                      "Service",
                      "Status",
                      "HTTP",
                      "Response",
                      "Checked",
                      "Error",
                    ]
                ).map((t) => (
                  <th key={t}>{t}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {data.items.map((r) => (
                <tr key={r._id}>
                  <td>
                    <Link to={"/monitors/" + r.monitorId}>
                      {monitors.find((m) => m._id === r.monitorId)?.name ??
                        "Unknown"}
                    </Link>
                  </td>
                  <td>
                    <Badge status={r.status} />
                  </td>
                  {"startedAt" in r ? (
                    <>
                      <td>{date(r.startedAt)}</td>
                      <td>{date(r.resolvedAt)}</td>
                      <td>
                        {Math.floor(
                          (r.duration ?? Date.now() - Date.parse(r.startedAt)) /
                            1000,
                        )}{" "}
                        s
                      </td>
                      <td>{r.reason}</td>
                    </>
                  ) : (
                    <>
                      <td>{r.statusCode ?? "—"}</td>
                      <td>{ms(r.responseTime)}</td>
                      <td>{date(r.checkedAt)}</td>
                      <td>{r.errorMessage || "—"}</td>
                    </>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {!compact && data && (page > 1 || data.total > data.limit) && (
        <header>
          <button disabled={page === 1} onClick={() => setPage(page - 1)}>
            Previous
          </button>
          Page {page}
          <button
            disabled={page * data.limit >= data.total}
            onClick={() => setPage(page + 1)}
          >
            Next
          </button>
        </header>
      )}
    </section>
  );
}
