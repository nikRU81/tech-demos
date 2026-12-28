import {
  Bar,
  BarChart,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts"
import type { AgingBucket, CashForecast, RoiResult } from "../domain/types"
import { bucketLabel } from "../lib/labels"

export function CashflowChart({ forecast }: { forecast: CashForecast }) {
  const data = forecast.weeks.map((week) => ({
    name: week.label,
    inflow: Number((week.inflowRub / 1_000_000).toFixed(2)),
    outflow: Number((week.outflowRub / 1_000_000).toFixed(2)),
    closing: Number((week.closingRub / 1_000_000).toFixed(2)),
  }))
  return (
    <div className="h-64 w-full" data-testid="cashflow-chart">
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart data={data}>
          <CartesianGrid strokeDasharray="3 3" />
          <XAxis dataKey="name" />
          <YAxis />
          <Tooltip />
          <Legend />
          <Bar dataKey="inflow" name="Поступления, млн ₽" fill="#2f7d57" isAnimationActive={false} />
          <Bar dataKey="outflow" name="Платежи, млн ₽" fill="#b42318" isAnimationActive={false} />
          <Line dataKey="closing" name="Остаток, млн ₽" stroke="#1e3a5f" strokeWidth={2} isAnimationActive={false} />
          <ReferenceLine y={18} stroke="#b8860b" strokeDasharray="4 4" />
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  )
}

export function AgingChart({ totals }: { totals: Record<AgingBucket, number> }) {
  const data = (Object.keys(totals) as AgingBucket[]).map((bucket) => ({
    name: bucketLabel(bucket),
    value: Number((totals[bucket] / 1_000_000).toFixed(2)),
  }))
  return (
    <div className="h-56 w-full" data-testid="aging-chart">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data}>
          <CartesianGrid strokeDasharray="3 3" />
          <XAxis dataKey="name" />
          <YAxis />
          <Tooltip />
          <Bar dataKey="value" name="Остаток, млн ₽" fill="#1e3a5f" isAnimationActive={false} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}

export function RoiWaterfall({ result }: { result: RoiResult }) {
  const data = result.waterfall.map((item) => ({
    name: item.name,
    value: Number((item.value / 1_000_000).toFixed(2)),
  }))
  return (
    <div className="h-64 w-full" data-testid="roi-waterfall">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data}>
          <CartesianGrid strokeDasharray="3 3" />
          <XAxis dataKey="name" interval={0} angle={-12} textAnchor="end" height={60} />
          <YAxis />
          <Tooltip />
          <Bar dataKey="value" name="млн ₽" fill="#1e3a5f" isAnimationActive={false} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}
