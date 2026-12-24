import { useEffect, useRef, useState } from 'react';
import { init, use as register, type ECharts } from 'echarts/core';
import { CustomChart, LineChart } from 'echarts/charts';
import {
  GridComponent,
  TooltipComponent,
  DataZoomComponent,
  MarkLineComponent
} from 'echarts/components';
import { CanvasRenderer } from 'echarts/renderers';
import { useStation } from '@/app/selection';
import { useTheme } from '../hooks/useTheme';
import { options, type Plot } from './plot';

register([
  LineChart,
  CustomChart,
  GridComponent,
  TooltipComponent,
  DataZoomComponent,
  MarkLineComponent,
  CanvasRenderer
]);
export function EChartsAdapter(props: Pick<Plot, 'observed' | 'history' | 'future' | 'residual'>) {
  const { city, metric, range, now, meta, fixed } = useStation();
  const { theme } = useTheme();
  const root = useRef<HTMLDivElement>(null);
  const chart = useRef<ECharts>();
  const [compact, setCompact] = useState(false);
  const [zoomed, setZoomed] = useState(false);
  useEffect(() => {
    const el = root.current!;
    const instance = (chart.current = init(el));
    instance.on('datazoom', () => setZoomed(true));
    const resize = new ResizeObserver(() => {
      setCompact(el.clientWidth < 560);
      instance.resize();
    });
    resize.observe(el);
    return () => {
      resize.disconnect();
      instance.dispose();
    };
  }, []);
  useEffect(() => {
    chart.current?.setOption(
      options({
        ...props,
        zone: city.timezone,
        unit: metric.unit,
        now,
        start: Date.parse(range.from),
        cadence: meta.data?.dataCadenceSeconds,
        fixed: fixed !== undefined,
        compact,
        dark: theme === 'dark'
      }),
      { replaceMerge: ['series'] }
    );
  }, [props, city, metric, range.from, now, meta.data, fixed, compact, theme]);
  return (
    <div className="plot">
      <div
        role="img"
        aria-label={
          metric.label +
          ' in ' +
          metric.unit +
          ' · ' +
          (props.residual ? 'Residuals' : 'Observed and predicted values') +
          ' · ' +
          city.timezone
        }
        ref={root}
        className="chart"
      />
      {zoomed && (
        <button
          onClick={() => {
            chart.current?.dispatchAction({ type: 'dataZoom', start: 0, end: 100 });
            setZoomed(false);
          }}
        >
          Reset zoom
        </button>
      )}
    </div>
  );
}
