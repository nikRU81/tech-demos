import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts"
import type { MonthPoint } from "@/engine/account360"
import { monthLabel } from "@/engine/months"
import { formatRub } from "@/lib/format"

export function VolumeChart({ series }: { series: MonthPoint[] }) {
  const data = series.map((point) => ({
    ...point,
    label: monthLabel(point.month),
  }))
  return (
    <div className="h-56 w-full">
      <ResponsiveContainer>
        <LineChart data={data}>
          <CartesianGrid strokeDasharray="3 3" />
          <XAxis dataKey="label" tick={{ fontSize: 11 }} interval={2} />
          <YAxis tick={{ fontSize: 11 }} tickFormatter={(value: number) => `${Math.round(value / 1000)} тыс.`} />
          <Tooltip formatter={(value) => formatRub(Number(value))} />
          <Line type="monotone" dataKey="revenueRub" name="Выручка" stroke="#0369a1" strokeWidth={2} dot={false} />
          <Line type="monotone" dataKey="marginRub" name="Маржа" stroke="#0f766e" strokeWidth={2} dot={false} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  )
}
