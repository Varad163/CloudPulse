import { Activity } from "lucide-react";
export const ms = (n?: number | null) => (n == null ? "N/A" : n + " ms");
export const date = (v: string) => (v ? new Date(v).toLocaleString() : "—");
export function Badge({ status }: { status: string }) {
  return (
    <span className={"badge " + status}>
      <i />
      {status}
    </span>
  );
}
export function Empty({ children }: { children: React.ReactNode }) {
  return (
    <div className="empty">
      <Activity size={24} />
      {children}
    </div>
  );
}
export function Loading({
  error,
  retry,
}: {
  error?: string;
  retry: () => void;
}) {
  return error ? (
    <div className="empty">
      {error}
      <button onClick={retry}>Retry</button>
    </div>
  ) : (
    <div aria-label="Loading" className="skeleton animate-pulse" />
  );
}
