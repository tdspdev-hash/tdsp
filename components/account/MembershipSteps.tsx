import { Check, Clock } from "lucide-react";
import type { Dictionary } from "@/lib/i18n/dictionaries/sw";
import styles from "./MemberArea.module.css";

type Dict = Dictionary["accountPage"]["member"]["steps"];
export type StepKey = keyof Dict["items"];
const ORDER: StepKey[] = ["account", "email", "application", "joining", "review", "member", "package"];

/**
 * The route from a new account to an active package, with the current step marked. It only reports state that the
 * server already knows; it never marks a payment as received.
 */
export function MembershipSteps({ current, dict, fee }: { current: StepKey; dict: Dict; /** This person's joining fee, already formatted. */ fee: string }) {
  const at = ORDER.indexOf(current);
  return (
    <section className={styles.card} aria-labelledby="mb-steps">
      <h2 id="mb-steps">{dict.title}</h2>
      <ol className={styles.steps}>
        {ORDER.filter((key) => key !== "package" || current === "package").map((key) => {
          const i = ORDER.indexOf(key);
          const state = i < at ? "done" : i === at ? "now" : "later";
          const waiting = state === "now" && key === "review";
          return (
            <li key={key} className={styles.step} data-state={state} aria-current={state === "now" ? "step" : undefined}>
              <span className={styles.stepMark} aria-hidden="true">{state === "done" ? <Check size={18} /> : state === "now" && waiting ? <Clock size={18} /> : i + 1}</span>
              <div>
                <strong>{dict.items[key].t}</strong>
                <span className={styles.stepTag}>{state === "done" ? dict.done : state === "now" ? (waiting ? dict.waiting : dict.now) : dict.later}</span>
                {state !== "done" && <p>{dict.items[key].d.replaceAll("{fee}", fee)}</p>}
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
