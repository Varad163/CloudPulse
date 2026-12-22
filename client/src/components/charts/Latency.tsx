import type { Check } from "../../types";
import {
  AreaChart,
  Area,
  CartesianGrid,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import { date } from "../ui/common";
export default function Latency({ data }: { data: Check[] }) {
  return (
    <ResponsiveContainer width="100%" height="100%">
      <AreaChart data={data} margin={{ right: 20, top: 10 }}>
        <defs>
          <linearGradient id="area" x1="0" y1="0" x2="0" y2="1">
            <stop stopColor="#36daca" stopOpacity=".32" />
            <stop offset="1" stopColor="#36daca" stopOpacity="0" />
          </linearGradient>
        </defs>
        <CartesianGrid
          vertical={false}
          stroke="var(--line)"
          strokeDasharray="4 5"
        />
        <XAxis
          dataKey="checkedAt"
          tickFormatter={(t) => new Date(t).toLocaleTimeString()}
          minTickGap={40}
        />
        <YAxis unit="ms" />
        <Tooltip
          labelFormatter={(t) => date(String(t))}
          contentStyle={{
            background: "var(--panel)",
            borderColor: "var(--line)",
          }}
        />
        <Area
          name="Response"
          unit=" ms"
          dataKey="responseTime"
          stroke="#36daca"
          strokeWidth={2}
          fill="url(#area)"
          dot={data.length < 10}
        />
      </AreaChart>
    </ResponsiveContainer>
  );
}
