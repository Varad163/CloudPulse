import { useState, useEffect } from "react";
import {
  Link,
  NavLink,
  useLocation,
  useMatch,
  useNavigate,
} from "react-router-dom";
import {
  Activity,
  LayoutDashboard,
  Radio,
  TriangleAlert,
  History as Clock,
  Plus,
  Sun,
  Moon,
  RefreshCw,
  Pause,
  Play,
  Pencil,
  Trash2,
  Zap,
  Menu,
} from "lucide-react";
import { Toaster, toast } from "sonner";
import { useData } from "./hooks/useData";
import { Summary } from "./components/dashboard/Summary";
import { Form } from "./components/monitors/Form";
import { History } from "./pages/History";
import type { Monitor } from "./types";
import { Badge, Loading, Empty, date, ms } from "./components/ui/common";
import { api, message } from "./services/api";
const links = [
  ["/", "Overview", LayoutDashboard],
  ["/monitors", "Monitors", Radio],
  ["/incidents", "Incidents", TriangleAlert],
  ["/activity", "Activity History", Clock],
] as const;
export default function App() {
  const [v, tick] = useState(0),
    [light, theme] = useState(localStorage.theme === "light"),
    [open, menu] = useState(false);
  const [modal, show] = useState<Monitor | true>(),
    [search, query] = useState(""),
    [filter, set] = useState(""),
    [busy, lock] = useState("");
  const refresh = () => tick((n) => n + 1);
  useEffect(() => {
    const timer = setInterval(refresh, 15000);
    return () => clearInterval(timer);
  }, []);
  const { data: monitors, error } = useData<Monitor[]>("/monitors", v);
  const path = useLocation().pathname.replace(/\/$/, "") || "/";
  const navigate = useNavigate();
  const id = useMatch("/monitors/:id")?.params.id;
  const current = monitors?.find((m) => m._id === id);
  const title = id
    ? current?.name || "Monitor"
    : links.find(([url]) => url === path)?.[1] || "Page not found";
  const shared = { version: v, retry: refresh, id };
  async function act(m: Monitor, action: string) {
    if (
      action === "delete" &&
      !confirm("Delete " + m.name + " and all its history?")
    )
      return;
    lock(m._id);
    try {
      const url = "/monitors/" + m._id;
      if (action === "delete") {
        await api.delete(url);
        if (id) navigate("/monitors");
      } else if (action === "toggle") await api.patch(url + "/toggle");
      else await api.post(url + "/check");
      toast.success(
        action === "check"
          ? "Check complete"
          : action === "toggle"
            ? "Monitoring updated"
            : "Monitor deleted",
      );
      refresh();
    } catch (e) {
      toast.error(message(e));
    } finally {
      lock("");
    }
  }
  function controls(m: Monitor) {
    return (
      <div className="flex gap-2">
        {(
          [
            ["Check now", Zap, "check"],
            [
              m.isEnabled ? "Pause" : "Resume",
              m.isEnabled ? Pause : Play,
              "toggle",
            ],
            ["Edit", Pencil, "edit"],
            ["Delete", Trash2, "delete"],
          ] as const
        ).map(([label, Icon, a]) => (
          <button
            key={a}
            title={label}
            aria-label={label + " " + m.name}
            disabled={!!busy || (!m.isEnabled && a === "check")}
            onClick={() => (a === "edit" ? show(m) : act(m, a))}
          >
            <Icon
              className={busy === m._id && a === "check" ? "animate-pulse" : ""}
            />
            {id && a === "check" && label}
          </button>
        ))}
      </div>
    );
  }
  const list = monitors?.filter(
    (m) =>
      (!filter || filter === m.status) &&
      (m.name + " " + m.url).toLowerCase().includes(search.toLowerCase()),
  );
  return (
    <div className={"shell " + (light ? "light" : "")}>
      <Toaster theme={light ? "light" : "dark"} />
      <aside className={open ? "open" : ""}>
        <Link className="logo" to="/" onClick={() => menu(false)}>
          <b>
            <Activity />
          </b>
          CloudPulse
        </Link>
        <small>WORKSPACE</small>
        {links.map(([url, label, Icon]) => (
          <NavLink key={url} to={url} onClick={() => menu(false)}>
            <Icon />
            {label}
          </NavLink>
        ))}
        <footer>
          <i
            className={error ? "Down" : monitors ? "Operational" : "Pending"}
          />
          {error
            ? "API unavailable"
            : monitors
              ? "API connected"
              : "Connecting…"}
        </footer>
      </aside>
      <main>
        <nav>
          <button
            className="mobile"
            aria-label="Menu"
            onClick={() => menu(!open)}
          >
            <Menu />
          </button>
          <span className="mr-auto">
            CloudPulse <span className="mx-2">/</span> {id ? "Monitors" : title}
          </span>
          <button
            aria-label="Refresh"
            onClick={() => {
              refresh();
              toast("Refreshing data");
            }}
          >
            <RefreshCw />
          </button>
          <button
            aria-label="Toggle theme"
            onClick={() => {
              localStorage.theme = light ? "dark" : "light";
              theme(!light);
            }}
          >
            {light ? <Moon /> : <Sun />}
          </button>
          <button className="primary" onClick={() => show(true)}>
            <Plus />
            Add Monitor
          </button>
        </nav>
        <article>
          <header>
            <div>
              <h1>{title}</h1>
              <p>
                {id
                  ? current?.url
                  : path === "/"
                    ? "Availability and performance across your services."
                    : path === "/monitors"
                      ? "Manage endpoints and monitoring schedules."
                      : path === "/incidents"
                        ? "Track outages and recoveries."
                        : "Review completed health checks."}
              </p>
            </div>
            {current
              ? controls(current)
              : monitors && (
                  <small className="flex items-center gap-2">
                    <i className="Operational" />
                    Auto-refresh · 15s
                  </small>
                )}
          </header>
          {!monitors ? (
            <Loading error={error} retry={refresh} />
          ) : id && !current ? (
            <Empty>
              Monitor not found. <Link to="/monitors">Back to monitors</Link>
            </Empty>
          ) : (
            <>
              {current && (
                <section>
                  <header>
                    <Badge status={current.status} />
                    <span>Every {current.interval} min</span>
                    <span>Timeout {ms(current.timeout)}</span>
                    <span>Last checked {date(current.lastCheckedAt)}</span>
                    <span>{ms(current.lastResponseTime)}</span>
                  </header>
                  {current.description && (
                    <p className="p-5">{current.description}</p>
                  )}
                </section>
              )}
              {(path === "/" || id) && <Summary {...shared} />}
              {path === "/monitors" && (
                <section>
                  <header>
                    <input
                      type="search"
                      aria-label="Search monitors"
                      placeholder="Search by name or URL"
                      value={search}
                      onChange={(e) => query(e.target.value)}
                    />
                    <select
                      aria-label="Status"
                      value={filter}
                      onChange={(e) => set(e.target.value)}
                    >
                      <option value="">All statuses</option>
                      {["Operational", "Down", "Pending", "Paused"].map((s) => (
                        <option key={s}>{s}</option>
                      ))}
                    </select>
                  </header>
                  {list?.length ? (
                    <div className="overflow-auto">
                      <table>
                        <thead>
                          <tr>
                            {[
                              "Service",
                              "Status",
                              "Interval",
                              "Last check",
                              "Response",
                              "Actions",
                            ].map((t) => (
                              <th key={t}>{t}</th>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          {list.map((m) => (
                            <tr key={m._id}>
                              <td>
                                <Link to={"/monitors/" + m._id}>{m.name}</Link>
                                <small className="block max-w-64 truncate">
                                  {m.url}
                                </small>
                              </td>
                              <td>
                                <Badge status={m.status} />
                              </td>
                              <td>{m.interval} min</td>
                              <td>{date(m.lastCheckedAt)}</td>
                              <td>{ms(m.lastResponseTime)}</td>
                              <td>{controls(m)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  ) : (
                    <Empty>
                      {monitors.length
                        ? "No matching monitors"
                        : "Add your first monitor to start checking uptime."}
                    </Empty>
                  )}
                </section>
              )}
              {(id || path === "/" || path === "/incidents") && (
                <History
                  key={"i" + path}
                  monitors={monitors}
                  incident
                  compact={path === "/"}
                  {...shared}
                />
              )}
              {(id || path === "/" || path === "/activity") && (
                <History
                  key={"c" + path}
                  monitors={monitors}
                  compact={path === "/"}
                  {...shared}
                />
              )}
            </>
          )}
        </article>
      </main>
      {modal && (
        <Form
          monitor={modal === true ? undefined : modal}
          close={() => show(undefined)}
          refresh={refresh}
        />
      )}
    </div>
  );
}
