'use client';

/**
 * TrendChart - Recharts AreaChart の薄いラッパ (compact 版)
 */
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  type TooltipProps,
} from 'recharts';
import { fmt } from '@/lib/format';
import type { DailyAggregated } from '@/lib/types';

type Formatter = (v: number) => string;

interface TrendChartProps {
  title: string;
  sub?: string;
  data: DailyAggregated[];
  dataKey: keyof Pick<DailyAggregated, 'spend' | 'impressions' | 'clicks' | 'ctr' | 'cpc' | 'cpm' | 'conv' | 'cpl'>;
  color: string;
  valueFormatter?: Formatter;
  axisFormatter?: Formatter;
}

interface SeriesPoint {
  date: string;
  mmdd: string;
  value: number;
}

export function TrendChart({
  title, sub, data, dataKey, color,
  valueFormatter = fmt.num,
  axisFormatter,
}: TrendChartProps) {
  const axisFmt = axisFormatter ?? valueFormatter;
  const id = `grad-${String(dataKey)}`;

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
      <div className="rounded-md border border-gray-700 bg-[#13151f]/95 px-2 py-1 text-[11px] shadow-xl">
        <div className="text-gray-500">{point.date}</div>
        <div className="num mt-0.5 font-semibold" style={{ color }}>
          {valueFormatter(point.value)}
        </div>
      </div>
    );
  };

  return (
    <div className="glass-panel p-2 md:p-2.5">
      <div className="flex items-baseline justify-between">
        <div className="text-[11px] font-semibold text-gray-200 md:text-xs">{title}</div>
        {sub && <div className="text-[9px] text-gray-500 md:text-[10px]">{sub}</div>}
      </div>
      <div className="text-[8px] uppercase tracking-wider text-gray-600 md:text-[9px]">
        Last {series.length}d
      </div>
      <div className="mt-1 h-[150px] w-full md:h-[180px]">
        <ResponsiveContainer>
          <AreaChart data={series} margin={{ top: 4, right: 6, left: 0, bottom: 4 }}>
            <defs>
              <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%"   stopColor={color} stopOpacity={0.35} />
                <stop offset="100%" stopColor={color} stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid stroke="#1f2333" vertical={false} />
            <XAxis
              dataKey="mmdd"
              stroke="#6b7280"
              fontSize={11}
              tickLine={false}
              axisLine={false}
              interval={0}
              minTickGap={4}
              tickMargin={6}
            />
            <YAxis
              stroke="#6b7280"
              fontSize={10}
              tickLine={false}
              axisLine={false}
              width={42}
              tickFormatter={axisFmt}
            />
            <Tooltip content={<CustomTooltip />} cursor={{ stroke: color, strokeOpacity: 0.3 }} />
            <Area
              type="monotone"
              dataKey="value"
              stroke={color}
              strokeWidth={1.8}
              fill={`url(#${id})`}
              dot={false}
              activeDot={{ r: 3, fill: color, stroke: '#0a0b0f', strokeWidth: 1.5 }}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
