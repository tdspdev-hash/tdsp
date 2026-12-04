"use client";

import { useFormContext, useWatch } from "react-hook-form";
import type { Locale } from "@/lib/i18n/config";
import type { Dictionary } from "@/lib/i18n/dictionaries/sw";
import { MEMBERSHIP_CATEGORY_KEYS } from "@/lib/membership/categories";
import type { RegisterValues } from "@/lib/validation/auth";
import lg from "../../account/LoginContent.module.css";
import styles from "./Join.module.css";
import { CategoryCard } from "./CategoryCard";
import { InfoNotice } from "./InfoNotice";

/** Step 4: three comparison cards. The choice is a REQUEST for a subscription category, not an admission. */
export function CategoryStep({ lang, dict }: { lang: Locale; dict: Pick<Dictionary, "join"> }) {
  const { register, control, formState: { errors } } = useFormContext<RegisterValues>();
  const selected = useWatch({ control, name: "membershipCategory" });
  const c = dict.join.category;
  return (
    <div className={styles.stack}>
      <div className={styles.catsBox}>
      <fieldset className={styles.cats} aria-required="true">
        <legend className={styles.srOnly}>{c.groupLabel}</legend>
        {MEMBERSHIP_CATEGORY_KEYS.map((key) => (
          <CategoryCard key={key} lang={lang} category={key} selected={selected === key} dict={c} input={<input type="radio" value={key} {...register("membershipCategory")} />} />
        ))}
      </fieldset>
      </div>
      {errors.membershipCategory && <p role="alert" className={lg.error}>{errors.membershipCategory.message}</p>}
      <InfoNotice title={c.noticeTitle}>{c.notice}</InfoNotice>
    </div>
  );
}
