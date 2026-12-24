// @vitest-environment node
import { it, expect } from 'vitest';
import { init, use as register } from 'echarts/core';
import { SVGRenderer } from 'echarts/renderers';
import { CustomChart } from 'echarts/charts';
import { GridComponent } from 'echarts/components';
import { band } from './plot';
import { iso, hour } from '../utils/date';
register([SVGRenderer, CustomChart, GridComponent]);
it('renders absolute interval vertices in ECharts SVG, including a missing midpoint', () => {
  const chart = init(null, undefined, { renderer: 'svg', ssr: true, width: 300, height: 300 });
  try {
    const rows = [
      { timestamp: iso(0), value: 10, lower: 8, upper: 12 },
      { timestamp: iso(hour), value: 0, lower: -3, upper: 2 },
      { timestamp: iso(2 * hour), value: 0 },
      { timestamp: iso(3 * hour), value: 10, lower: 8, upper: 12 }
    ];
    chart.setOption({
      animation: false,
      grid: { top: 0, bottom: 0, left: 0, right: 0 },
      xAxis: { type: 'time', show: false, min: 0, max: 3 * hour },
      yAxis: { type: 'value', show: false, min: -5, max: 25 },
      series: [band(rows, '#123456', hour)]
    });
    const paths = chart
      .renderToSVGString()
      .split('\n')
      .filter((line) => line.includes('#123456'));
    // y = 250 - 10 * value. The interval starts at pixels 170 and 130, never 50.
    expect(paths).toHaveLength(2);
    expect(paths[0]).toContain('0 170 0 130 100 230 100 280');
    expect(paths[1]).toContain('300 170 300 130');
  } finally {
    chart.dispose();
  }
});
