import {
  Bar,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import type { CashFlowForecast } from '@/domain/types'
import { formatRub } from '@/lib/utils'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'

interface Props {
  forecast: CashFlowForecast
}

export function CashFlowChart({ forecast }: Props) {
  const data = forecast.weeks.map((w) => ({
    name: w.label,
    inflow: w.inflowRub / 1_000_000,
    outflow: w.outflowRub / 1_000_000,
    closing: w.closingRub / 1_000_000,
    cashGap: w.cashGap,
    bufferBreach: w.bufferBreach,
  }))

  const bufferMln =
    forecast.minBufferRub != null ? forecast.minBufferRub / 1_000_000 : null

  return (
    <Card className="h-full">
      <CardHeader>
        <CardTitle>Прогноз ДДС на 13 недель</CardTitle>
        <p className="text-xs text-muted-foreground">
          Поступления, выплаты и остаток с учётом очереди согласования
        </p>
      </CardHeader>
      <CardContent className="h-[320px] pt-0">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="oklch(0.9 0.01 250)" />
            <XAxis dataKey="name" tick={{ fontSize: 11 }} />
            <YAxis
              tick={{ fontSize: 11 }}
              tickFormatter={(v) => `${v}`}
              label={{ value: 'млн ₽', angle: -90, position: 'insideLeft', fontSize: 11 }}
            />
            <Tooltip
              formatter={(value) => {
                const n = typeof value === 'number' ? value : Number(value)
                return `${Number.isFinite(n) ? n.toFixed(2) : '0'} млн ₽`
              }}
              labelFormatter={(l) => `Неделя ${l}`}
            />
            <Legend
              formatter={(v) =>
                v === 'inflow' ? 'Поступления' : v === 'outflow' ? 'Выплаты' : 'Остаток'
              }
            />
            {bufferMln != null ? (
              <ReferenceLine
                y={bufferMln}
                stroke="oklch(0.55 0.12 155)"
                strokeDasharray="4 4"
                label={{ value: 'Неснижаемый остаток', position: 'insideTopRight', fontSize: 10 }}
              />
            ) : null}
            <Bar dataKey="inflow" fill="oklch(0.55 0.12 155 / 0.55)" barSize={12} />
            <Bar dataKey="outflow" fill="oklch(0.55 0.2 25 / 0.5)" barSize={12} />
            <Line
              type="monotone"
              dataKey="closing"
              stroke="oklch(0.38 0.08 250)"
              strokeWidth={2}
              dot={(props) => {
                const { cx, cy, payload } = props
                const fill = payload.cashGap
                  ? 'oklch(0.55 0.2 25)'
                  : payload.bufferBreach
                    ? 'oklch(0.72 0.14 75)'
                    : 'oklch(0.38 0.08 250)'
                return <circle cx={cx} cy={cy} r={4} fill={fill} stroke="#fff" strokeWidth={1} />
              }}
            />
          </ComposedChart>
        </ResponsiveContainer>
        <p className="tabular-money mt-2 text-xs text-muted-foreground">
          Стартовый остаток: {formatRub(forecast.openingRub)}
          {forecast.minBufferRub != null
            ? ` · Порог ликвидности: ${formatRub(forecast.minBufferRub)}`
            : ' · Порог ликвидности не задан'}
        </p>
      </CardContent>
    </Card>
  )
}