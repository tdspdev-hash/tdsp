import styles from "./Preview.module.css";

export const STATUS_COLOR = { active: "#159447", planning: "#f4c000", completed: "#3b8ae6", onhold: "#b9c2bd" } as const;
export const STATUS_TONE = { active: "green", planning: "gold", completed: "blue", onhold: "gray" } as const;

/** SVG donut: each slice is one circle stroke. The total sits in the middle. */
export function Donut({ slices, total, label }: { slices: { key: string; value: number; color: string }[]; total: number; label: string }) {
  const R = 40, C = 2 * Math.PI * R;
  let offset = 0;
  return (
    <div className={styles.donut} role="img" aria-label={`${total} ${label}`}>
      <svg viewBox="0 0 100 100" aria-hidden="true">
        <circle cx="50" cy="50" r={R} fill="none" stroke="#edf1ee" strokeWidth="16" />
        {total > 0 && slices.filter((s) => s.value > 0).map((s) => {
          const len = (s.value / total) * C;
          const el = <circle key={s.key} cx="50" cy="50" r={R} fill="none" stroke={s.color} strokeWidth="16" strokeDasharray={`${len} ${C - len}`} strokeDashoffset={-offset} />;
          offset += len;
          return el;
        })}
      </svg>
      <div className={styles.mid}><strong>{total}</strong><span>{label}</span></div>
    </div>
  );
}

export function ProgressBar({ value, label }: { value: number; label?: string }) {
  const v = Math.max(0, Math.min(100, Math.round(value)));
  return <span className={styles.pbar} role="progressbar" aria-valuenow={v} aria-valuemin={0} aria-valuemax={100} aria-label={label}><span className={styles.track}><span className={styles.fill} style={{ width: `${v}%` }} /></span><b>{v}%</b></span>;
}

export function Badge({ tone = "green", children }: { tone?: "green" | "gold" | "blue" | "gray" | "red"; children: React.ReactNode }) {
  return <span className={styles.badge} data-tone={tone}>{children}</span>;
}

export function DonutLegend({ items }: { items: { key: string; label: string; value: number; color: string; pct: number }[] }) {
  return <ul className={styles.legend}>{items.map((i) => <li key={i.key}><i style={{ background: i.color }} /><span>{i.label}</span><b>{i.value} ({i.pct}%)</b></li>)}</ul>;
}
