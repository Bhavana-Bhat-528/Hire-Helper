import { useRef, useState } from 'react';
import { shortDay, fmtNumber } from '../../utils/adminUtils.js';

// Small charts drawn with plain SVG, so no chart library is needed
export function Sparkline({ values = [], color = 'var(--teal)', height = 28 }) {
  const w = 120;
  if (!values.length) return null;
  const max = Math.max(...values, 1);
  const step = values.length > 1 ? w / (values.length - 1) : w;
  const points = values
    .map((v, i) => `${(i * step).toFixed(1)},${(height - 3 - (v / max) * (height - 8)).toFixed(1)}`)
    .join(' ');
  return (
    <svg className="ad-spark" viewBox={`0 0 ${w} ${height}`} preserveAspectRatio="none" aria-hidden="true">
      <polyline
        points={points}
        fill="none"
        stroke={color}
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}

function niceMax(value) {
  const power = 10 ** Math.floor(Math.log10(value));
  const m = value / power;
  const nice = m <= 1 ? 1 : m <= 2 ? 2 : m <= 5 ? 5 : 10;
  return nice * power;
}

// series: [{ name, color, values: number[] }]  labels: ['2026-11-01', ...]
export function LineChart({ labels = [], series = [], height = 230 }) {
  const [hover, setHover] = useState(null);
  const ref = useRef(null);
  const W = 600;
  const L = 34;
  const R = 10;
  const T = 10;
  const B = 24;
  const n = labels.length;
  const max = niceMax(Math.max(1, ...series.flatMap((s) => s.values)));
  const x = (i) => L + (n > 1 ? (i / (n - 1)) * (W - L - R) : 0);
  const y = (v) => T + (1 - v / max) * (height - T - B);
  const ticks = [0, 1, 2, 3, 4].map((i) => (max * i) / 4);
  const xLabels = [...new Set([0, Math.floor((n - 1) / 2), n - 1])].filter((i) => i >= 0);
  const onMove = (e) =>
     {

        if (!ref.current || n < 2) return;
        const rect = ref.current.getBoundingClientRect();
        const px = ((e.clientX - rect.left) / rect.width) * W;
        const idx = Math.round(((px - L) / (W - L - R)) * (n - 1));
        setHover(Math.min(Math.max(idx, 0), n - 1));
  };
  
  if (!n) return <div className="ad-empty-chart">No data for this range yet.</div>;
    return (
    <div className="ad-linechart" ref={ref}>
      <svg
        viewBox={`0 0 ${W} ${height}`}
        role="img"
        aria-label={`Line chart: ${series.map((s) => s.name).join(' and ')}`}
        onMouseMove={onMove}
        onMouseLeave={() => setHover(null)}
      >
        {ticks.map((t) => (
          <g key={t}>
            <line x1={L} x2={W - R} y1={y(t)} y2={y(t)} className="ad-grid-line" />
            <text x={L - 6} y={y(t) + 3} textAnchor="end" className="ad-axis-text">
              {fmtNumber(Math.round(t))}
            </text>
          </g>
        ))}
        {xLabels.map((i) => (
          <text
            key={i}
            x={x(i)}
            y={height - 6}
            textAnchor={i === 0 ? 'start' : i === n - 1 ? 'end' : 'middle'}
            className="ad-axis-text"
          >
            {shortDay(labels[i])}
          </text>
        ))}
        {series.map((s) => (
          <polyline
            key={s.name}
            points={s.values.map((v, i) => `${x(i)},${y(v)}`).join(' ')}
            fill="none"
            stroke={s.color}
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        ))}
        {hover !== null && (
          <g>
            <line x1={x(hover)} x2={x(hover)} y1={T} y2={height - B} className="ad-hover-line" />
            {series.map((s) => (
              <circle key={s.name} cx={x(hover)} cy={y(s.values[hover])} r="4" fill={s.color} stroke="#fff" strokeWidth="2" />
            ))}
          </g>
        )}
      </svg>
      {hover !== null && (
        <div className="ad-tooltip" style={{ left: `${(x(hover) / W) * 100}%` }}>
          <strong>{shortDay(labels[hover])}</strong>
          {series.map((s) => (
            <span key={s.name}>
              <i style={{ background: s.color }} />
              {s.name}: {fmtNumber(s.values[hover])}
            </span>
          ))}
        </div>
      )}
      <div className="ad-legend">
        {series.map((s) => (
          <span key={s.name}>
            <i style={{ background: s.color }} />
            {s.name}
          </span>
        ))}
      </div>
    </div>
  );
}

// segments: [{ label, value, color }]
export function Donut({ segments = [], total = 0, size = 150, centerLabel = 'tasks' }) {
  const radius = 52;
  const circumference = 2 * Math.PI * radius;
  let offset = 0;
  return (
    <svg
      className="ad-donut"
      width={size}
      height={size}
      viewBox="0 0 140 140"
      role="img"
      aria-label={`Donut chart, ${total} in total`}
    >
      <g transform="rotate(-90 70 70)">
        <circle cx="70" cy="70" r={radius} fill="none" stroke="#EFE9DC" strokeWidth="20" />
        {total > 0 && segments.map((seg) => {
          const length = (seg.value / total) * circumference;
          const circle = (
            <circle
              key={seg.label}
              cx="70"
              cy="70"
              r={radius}
              fill="none"
              stroke={seg.color}
              strokeWidth="20"
              strokeDasharray={`${length} ${circumference - length}`}
              strokeDashoffset={-offset}
            />
          );
          offset += length;
          return circle;
        })}
      </g>
      <text x="70" y="70" textAnchor="middle" className="ad-donut-total">{fmtNumber(total)}</text>
      <text x="70" y="86" textAnchor="middle" className="ad-axis-text">{centerLabel}</text>
    </svg>
  );
}

