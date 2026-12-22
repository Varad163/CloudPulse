export interface Draft {
  name: string;
  url: string;
  description: string;
  interval: number;
  timeout: number;
  isEnabled: boolean;
}
export interface Monitor extends Draft {
  _id: string;
  status: string;
  lastResponseTime: number | null;
  lastCheckedAt: string;
  lastStatusCode: number;
}
export interface Check {
  _id: string;
  monitorId: string;
  status: string;
  checkedAt: string;
  responseTime: number;
  statusCode: number;
  errorMessage: string;
}
export interface Incident {
  _id: string;
  monitorId: string;
  status: string;
  startedAt: string;
  resolvedAt: string;
  reason: string;
  duration: number;
}
export interface Page<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
}
export interface Stats {
  total: number;
  Operational: number;
  Down: number;
  Paused: number;
  Pending: number;
  average: number | null;
  uptime: number | null;
  checks: number;
}
