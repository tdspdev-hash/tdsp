"use client";

import { useEffect, useState } from "react";
import { getMyIdDocumentStatus, getMyPrivateStatus, saveDateOfBirth, saveIdentification, uploadApplicantPhoto, uploadIdDocument, type PrivateStatus } from "@/lib/auth/applicantDetails";
import type { Dictionary } from "@/lib/i18n/dictionaries/sw";
import { DOB_MIN, isValidDob, todayIso } from "@/lib/membership/dob";
import { ID_SCOPES, NATIONAL_ID_KEYS, isValidIdNumber, type IdScope } from "@/lib/membership/identification";
import { IdDocumentUpload } from "../membership/join/IdDocumentUpload";
import { PhotoUpload, type PhotoStatus } from "../membership/join/PhotoUpload";
import { Alert } from "../forms/Alert";
import ui from "../ui.module.css";
import lg from "./LoginContent.module.css";
import styles from "./MemberArea.module.css";

type Props = { dict: Pick<Dictionary["join"], "details" | "errors"> };

/**
 * Account-page card for a signed-in applicant who still has to give the administrative details (typically the
 * photograph, which cannot be uploaded before the first confirmed sign-in). Shows only whether each item is on
 * file, never the values. Rendered only when the feature switch is on (see MemberArea).
 */
export function ApplicantDetails({ dict }: Props) {
  const d = dict.details;
  const [status, setStatus] = useState<PrivateStatus | null>(null);
  const [dob, setDob] = useState("");
  const [idType, setIdType] = useState("");
  const [scope, setScope] = useState<IdScope | "">("");
  const [idNumber, setIdNumber] = useState("");
  const [photo, setPhoto] = useState<File | null>(null);
  const [photoState, setPhotoState] = useState<PhotoStatus>("idle");
  const [hasIdDoc, setHasIdDoc] = useState<boolean | null>(null);
  const [idDoc, setIdDoc] = useState<File | null>(null);
  const [idDocState, setIdDocState] = useState<PhotoStatus>("idle");
  const [message, setMessage] = useState<{ kind: "success" | "error"; text: string } | null>(null);

  useEffect(() => {
    let live = true;
    getMyPrivateStatus().then((s) => { if (live) setStatus(s); });
    getMyIdDocumentStatus().then((s) => { if (live) setHasIdDoc(s); });
    return () => { live = false; };
  }, []);
  if (!status) return null;
  const complete = status.hasDateOfBirth && status.hasIdentification && status.hasPhoto && hasIdDoc !== false;

  const saveDob = async () => {
    if (!dob) return setMessage({ kind: "error", text: dict.errors.dobRequired });
    if (!isValidDob(dob)) return setMessage({ kind: "error", text: dict.errors.dobInvalid });
    const r = await saveDateOfBirth(dob);
    if (r === "ok") { setStatus({ ...status, hasDateOfBirth: true }); setDob(""); setMessage({ kind: "success", text: d.dobSaved }); }
    else setMessage({ kind: "error", text: r === "locked" ? d.locked : d.failed });
  };
  const saveId = async () => {
    if (!idType) return setMessage({ kind: "error", text: dict.errors.idTypeRequired });
    if (!idNumber.trim()) return setMessage({ kind: "error", text: dict.errors.idNumberRequired });
    if (!isValidIdNumber(idNumber)) return setMessage({ kind: "error", text: dict.errors.idNumberInvalid });
    const r = await saveIdentification(idType, idNumber.trim());
    if (r === "ok") { setStatus({ ...status, hasIdentification: true }); setIdNumber(""); setMessage({ kind: "success", text: d.dobSaved }); }
    else setMessage({ kind: "error", text: r === "locked" ? d.locked : d.failed });
  };
  const upload = async () => {
    if (!photo) return;
    setPhotoState("uploading");
    const r = await uploadApplicantPhoto(photo);
    if (r === "ok") { setPhotoState("uploaded"); setStatus({ ...status, hasPhoto: true }); setPhoto(null); setMessage({ kind: "success", text: d.uploaded }); }
    else { setPhotoState("failed"); if (r === "locked") setMessage({ kind: "error", text: d.locked }); }
  };

  const uploadDoc = async () => {
    if (!idDoc) return;
    setIdDocState("uploading");
    const r = await uploadIdDocument(idDoc);
    if (r === "ok") { setIdDocState("uploaded"); setHasIdDoc(true); setIdDoc(null); setMessage({ kind: "success", text: d.idDocUploaded }); }
    else { setIdDocState("failed"); if (r === "locked") setMessage({ kind: "error", text: d.locked }); }
  };

  return (
    <section className={styles.card} aria-labelledby="mb-details">
      <h2 id="mb-details">{d.cardTitle}</h2>
      <p>{d.cardText}</p>
      {complete && <p role="status">{d.onFile}</p>}
      {message && <Alert kind={message.kind}>{message.text}</Alert>}
      <div className={styles.stack}>

      {!status.hasDateOfBirth && (
        <div className={lg.field}>
          <label htmlFor="acct-dob">{d.dobLabel}</label>
          <span className={lg.control}><input id="acct-dob" type="date" min={DOB_MIN} max={todayIso()} value={dob} onChange={(e) => setDob(e.target.value)} /></span>
          <p className={ui.hint}>{d.dobHelp}</p>
          <button type="button" className={lg.submit} onClick={saveDob}>{d.dobSave}</button>
        </div>
      )}
      {!status.hasIdentification && (
        <div className={lg.field}>
          <span className={ui.label}>{d.idLabel}</span>
          <div role="radiogroup" aria-label={d.idLabel} className={ui.choices}>
            {ID_SCOPES.map((k) => (
              <label key={k} className={ui.choice}><input type="radio" name="acct-id-scope" value={k} checked={scope === k} onChange={() => { setScope(k); setIdType(k === "international" ? "passport" : ""); }} /><span>{d.idScopes[k]}</span></label>
            ))}
          </div>
          {scope && (
            <div role="radiogroup" aria-label={d.idLabel} className={ui.choices}>
              {(scope === "national" ? NATIONAL_ID_KEYS : (["passport"] as const)).map((k) => (
                <label key={k} className={ui.choice}><input type="radio" name="acct-id-type" value={k} checked={idType === k} onChange={() => setIdType(k)} /><span>{d.idTypes[k]}</span></label>
              ))}
            </div>
          )}
          <label htmlFor="acct-id-number">{idType && idType in d.idNumbers ? d.idNumbers[idType as keyof typeof d.idNumbers] : d.idNumberGeneric}</label>
          <span className={lg.control}><input id="acct-id-number" autoComplete="off" maxLength={30} value={idNumber} onChange={(e) => setIdNumber(e.target.value)} /></span>
          <p className={ui.hint}>{d.idHelp}</p>
          <button type="button" className={lg.submit} onClick={saveId}>{d.save}</button>
        </div>
      )}
      {!status.hasPhoto && (
        <div className={lg.field}>
          <span className={ui.label}>{d.photoLabel}</span>
          <p className={ui.hint}>{d.photoHelp}</p>
          <PhotoUpload id="acct-photo" file={photo} onChange={(f) => { setPhoto(f); setPhotoState("idle"); }} dict={dict} status={photoState} onRetry={upload} />
          {photo && photoState !== "uploading" && photoState !== "uploaded" && <button type="button" className={lg.submit} onClick={upload}>{d.upload}</button>}
        </div>
      )}
      {hasIdDoc === false && (
        <div className={lg.field}>
          <span className={ui.label}>{d.idDocLabel}</span>
          <p className={ui.hint}>{d.idDocHelp}</p>
          <IdDocumentUpload id="acct-id-document" file={idDoc} onChange={(f) => { setIdDoc(f); setIdDocState("idle"); }} dict={dict} status={idDocState} onRetry={uploadDoc} />
          {idDoc && idDocState !== "uploading" && idDocState !== "uploaded" && <button type="button" className={lg.submit} onClick={uploadDoc}>{d.idDocUpload}</button>}
        </div>
      )}
      </div>
    </section>
  );
}
