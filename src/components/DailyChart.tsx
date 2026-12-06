import type { InsightsOverview } from '../opsDomain';

/** 每日调用量柱状图（纯 SVG，不用额外组件）：柱子越高调用越多，鼠标放上去看当天的具体数字。 */
export default function DailyChart({ daily }: { daily: InsightsOverview['daily'] }) {
  const width = 720;
  const height = 180;
  const padding = { top: 12, right: 8, bottom: 26, left: 34 };
  const max = Math.max(1, ...daily.map((item) => item.runs));
  const innerWidth = width - padding.left - padding.right;
  const innerHeight = height - padding.top - padding.bottom;
  const slot = innerWidth / Math.max(daily.length, 1);
  const barWidth = Math.max(2, Math.min(24, slot * 0.62));
  const labelEvery = Math.ceil(daily.length / 8);

  return (
    <svg className="daily-chart" viewBox={`0 0 ${width} ${height}`} role="img" aria-label="每日调用量">
      {[0, 0.5, 1].map((ratio) => {
        const y = padding.top + innerHeight * (1 - ratio);
        return (
          <g key={ratio}>
            <line x1={padding.left} x2={width - padding.right} y1={y} y2={y} className="daily-grid" />
            <text x={padding.left - 6} y={y + 4} textAnchor="end" className="daily-axis">
              {Math.round(max * ratio)}
            </text>
          </g>
        );
      })}
      {daily.map((item, index) => {
        const barHeight = (item.runs / max) * innerHeight;
        const x = padding.left + slot * index + (slot - barWidth) / 2;
        return (
          <g key={item.date}>
            <rect x={x} y={padding.top + innerHeight - barHeight} width={barWidth} height={Math.max(barHeight, item.runs ? 2 : 0)} rx={3} className="daily-bar">
              <title>{`${item.date}：${item.runs} 次调用，${item.downs} 个点踩，${item.nohit} 次没找到资料`}</title>
            </rect>
            {index % labelEvery === 0 ? (
              <text x={x + barWidth / 2} y={height - 8} textAnchor="middle" className="daily-axis">
                {item.date.slice(5)}
              </text>
            ) : null}
          </g>
        );
      })}
    </svg>
  );
}
