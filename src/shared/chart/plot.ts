import type { CustomSeriesOption, LineSeriesOption } from 'echarts/charts';
import type { EChartsCoreOption } from 'echarts/core';
import type { ObservationPoint, PredictionPoint } from '../domain/types';
import { hour, localTime } from '../utils/date';

type Point = { timestamp: string; value: number; lower?: number; upper?: number };
export function withGaps(rows: Point[], step?: number) {
  const data: Array<[number, number | null]> = [];
  rows.forEach((p, i) => {
    const time = Date.parse(p.timestamp);
    const previous = i ? Date.parse(rows[i - 1].timestamp) : undefined;
    if (previous !== undefined && step && time - previous > step * 1.5)
      data.push([previous + step, null]);
    data.push([time, p.value]);
  });
  return data;
}
// Each polygon spans two adjacent, complete timestamps. A lone interval is a vertical whisker.
export function bandData(rows: Point[], step?: number) {
  const bounds = rows.map((p) =>
    p.lower !== undefined && p.upper !== undefined && p.lower <= p.upper
      ? [Date.parse(p.timestamp), p.lower, p.upper]
      : null
  );
  const adjacent = (i: number) =>
    bounds[i] && bounds[i + 1] && step && bounds[i + 1]![0] - bounds[i]![0] <= step * 1.5;
  return bounds.flatMap((p, i) =>
    !p ? [] : adjacent(i) ? [[...p, ...bounds[i + 1]!]] : adjacent(i - 1) ? [] : [[...p, ...p]]
  );
}
export function band(rows: Point[], color: string, step?: number): CustomSeriesOption {
  return {
    type: 'custom',
    silent: true,
    clip: true,
    tooltip: { show: false },
    z: 1,
    data: bandData(rows, step),
    encode: { x: [0, 3], y: [1, 2, 4, 5] },
    renderItem: (_, api) => {
      const xy = (x: number, y: number) => api.coord([api.value(x), api.value(y)]);
      const points = [xy(0, 1), xy(0, 2), xy(3, 5), xy(3, 4)];
      return {
        type: 'polygon',
        shape: { points },
        style: {
          fill: color,
          opacity: 0.16,
          stroke: api.value(0) === api.value(3) ? color : undefined,
          lineWidth: 3
        }
      };
    }
  };
}
export type Plot = {
  observed: ObservationPoint[];
  history: PredictionPoint[];
  future: PredictionPoint[];
  residual?: Point[];
  start: number;
  now: number;
  fixed: boolean;
  zone: string;
  unit: string;
  cadence?: number;
  dark: boolean;
  compact: boolean;
};
export function options(p: Plot): EChartsCoreOption {
  const local = localTime(p.zone);
  const color = p.dark ? '#adc1d2' : '#5c6d82';
  const teal = p.dark ? '#36d4b7' : '#008e81',
    purple = p.dark ? '#b19aff' : '#7855df',
    orange = p.dark ? '#ffc178' : '#da8730';
  const end = p.future.length ? Date.parse(p.future[p.future.length - 1].timestamp) : p.now;
  const step = p.cadence ? p.cadence * 1000 : undefined;
  const line = (
    rows: Point[],
    name: string,
    ink: string,
    style: 'solid' | 'dashed' | 'dotted',
    spacing = step
  ): LineSeriesOption => {
    const data = withGaps(rows, spacing);
    return {
      type: 'line',
      name,
      data,
      connectNulls: false,
      lineStyle: { color: ink, width: style === 'dashed' ? 1.9 : 2.7, type: style },
      color: ink,
      showSymbol: true,
      showAllSymbol: true,
      symbol: 'circle',
      symbolSize:
        rows === p.future
          ? 7
          : !spacing
            ? 5
            : (_value, params) => {
                const i = params.dataIndex;
                return data?.[i - 1]?.[1] == null && data?.[i + 1]?.[1] == null ? 5 : 0;
              },
      ...(spacing ? {} : { lineStyle: { opacity: 0 } }),
      emphasis: { scale: 1.6 }
    };
  };
  const base = p.residual
    ? line(p.residual, 'Residual', teal, 'solid')
    : line(p.observed, 'Observed', teal, 'solid');
  if (!p.residual)
    base.areaStyle = {
      color: {
        type: 'linear',
        x: 0,
        y: 0,
        x2: 0,
        y2: 1,
        colorStops: [
          { offset: 0, color: teal + '35' },
          { offset: 1, color: teal + '02' }
        ]
      }
    };
  if (!p.fixed && !p.residual)
    base.markLine = {
      silent: true,
      symbol: 'none',
      lineStyle: { type: 'dashed', color, width: 1.2 },
      label: {
        formatter: 'Now',
        position: 'end',
        offset: p.future.length ? [0, 0] : [-12, 0],
        backgroundColor: p.dark ? '#41556d' : '#293950',
        color: '#fff',
        padding: [4, 7],
        borderRadius: 4,
        fontSize: 11
      },
      data: [{ xAxis: p.now }]
    };
  const series: (LineSeriesOption | CustomSeriesOption)[] = [base];
  if (!p.residual) {
    if (p.history.length)
      series.unshift(band(p.history, orange, step), line(p.history, 'Historical', orange, 'dashed'));
    if (p.future.length)
      series.push(band(p.future, purple, hour), line(p.future, 'Forecast', purple, 'dotted', hour));
  }
  const lookup = new Map([...p.history, ...p.future].map((f) => [Date.parse(f.timestamp), f]));
  type Tip = { seriesName: string; value: [number, number | null] };
  return {
    animation: false,
    useUTC: true,
    grid: { top: 34, left: p.compact ? 32 : 40, right: p.compact ? 12 : 22, bottom: 36 },
    textStyle: { fontFamily: 'Inter Variable, sans-serif' },
    tooltip: {
      trigger: 'axis',
      renderMode: 'richText',
      confine: true,
      axisPointer: { type: 'line', snap: true },
      formatter: (items: Tip[]) => {
        const valid = items.filter((i) => i.value[1] != null && i.seriesName);
        if (!valid.length) return '';
        const time = valid[0].value[0];
        const pred = lookup.get(time);
        const lines = [
          local.detailed(time),
          ...valid
            .filter((i) => i.value[0] === time)
            .map((i) => i.seriesName + '   ' + i.value[1]?.toFixed(2) + ' ' + p.unit)
        ];
        if (pred && !p.residual) {
          lines.push('Issued ' + local.stamp(pred.generatedAt));
          if (pred.lower !== undefined && pred.upper !== undefined)
            lines.push('Bounds   ' + pred.lower + ' – ' + pred.upper);
        }
        return lines.join('\n');
      }
    },
    xAxis: {
      type: 'time',
      min: p.start,
      max: end,
      splitNumber: p.compact ? 4 : 10,
      axisTick: { show: false },
      axisLine: { show: false },
      axisLabel: {
        color,
        hideOverlap: true,
        margin: 14,
        fontSize: 11,
        formatter: (t: number) =>
          end - p.start > 48 * hour
            ? p.compact || end - p.start > 96 * hour
              ? local.date(t)
              : local.stamp(t)
            : local.time(t)
      }
    },
    yAxis: {
      type: 'value',
      scale: true,
      splitNumber: 5,
      axisLabel: { color, fontSize: 11 },
      splitLine: { lineStyle: { type: 'dashed', color: p.dark ? '#374458' : '#dfe6ec' } }
    },
    dataZoom: [
      {
        type: 'inside',
        filterMode: 'none',
        zoomOnMouseWheel: 'ctrl',
        moveOnMouseMove: true,
        preventDefaultMouseMove: false
      }
    ],
    series
  };
}
