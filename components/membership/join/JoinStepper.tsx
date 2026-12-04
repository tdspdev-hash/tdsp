import { Check } from "lucide-react";
import styles from "./Join.module.css";

type Props = { label: string; steps: string[]; current: number; stepWord: string; ofWord: string };

/** Numbered progress for the registration steps: labelled dots on wide screens, a bar plus the active label on phones. */
export function JoinStepper({ label, steps, current, stepWord, ofWord }: Props) {
  const total = steps.length;
  return (
    <>
      <div className={styles.progressMeta}>
        <span>{stepWord} <strong>{current}</strong> {ofWord} {total}</span>
        <strong>{steps[current - 1]}</strong>
      </div>
      <div className={styles.bar} aria-hidden="true"><i style={{ width: `${(current / total) * 100}%` }} /></div>
      <ol className={styles.steps} aria-label={label}>
        {steps.map((s, i) => {
          const state = current === i + 1 ? styles.stepOn : current > i + 1 ? styles.stepDone : "";
          return (
            <li key={s} aria-current={current === i + 1 ? "step" : undefined} className={`${styles.stepItem} ${state}`}>
              <span className={styles.stepNum}>{current > i + 1 ? <Check size={16} strokeWidth={3} aria-hidden="true" /> : i + 1}</span>
              <span className={styles.stepLabel}>{s}</span>
            </li>
          );
        })}
      </ol>
    </>
  );
}
