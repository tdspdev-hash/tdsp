"use client";

import { useRouter } from "next/navigation";
import styles from "@/components/member/Member.module.css";

/** Retry after a load error: asks the server to render the page again. */
export function RetryButton({ label }: { label: string }) {
  const router = useRouter();
  return <button type="button" className={styles.button} onClick={() => router.refresh()}>{label}</button>;
}
