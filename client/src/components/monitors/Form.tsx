import { useEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import type { Monitor, Draft } from "../../types";
import { api, message } from "../../services/api";
import { toast } from "sonner";
export function Form({
  monitor,
  close,
  refresh,
}: {
  monitor?: Monitor;
  close: () => void;
  refresh: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    ref.current?.showModal();
  }, []);
  const [error, set] = useState(""),
    [saving, save] = useState(false);
  return (
    <dialog ref={ref} onCancel={close}>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          const data: Draft = {
            name: String(f.get("name")),
            url: String(f.get("url")),
            description: String(f.get("description")),
            interval: Number(f.get("interval")),
            timeout: Number(f.get("timeout")),
            isEnabled: f.has("enabled"),
          };
          save(true);
          try {
            if (monitor) await api.patch("/monitors/" + monitor._id, data);
            else await api.post("/monitors", data);
            toast.success(monitor ? "Monitor updated" : "Monitor added");
            refresh();
            close();
          } catch (e) {
            set(message(e));
            save(false);
          }
        }}
      >
        <header>
          <h2>{monitor ? "Edit" : "Add"} monitor</h2>
          <button type="button" onClick={close} aria-label="Close">
            <X />
          </button>
        </header>
        <label>
          Service name
          <input
            name="name"
            required
            maxLength={100}
            defaultValue={monitor?.name}
            placeholder="Production API"
          />
        </label>
        <label>
          Endpoint URL
          <input
            type="url"
            name="url"
            required
            pattern="https?://.+"
            defaultValue={monitor?.url}
            placeholder="https://api.example.com/health"
          />
        </label>
        <label>
          Description
          <textarea
            name="description"
            maxLength={500}
            defaultValue={monitor?.description}
          />
        </label>
        <div className="flex gap-4">
          <label>
            Check interval
            <select name="interval" defaultValue={monitor?.interval ?? 5}>
              {[1, 5, 10].map((n) => (
                <option key={n} value={n}>
                  {n} min
                </option>
              ))}
            </select>
          </label>
          <label>
            Timeout (ms)
            <input
              type="number"
              name="timeout"
              min={500}
              max={30000}
              required
              defaultValue={monitor?.timeout ?? 5000}
            />
          </label>
        </div>
        <label className="flex gap-2">
          <input
            type="checkbox"
            name="enabled"
            defaultChecked={monitor?.isEnabled ?? true}
          />
          Enable monitoring
        </label>
        {error && (
          <p role="alert" className="Down">
            {error}
          </p>
        )}
        <button className="primary" disabled={saving}>
          {saving ? "Saving…" : monitor ? "Save changes" : "Add monitor"}
        </button>
      </form>
    </dialog>
  );
}
