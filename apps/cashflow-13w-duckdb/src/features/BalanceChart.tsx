import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { formatWeekRange } from '@/domain/calendar'
import type { ForecastResult } from '@/domain/types'
import { formatMln } from '@/lib/format'

type Props = {
  current: ForecastResult
  baseline: ForecastResult
  minBalanceRub: number
  onSelectWeek: (weekNo: number) => void
}

export function BalanceChart({ current, baseline, minBalanceRub, onSelectWeek }: Props) {
  const data = current.weeks.map((week, index) => ({
    weekNo: week.weekNo,
    label: week.weekNo,
    range: formatWeekRange(week.startDate, week.endDate),
    current: week.closingRub / 1_000_000,
    baseline: (baseline.weeks[index]?.closingRub ?? 0) / 1_000_000,
  }))

  return (
    <div className="h-[280px] w-full sm:h-[360px]" data-testid="balance-chart">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart
          data={data}
          margin={{ top: 12, right: 12, left: 0, bottom: 4 }}
          onClick={(state) => {
            const weekNo = Number(state?.activeLabel)
            if (Number.isFinite(weekNo) && weekNo >= 1 && weekNo <= 13) onSelectWeek(weekNo)
          }}
        >
          <CartesianGrid stroke="#4a3b2e" strokeDasharray="3 3" />
          <XAxis
            dataKey="label"
            type="number"
            domain={[1, 13]}
            ticks={[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13]}
            tick={{ fill: '#cbb79a', fontSize: 11 }}
          />
          <YAxis
            tick={{ fill: '#cbb79a', fontSize: 12 }}
            tickFormatter={(value) => `${value}`}
            width={42}
          />
          <Tooltip
            contentStyle={{
              background: '#241c16',
              border: '1px solid #4a3b2e',
              color: '#f3e6d4',
            }}
            formatter={(value, name) => {
              const amount = typeof value === 'number' ? value : Number(value)
              const label = name === 'baseline' ? 'Базовый' : 'Текущий'
              return [`${formatMln(amount * 1_000_000)} млн ₽`, label]
            }}
            labelFormatter={(label) => {
              const row = data.find((item) => item.label === Number(label))
              return row ? `Неделя ${row.weekNo} · ${row.range}` : `Неделя ${label}`
            }}
          />
          <ReferenceLine
            y={minBalanceRub / 1_000_000}
            stroke="#d4654a"
            strokeDasharray="5 4"
            label={{ value: 'Минимум', fill: '#d4654a', fontSize: 11, position: 'insideTopRight' }}
          />
          <Line
            type="linear"
            dataKey="baseline"
            stroke="#8d7a62"
            strokeWidth={2}
            dot={false}
            name="baseline"
            isAnimationActive={false}
          />
          <Line
            type="linear"
            dataKey="current"
            stroke="#e2b15a"
            strokeWidth={3}
            dot={{ r: 3, fill: '#e2b15a' }}
            name="current"
            isAnimationActive={false}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  )
}
