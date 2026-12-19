"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowLeft, CalendarDays, Phone } from "lucide-react";
import { shortDate } from "@/components/member/membership/format";
import type { AgentRow } from "@/lib/data/agent";
import type { Locale } from "@/lib/i18n/config";
import type { Dictionary } from "@/lib/i18n/dictionaries/sw";
import { AgentManage, type AgentAudit, type AgentTab } from "../membership/AgentManage";
import mv from "../membership/Membership.module.css";
import ag from "./Agents.module.css";
import { initials } from "./util";

type Dict = Dictionary["agent"]["admin"];

/** The agent's own page: header with the two status shortcuts (they open the Manage tab, where a reason and a confirmation are required), then the four tabs. */
export function AgentDetail({ agent, others, audit, lang, d, c, backHref }: { agent: AgentRow; others: AgentRow[]; audit: AgentAudit; lang: Locale; d: Dict; c: Dictionary["staff"]["panel"]["confirm"]; backHref: string }) {
  const u = d.ui;
  const [tab, setTab] = useState<AgentTab>("overview");
  const name = agent.name || agent.id.slice(0, 8);
  const goManage = () => { setTab("status"); window.scrollTo({ top: 0, behavior: "smooth" }); };
  return (
    <>
      <section className={ag.dHead} aria-label={name}>
        <span className={`${ag.initials} ${ag.lg}`} aria-hidden="true">{initials(name)}</span>
        <div className="who" style={{ flex: 1, minWidth: "12rem" }}>
          <h1>{name} <span className={mv.pill} data-tone={agent.status === "active" ? "ok" : agent.status === "suspended" ? "wait" : "bad"} style={{ verticalAlign: "middle" }}>{d.statuses[agent.status]}</span></h1>
          <div className={ag.dMeta}>
            <span><Phone size={16} aria-hidden="true" />{agent.phone ?? u.notProvided}</span>
            <span><CalendarDays size={16} aria-hidden="true" />{u.appointed}: {shortDate(lang, agent.since)}</span>
          </div>
        </div>
        <div className={ag.dActions}>
          {agent.status === "active" && <button type="button" className={`${mv.act} ${ag.warn}`} onClick={goManage}>{u.suspend}</button>}
          {agent.status !== "ended" && <button type="button" className={`${mv.act} ${ag.danger}`} onClick={goManage}>{u.endAppointment}</button>}
          <Link className={mv.act} href={backHref}><ArrowLeft size={16} aria-hidden="true" />{u.backAgents}</Link>
        </div>
      </section>
      <section className={mv.pagePanel}><AgentManage agent={agent} others={others} audit={audit} lang={lang} d={d} c={c} full tab={tab} onTab={setTab} /></section>
    </>
  );
}
