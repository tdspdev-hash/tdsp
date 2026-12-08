import { Filter } from "lucide-react";
import { DATE_RANGES, JOB_LEVELS, JOB_TYPES, type DateRange, type JobLevel, type JobType, type Vacancy } from "@/lib/jobs/config";
import type { JobsDict } from "./JobCard";
import styles from "./Ajira.module.css";

type Props = {
  dict: JobsDict; all: Vacancy[]; regions: string[];
  types: JobType[]; levels: JobLevel[]; region: string; range: DateRange;
  onTypes: (v: JobType[]) => void; onLevels: (v: JobLevel[]) => void; onRegion: (v: string) => void; onRange: (v: DateRange) => void; onClear: () => void;
  /** Days between a posting and "today", for the date-range counts. */
  ageOf: (v: Vacancy) => number;
};

const toggle = <T,>(list: T[], v: T) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);

/** Sidebar (desktop) / expandable panel (phones): the same controls, one component. */
export function AjiraFilters({ dict, all, regions, types, levels, region, range, onTypes, onLevels, onRegion, onRange, onClear, ageOf }: Props) {
  const f = dict.filter;
  return (
    <div className={styles.filters}>
      <div className={styles.filterHead}>
        <h2><Filter size={20} aria-hidden="true" />{f.title}</h2>
        <button type="button" onClick={onClear}>{f.clear}</button>
      </div>
      <fieldset>
        <legend>{f.type}</legend>
        {JOB_TYPES.map((t) => (
          <label key={t}><input type="checkbox" checked={types.includes(t)} onChange={() => onTypes(toggle(types, t))} />{dict.types[t]} ({all.filter((v) => v.type === t).length})</label>
        ))}
      </fieldset>
      <label className={styles.regionPick}>
        <span>{f.region}</span>
        <select value={region} onChange={(e) => onRegion(e.target.value)}>
          <option value="all">{f.allRegions}</option>
          {regions.map((r) => <option key={r} value={r}>{r}</option>)}
        </select>
      </label>
      <fieldset>
        <legend>{f.level}</legend>
        {JOB_LEVELS.map((l) => (
          <label key={l}><input type="checkbox" checked={levels.includes(l)} onChange={() => onLevels(toggle(levels, l))} />{dict.levels[l]} ({all.filter((v) => v.level === l).length})</label>
        ))}
      </fieldset>
      <fieldset>
        <legend>{f.date}</legend>
        {DATE_RANGES.map((r) => (
          <label key={r}><input type="radio" name="aj-range" checked={range === r} onChange={() => onRange(r)} />{dict.ranges[r]} ({r === "any" ? all.length : all.filter((v) => ageOf(v) <= Number(r)).length})</label>
        ))}
      </fieldset>
    </div>
  );
}
