'use client';

import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  type TooltipProps,
} from 'recharts';
import { fmt } from '@/lib/format';
import type { DayMetrics } from '@/lib/types';

type Key = 'spend' | 'ctr' | 'cpc' | 'conv' | 'cpl';

interface MiniTrendChartProps {
  title: string;
  data: DayMetrics[];
  dataKey: Key;
  color: string;
  valueFormatter: (v: number) => string;
}

interface SeriesPoint {
  date: string;
  mmdd: string;
  value: number;
}

export function MiniTrendChart({
  title, data, dataKey, color, valueFormatter,
}: MiniTrendChartProps) {
  const id = `mini-grad-${dataKey}`;
  const series: SeriesPoint[] = data.map(d => ({
    date: d.date,
    mmdd: fmt.mmdd(d.date),
    value: Number(d[dataKey]) || 0,
  }));

  const CustomTooltip = ({ active, payload }: TooltipProps<number, string>) => {
    if (!active || !payload || payload.length === 0) return null;
    const p = payload[0];
    if (!p) return null;
    const point = p.payload as SeriesPoint;
    return (
      <div className="rounded-md border border-gray-700 bg-[#13151f]/95 px-2 py-1 text-[10px] shadow-xl">
        <div className="text-gray-500">{point.date}</div>
        <div className="num mt-0.5 font-semibold" style={{ color }}>
          {valueFormatter(point.value)}
        </div>
      </div>
    );
  };

  return (
    <div className="rounded-md border border-gray-800/80 bg-[#0f111a] p-2">
      <div className="mb-1 flex items-baseline justify-between">
        <div className="text-[10px] font-semibold uppercase tracking-wider text-gray-300">{title}</div>
        <div className="text-[9px] text-gray-600">{series.length}d</div>
      </div>
      <div className="h-[120px] w-full">
        <ResponsiveContainer>
          <AreaChart data={series} margin={{ top: 4, right: 6, left: 0, bottom: 4 }}>
            <defs>
              <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%"   stopColor={color} stopOpacity={0.4} />
                <stop offset="100%" stopColor={color} stopOpacity={0}   />
              </linearGradient>
            </defs>
            <XAxis
              dataKey="mmdd"
              stroke="#6b7280"
              fontSize={10}
              tickLine={false}
              axisLine={false}
              interval={0}
              minTickGap={4}
              tickMargin={4}
            />
            <YAxis hide />
            <Tooltip content={<CustomTooltip />} cursor={{ stroke: color, strokeOpacity: 0.3 }} />
            <Area
              type="monotone"
              dataKey="value"
              stroke={color}
              strokeWidth={1.6}
              fill={`url(#${id})`}
              dot={false}
              activeDot={{ r: 2.5, fill: color, stroke: '#0a0b0f', strokeWidth: 1 }}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
