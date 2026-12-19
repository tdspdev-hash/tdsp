import styles from "./CountryFlag.module.css";

type Props = {
  /** ISO 3166-1 alpha-2 code (any case). Null, unknown or invalid codes render the fallback, never another flag. */
  countryCode?: string | null;
  countryName?: string | null;
  /** Text shown when the country is not known (translated by the caller). */
  fallback?: string;
  /** Show the country name next to the flag. */
  showName?: boolean;
  /** Flag height in px (4:3 aspect ratio). */
  size?: number;
  square?: boolean;
};

const CODE = /^[A-Za-z]{2}$/;

/** SVG country flag from the flag-icons package (CSS imported once in app/[lang]/layout.tsx), with an optional name. */
export function CountryFlag({ countryCode, countryName, fallback = "Not recorded", showName = true, size = 14, square = false }: Props) {
  const code = countryCode && CODE.test(countryCode.trim()) ? countryCode.trim().toLowerCase() : null;
  // "xx" is not a country in flag-icons; treat it as unknown.
  if (!code || code === "xx") return <span className={styles.none}>{fallback}</span>;
  const name = countryName?.trim() || code.toUpperCase();
  return (
    <span className={styles.wrap}>
      <span
        className={`fi fi-${code}${square ? " fis" : ""} ${styles.flag}`}
        style={{ ["--flag-h" as string]: `${size}px` }}
        role="img"
        aria-label={name}
      />
      {showName && <span>{name}</span>}
    </span>
  );
}
