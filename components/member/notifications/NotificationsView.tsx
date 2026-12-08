"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowRight, Bell, CalendarDays, Check, ChevronDown, ChevronLeft, ChevronRight, ClipboardList, FileText, GraduationCap, Mail, Megaphone, Search, Settings, Users, type LucideIcon } from "lucide-react";
import { shortDate } from "@/components/member/membership/format";
import { pageWindow } from "@/components/member/requests/RequestsView";
import rq from "@/components/member/requests/Requests.module.css";
import styles from "./Notifications.module.css";
import { NOTIFICATION_CATEGORIES, type MemberNotification, type NotificationCategory } from "@/lib/data/notifications-types";
import { createClient } from "@/lib/supabase/client";
import { pageCount } from "@/lib/service-requests/config";
import type { Locale } from "@/lib/i18n/config";
import type { Dictionary } from "@/lib/i18n/dictionaries/sw";

type Dict = Dictionary["portal"]["notifs"];
type View = "all" | "unread" | "read" | "announcements";
const VIEWS: View[] = ["all", "unread", "read", "announcements"];
const PAGE = 5;
const ICONS: Record<NotificationCategory, LucideIcon> = { membership: FileText, application: ClipboardList, training: GraduationCap, market: Users, service: Settings, general: Megaphone };

const timeOf = (lang: Locale, iso: string) =>
  new Intl.DateTimeFormat(lang === "sw" ? "sw-TZ" : "en-GB", { hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "Africa/Dar_es_Salaam" }).format(new Date(iso));

type Props = { lang: Locale; dict: Dict; rows: MemberNotification[]; serverTotal: number; serverUnread: number; demo: boolean; title: string };

export function NotificationsView({ lang, dict, rows: initial, serverTotal, serverUnread, demo, title }: Props) {
  const router = useRouter();
  const detailRef = useRef<HTMLElement>(null);
  const [rows, setRows] = useState(initial);
  const [view, setView] = useState<View>("all");
  const [type, setType] = useState<NotificationCategory | "all">("all");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<string | null>(null);
  const [message, setMessage] = useState<{ kind: "ok" | "error"; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  // Rows beyond the 50 the database returns at once still count: only the loaded ones can be listed.
  const loadedUnread0 = useMemo(() => initial.filter((n) => n.readAt === null).length, [initial]);
  const hiddenUnread = Math.max(0, serverUnread - loadedUnread0);
  const unreadNow = rows.filter((n) => n.readAt === null).length;
  const [hidden, setHidden] = useState(hiddenUnread);
  const total = Math.max(serverTotal, rows.length);
  const unread = unreadNow + hidden;
  const announcements = rows.filter((n) => n.category === "general").length;

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return rows.filter(
      (n) =>
        (view === "all" || (view === "unread" ? n.readAt === null : view === "read" ? n.readAt !== null : n.category === "general")) &&
        (type === "all" || n.category === type) &&
        (!q || `${n.title} ${n.body ?? ""}`.toLowerCase().includes(q)),
    );
  }, [rows, view, type, query]);
  const pages = pageCount(filtered.length, PAGE);
  const current = Math.min(page, pages);
  const shown = filtered.slice((current - 1) * PAGE, current * PAGE);
  const active = filtered.find((n) => n.id === selected) ?? shown[0] ?? null;
  const from = filtered.length ? (current - 1) * PAGE + 1 : 0;
  const to = Math.min(current * PAGE, filtered.length);
  const reset = <T,>(set: (v: T) => void) => (v: T) => { set(v); setPage(1); };
  const clear = () => { setView("all"); setType("all"); setQuery(""); setPage(1); };
  const count = (v: View) => (v === "all" ? total : v === "unread" ? unread : v === "read" ? total - unread : announcements);

  useEffect(() => { if (message) { const t = setTimeout(() => setMessage(null), 6000); return () => clearTimeout(t); } }, [message]);

  const open = (n: MemberNotification) => {
    setSelected(n.id);
    if (window.matchMedia("(max-width: 899px)").matches) detailRef.current?.scrollIntoView({ block: "start", behavior: "smooth" });
  };

  // Marks only the signed-in member's own rows: the database functions use the session, never an id from the page.
  async function mark(id?: string) {
    setBusy(true);
    setMessage(null);
    const now = new Date().toISOString();
    if (!demo) {
      const supabase = createClient();
      const { error } = id ? await supabase.rpc("mark_my_notification_read", { p_id: id }) : await supabase.rpc("mark_all_my_notifications_read");
      if (error) { setMessage({ kind: "error", text: dict.saveError }); setBusy(false); return; }
    }
    setRows((r) => r.map((n) => (n.readAt === null && (!id || n.id === id) ? { ...n, readAt: now } : n)));
    if (!id) setHidden(0);
    setMessage({ kind: "ok", text: id ? dict.markedOne : dict.markedAll });
    if (!demo) router.refresh();
    setBusy(false);
  }

  const cards = [
    { key: "total", Icon: Bell, v: total, label: dict.stats.total },
    { key: "unread", Icon: Mail, v: unread, label: dict.stats.unread },
    { key: "read", Icon: Check, v: total - unread, label: dict.stats.read },
    { key: "announcements", Icon: Megaphone, v: announcements, label: dict.stats.announcements },
  ] as const;

  return (
    <div className={styles.root}>
      <div className={`${rq.titleBlock} ${styles.head}`}><h1>{title}</h1><p>{dict.intro}</p></div>

      <section className={`${rq.stats} ${styles.stats}`} aria-label={dict.stats.label}>
        {cards.map(({ key, Icon, v, label }) => (
          <div key={key} className={`${rq.stat} ${rq.stat_total} ${key === "unread" ? styles.statUnread : ""}`} data-testid={`stat-${key}`}>
            <span className={rq.statIcon}><Icon size={28} aria-hidden="true" /></span>
            <div><span>{label}</span><strong>{v}</strong></div>
          </div>
        ))}
      </section>

      <div className={styles.chipRow}>
        <ul className={`${rq.tabs} ${styles.tabs}`} aria-label={dict.viewsLabel}>
          {VIEWS.map((v) => <li key={v}><button type="button" aria-pressed={view === v} onClick={() => reset(setView)(v)}>{dict.views[v]} ({count(v)})</button></li>)}
        </ul>
        {unread > 0 && <button type="button" className={`${rq.btnOutline} ${styles.readAll}`} disabled={busy} onClick={() => mark()}><Check size={18} aria-hidden="true" />{dict.markAll}</button>}
      </div>

      {message && <p role={message.kind === "error" ? "alert" : "status"} className={message.kind === "error" ? styles.msgError : styles.msgOk}>{message.text}</p>}

      <div className={styles.split}>
        <section className={styles.listCard} aria-label={dict.listLabel}>
          <div className={styles.toolbar}>
            <label className={`${rq.search} ${styles.search}`}>
              <span className={rq.srOnly}>{dict.searchLabel}</span>
              <Search size={20} aria-hidden="true" />
              <input type="search" value={query} placeholder={dict.search} onChange={(e) => reset(setQuery)(e.target.value)} />
            </label>
            <div className={rq.select}>
              <label htmlFor="nt-type">{dict.typeLabel}</label>
              <span className={rq.selectBox}>
                <select id="nt-type" value={type} onChange={(e) => reset(setType)(e.target.value as NotificationCategory | "all")}>
                  <option value="all">{dict.allOption}</option>
                  {NOTIFICATION_CATEGORIES.map((c) => <option key={c} value={c}>{dict.categories[c]}</option>)}
                </select><ChevronDown size={20} aria-hidden="true" />
              </span>
            </div>
          </div>

          {rows.length === 0 ? (
            <div className={rq.empty} role="status"><Bell size={36} aria-hidden="true" /><strong>{dict.emptyTitle}</strong><p>{dict.emptyText}</p></div>
          ) : filtered.length === 0 ? (
            <div className={rq.empty} role="status"><Search size={36} aria-hidden="true" /><strong>{dict.noMatch.title}</strong><p>{dict.noMatch.text}</p><button type="button" className={rq.btnOutline} onClick={clear}>{dict.noMatch.clear}</button></div>
          ) : (
            <>
              <ul className={styles.items} data-testid="notifications">
                {shown.map((n) => {
                  const Icon = ICONS[n.category];
                  const isUnread = n.readAt === null;
                  return (
                    <li key={n.id}>
                      <button type="button" className={styles.item} aria-current={active?.id === n.id ? "true" : undefined} data-unread={isUnread ? "" : undefined} onClick={() => open(n)}>
                        <span className={styles.icon}><Icon size={26} aria-hidden="true" /></span>
                        <span className={styles.text}><strong>{n.title}</strong><span className={styles.preview}>{n.body?.replace(/\s+/g, " ")}</span></span>
                        <span className={styles.when}><span>{shortDate(lang, n.createdAt)}</span><span>{timeOf(lang, n.createdAt)}</span></span>
                        <span className={`${styles.dot} ${isUnread ? styles.dotUnread : ""}`} role="img" aria-label={isUnread ? dict.newTag : dict.isRead} />
                      </button>
                    </li>
                  );
                })}
              </ul>
              <div className={`${rq.pager} ${styles.pager}`}>
                <p data-testid="summary">{dict.summary.replace("{from}", String(from)).replace("{to}", String(to)).replace("{total}", String(filtered.length))}</p>
                {pages > 1 && (
                  <nav aria-label={dict.pager.label}>
                    <button type="button" aria-label={dict.pager.prev} disabled={current === 1} onClick={() => setPage(current - 1)}><ChevronLeft size={18} aria-hidden="true" /></button>
                    {pageWindow(current, pages).map((n, i) => n === null ? <span key={`g${i}`} aria-hidden="true">…</span> : (
                      <button key={n} type="button" aria-label={dict.pager.page.replace("{n}", String(n))} aria-current={n === current ? "page" : undefined} onClick={() => setPage(n)}>{n}</button>
                    ))}
                    <button type="button" aria-label={dict.pager.next} disabled={current === pages} onClick={() => setPage(current + 1)}><ChevronRight size={18} aria-hidden="true" /></button>
                  </nav>
                )}
              </div>
            </>
          )}
        </section>

        {active && (
          <article ref={detailRef} className={styles.detail} aria-label={dict.detailLabel} data-testid="detail">
            <header>
              <span className={styles.icon}>{(() => { const Icon = ICONS[active.category]; return <Icon size={28} aria-hidden="true" />; })()}</span>
              <span className={styles.tag}>{dict.categories[active.category]}</span>
              {active.readAt === null && <span className={`${styles.tag} ${styles.tagNew}`}>{dict.newTag}</span>}
              {active.readAt === null ? (
                <button type="button" className={`${rq.btnOutline} ${styles.markBtn}`} disabled={busy} onClick={() => mark(active.id)}><Check size={16} aria-hidden="true" />{dict.markRead}</button>
              ) : (
                <span className={styles.readTag}><Check size={16} aria-hidden="true" />{dict.isRead}</span>
              )}
            </header>
            <h2>{active.title}</h2>
            <p className={styles.date}><CalendarDays size={18} aria-hidden="true" /><time dateTime={active.createdAt}>{shortDate(lang, active.createdAt)}, {timeOf(lang, active.createdAt)}</time></p>
            {active.body && <div className={styles.body}>{active.body}</div>}
            {active.link && <div className={styles.actions}><Link href={`/${lang}${active.link}`} className={rq.btnGold}>{dict.open}<ArrowRight size={18} aria-hidden="true" /></Link></div>}
          </article>
        )}
      </div>
    </div>
  );
}
