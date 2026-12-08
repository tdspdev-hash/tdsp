import styles from "./Avatar.module.css";

export const initials = (name: string) => name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join("") || "?";

/** Round member avatar: the profile photo when there is one, otherwise the initials. Decorative (the name is next to it). */
export function Avatar({ name, src, className }: { name: string; src?: string | null; className?: string }) {
  return (
    <span className={className} aria-hidden="true">
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element -- short-lived signed URL from a private bucket; next/image cannot optimise it
        <img src={src} alt="" className={styles.photo} width={96} height={96} />
      ) : (
        initials(name)
      )}
    </span>
  );
}
