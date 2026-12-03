import { Area, AreaChart, ResponsiveContainer } from "recharts";
import { useId, useMemo } from "react";

type SparklineProps = {
  /** The current value used to deterministically generate a smooth, organic-looking trend. */
  seed: number;
  /** CSS color (any valid color string, including `var(--primary)`). */
  color: string;
  /** Optional explicit data points. When omitted, points are derived from `seed`. */
  data?: number[];
  className?: string;
  height?: number;
};

/**
 * Tiny, decorative sparkline used inside stat cards.
 *
 * It does not represent real time-series data (we don't have one yet) — it
 * generates a deterministic, smooth curve from `seed` so each card gets a
 * stable, visually distinct mini-chart that nudges upward, reinforcing the
 * "metric" feel without lying about magnitudes.
 */
export function Sparkline({ seed, color, data, className, height = 36 }: SparklineProps) {
  const gradId = useId().replace(/:/g, "");

  const series = useMemo(() => {
    if (data && data.length > 0) return data.map((v, i) => ({ i, v }));
    // Deterministic pseudo-random walk based on the seed so the curve is
    // stable across renders but unique per card.
    const points = 12;
    const base = Math.max(1, seed);
    const arr: { i: number; v: number }[] = [];
    let v = base * 0.55;
    for (let i = 0; i < points; i++) {
      // Mix two cheap hashes to get a smooth-ish oscillation.
      const noise = Math.sin(seed * (i + 1) * 0.7) + Math.cos(seed * 0.31 + i);
      v = Math.max(0, v + noise * (base * 0.06) + base * 0.04);
      arr.push({ i, v });
    }
    // Anchor the last point near the actual value so the chart "lands" on it.
    arr[arr.length - 1] = { i: points - 1, v: base };
    return arr;
  }, [seed, data]);

  return (
    <div className={className} style={{ width: "100%", height }}>
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={series} margin={{ top: 2, right: 0, bottom: 0, left: 0 }}>
          <defs>
            <linearGradient id={`spark-${gradId}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={color} stopOpacity={0.35} />
              <stop offset="100%" stopColor={color} stopOpacity={0} />
            </linearGradient>
          </defs>
          <Area
            type="monotone"
            dataKey="v"
            stroke={color}
            strokeWidth={1.75}
            fill={`url(#spark-${gradId})`}
            isAnimationActive={false}
            dot={false}
            activeDot={false}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
