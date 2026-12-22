import { Globe, ChartNoAxesCombined, Timer, Radio } from "lucide-react";
import { useData } from "../../hooks/useData";
import type { Stats, Check } from "../../types";
import { lazy, Suspense } from "react";
const Latency = lazy(() => import("../charts/Latency"));
import { Loading, ms, Empty } from "../ui/common";
export function Summary({
  id,
  version,
  retry,
}: {
  id?: string;
  version: number;
  retry: () => void;
}) {
  const query = id ? "?monitorId=" + id : "";
  const { data: s, error } = useData<Stats>(
    "/dashboard/stats" + query,
    version,
  );
  const points = useData<Check[]>("/dashboard/response-times" + query, version);
  if (!s) return <Loading error={error} retry={retry} />;
  const cards = [
    {
      title: id ? "Checks" : "Total monitors",
      value: id ? s.checks : s.total,
      Icon: Globe,
    },
    {
      title: id ? "Last 30 days uptime" : "Overall uptime",
      value: s.uptime == null ? "N/A" : s.uptime.toFixed(2) + "%",
      Icon: ChartNoAxesCombined,
    },
    { title: "Avg. response time", value: ms(s.average), Icon: Timer },
    { title: "Operational", value: s.Operational, Icon: Radio },
  ];
  const statuses = ["Operational", "Down", "Pending", "Paused"] as const;
  let offset = 0;
  return (
    <>
      <div className="grid grid-cols-2 xl:grid-cols-4 gap-4">
        {cards.map(({ title, value, Icon }) => (
          <section className="metric" key={title}>
            <div>
              <span>{title}</span>
              <strong>{value}</strong>
            </div>
            <b>
              <Icon />
            </b>
          </section>
        ))}
      </div>
      <div className={"grid gap-4 " + (!id ? "lg:grid-cols-[2fr_1fr]" : "")}>
        <section>
          <header>
            <h2>Response time</h2>
            <small>Last 60 checks</small>
          </header>
          <div className="plot">
            {points.data ? (
              points.data.length ? (
                <Suspense fallback={<div>Loading chart…</div>}>
                  <Latency data={points.data} />
                </Suspense>
              ) : (
                <Empty>Response times will appear after the first check.</Empty>
              )
            ) : (
              <Loading error={points.error} retry={retry} />
            )}
          </div>
        </section>
        {!id && (
          <section>
            <header>
              <h2>Monitor status</h2>
            </header>
            <div className="ringbox">
              <div className="ring">
                <svg viewBox="0 0 100 100">
                  <circle cx="50" cy="50" r="43" stroke="var(--line)" />
                  {statuses.map((k) => {
                    const size = s.total ? (100 * s[k]) / s.total : 0;
                    offset += size;
                    return (
                      <circle
                        key={k}
                        className={k}
                        stroke="currentColor"
                        cx="50"
                        cy="50"
                        r="43"
                        pathLength="100"
                        strokeDasharray={size + " 100"}
                        strokeDashoffset={size - offset}
                      />
                    );
                  })}
                </svg>
                <div>
                  <strong>{s.total}</strong>
                  <small>Total</small>
                </div>
              </div>
              <div className="grow">
                {statuses.map((k) => (
                  <div key={k} className="flex gap-2 items-center my-3">
                    <i className={k} />
                    {k}
                    <span className="ml-auto">{s[k]}</span>
                  </div>
                ))}
              </div>
            </div>
          </section>
        )}
      </div>
    </>
  );
}
