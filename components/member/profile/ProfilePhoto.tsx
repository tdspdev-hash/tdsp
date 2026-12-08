"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Camera, Trash2 } from "lucide-react";
import { Avatar } from "../Avatar";
import pm from "../Profile.module.css";
import { removeAvatar, saveAvatar } from "@/lib/member/avatar";
import type { Dictionary } from "@/lib/i18n/dictionaries/sw";

type Props = { userId: string; name: string; url: string | null; path: string | null; p: Dictionary["portal"]["profilePage"] };

/** The profile photo with change and remove controls. Real upload to the member's own folder; the page is refreshed after a change. */
export function ProfilePhoto({ userId, name, url, path, p }: Props) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ kind: "ok" | "error"; text: string } | null>(null);

  const fail = { bad_type: p.avatarBadType, too_big: p.avatarTooBig, error: p.avatarError } as const;

  async function onPick(file: File | undefined) {
    if (!file) return;
    setBusy(true);
    setMsg(null);
    const r = await saveAvatar(userId, file, path);
    if (input.current) input.current.value = "";
    setBusy(false);
    if (r.status === "ok") { setMsg({ kind: "ok", text: p.avatarSaved }); router.refresh(); }
    else setMsg({ kind: "error", text: fail[r.status] });
  }

  async function onRemove() {
    if (!path) return;
    setBusy(true);
    setMsg(null);
    const r = await removeAvatar(userId, path);
    setBusy(false);
    if (r.status === "ok") { setMsg({ kind: "ok", text: p.avatarRemoved }); router.refresh(); }
    else setMsg({ kind: "error", text: p.avatarError });
  }

  return (
    <div className={pm.photoCol}>
      <div className={pm.photoWrap}>
        <Avatar name={name} src={url} className={pm.avatar} />
        <button type="button" className={pm.photoBtn} disabled={busy} aria-label={url ? p.avatarChange : p.avatarAdd} title={url ? p.avatarChange : p.avatarAdd} onClick={() => input.current?.click()}>
          <Camera size={16} aria-hidden="true" />
        </button>
        <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" hidden data-testid="avatar-input" aria-label={url ? p.avatarChange : p.avatarAdd} onChange={(e) => onPick(e.target.files?.[0])} />
      </div>
      {url && (
        <button type="button" className={pm.photoRemove} disabled={busy} onClick={onRemove}><Trash2 size={14} aria-hidden="true" />{p.avatarRemove}</button>
      )}
      <p className={pm.photoMsg} role="status" data-kind={msg?.kind}>{busy ? p.avatarUploading : msg?.text ?? ""}</p>
    </div>
  );
}
