import { FormEvent, useEffect, useState } from "react";
import { AlertCircle, CheckCircle2, ChevronRight, Wrench, X } from "lucide-react";
import { AssetIssue, AssetIssueInput, AssetIssuePriority, AssetIssueStatus, AssetIssueType, CompanyAsset, assetIssuePriorities, assetIssueStatuses, assetIssueTypes } from "../types";
import { issueTimestamp } from "../assetIssues";

const field = "w-full min-w-0 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2.5 text-sm text-slate-900 dark:text-white";
const button = "min-h-10 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-2 text-sm font-semibold hover:bg-slate-50 dark:hover:bg-slate-800";
const panel = "rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900";
const priorityStyle: Record<AssetIssuePriority, string> = {
  Minor: "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300",
  Major: "bg-amber-50 text-amber-800 dark:bg-amber-950/40 dark:text-amber-300",
  Critical: "bg-rose-50 text-rose-800 dark:bg-rose-950/40 dark:text-rose-300",
};
export function issueDate(value: any) {
  const stamp = issueTimestamp(value);
  return stamp ? new Date(stamp).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" }) : "Awaiting server timestamp";
}

export function ReportIssueModal({ asset, accessories, onClose, onSubmit }: {
  asset: CompanyAsset; accessories: string[]; onClose: () => void; onSubmit: (input: AssetIssueInput) => Promise<void>;
}) {
  const [affectedItem, setAffectedItem] = useState("Main equipment");
  const [issueType, setIssueType] = useState<AssetIssueType>(asset.category.toLowerCase() === "laptop" ? "Screen / display" : "Performance / functionality");
  const [priority, setPriority] = useState<AssetIssuePriority>("Minor");
  const [description, setDescription] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [other, setOther] = useState("");
  const itemOptions = [...new Set(accessories.filter(a => a.trim() && a !== "Main equipment" && a !== "Other accessory"))];
  async function submit(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    const item = affectedItem === "Other accessory" ? other.trim() : affectedItem;
    if (!item || !description.trim()) { setError("Please describe the affected item and the problem."); return; }
    setBusy(true); setError("");
    try { await onSubmit({assetId: asset.id, affectedItem: item, issueType, priority, description: description.trim()}); onClose(); }
    catch (err) { setError(err instanceof Error ? err.message : "Could not send report. Try again."); }
    finally { setBusy(false); }
  }
  return <div className="cb-modal-overlay fixed inset-0 z-[70] bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-3" role="dialog" aria-modal="true" aria-labelledby="report-issue-title">
    <div className={`${panel} w-full max-w-lg max-h-[90dvh] flex flex-col overflow-hidden shadow-xl`}>
      <header className="flex items-start justify-between gap-3 border-b border-slate-200 dark:border-slate-800 p-4 sm:p-5">
        <div className="min-w-0"><h2 id="report-issue-title" className="text-lg font-bold">Report an equipment issue</h2><p className="text-xs text-slate-500 dark:text-slate-400 mt-1 break-words">{asset.assetName} · {asset.assetCode}</p></div>
        <button aria-label="Close report" type="button" disabled={busy} onClick={onClose} className="p-2 shrink-0 disabled:opacity-50"><X size={20}/></button>
      </header>
      <form onSubmit={submit} className="overflow-y-auto min-h-0 p-4 sm:p-5 space-y-4">
        {error && <p role="alert" className="text-sm text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/30 rounded-lg p-3 break-words">{error}</p>}
        <label className="block text-sm font-semibold space-y-1.5"><span>Affected equipment</span><select className={field} value={affectedItem} onChange={e => setAffectedItem(e.target.value)}><option value="Main equipment">{asset.category === "Laptop" ? "Laptop" : "Main equipment"}</option>{itemOptions.map(a => <option key={a}>{a}</option>)}<option>Other accessory</option></select></label>
        {affectedItem === "Other accessory" && <label className="block text-sm font-semibold space-y-1.5"><span>Accessory name</span><input required className={field} value={other} maxLength={200} onChange={e => setOther(e.target.value)} placeholder="e.g. USB-C adapter"/></label>}
        <label className="block text-sm font-semibold space-y-1.5"><span>Issue type</span><select value={issueType} onChange={e => setIssueType(e.target.value as AssetIssueType)} className={field}>{assetIssueTypes.map(t => <option key={t}>{t}</option>)}</select></label>
        <fieldset className="space-y-2"><legend className="text-sm font-semibold mb-2">Impact on your work</legend>{assetIssuePriorities.map((p,i) => <label key={p} className={`flex items-start gap-2 p-3 rounded-lg border cursor-pointer ${priority === p ? "border-indigo-400 bg-indigo-50/60 dark:bg-indigo-950/30" : "border-slate-200 dark:border-slate-700"}`}><input className="mt-1 shrink-0" type="radio" name="issue-priority" checked={priority === p} onChange={() => setPriority(p)}/><span className="min-w-0 text-sm"><strong>{p}</strong><span className="block text-xs text-slate-500 dark:text-slate-400">{["Still usable", "Affecting my work", "Unusable or unsafe"][i]}</span></span></label>)}</fieldset>
        {priority === "Critical" && <p className="text-sm text-rose-700 dark:text-rose-300">If equipment is smoking, overheating or otherwise unsafe, stop using it and notify an administrator directly as well.</p>}
        <label className="block text-sm font-semibold space-y-1.5"><span>Describe the problem</span><textarea required maxLength={2000} value={description} onChange={e => setDescription(e.target.value)} rows={4} className={field} placeholder="What happened? When did you first notice the problem?"/><span className="block text-xs font-normal text-slate-500 text-right">{description.length}/2000</span></label>
        <p className="text-xs text-slate-500 dark:text-slate-400">Your account, asset ID and reporting time are recorded automatically. Administrators will see this report.</p>
        <div className="flex flex-wrap justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-800"><button disabled={busy} type="button" onClick={onClose} className={button}>Cancel</button><button disabled={busy} type="submit" className="cb-primary flex-1 sm:flex-none rounded-lg px-4 py-2.5 text-sm font-semibold disabled:opacity-50">{busy ? "Sending…" : "Submit report"}</button></div>
      </form>
    </div>
  </div>;
}

function ReviewIssueModal({ issue, onClose, onSave }: {issue: AssetIssue; onClose: () => void; onSave: (issue: AssetIssue, status: AssetIssueStatus, response: string) => Promise<void>}) {
  const [status, setStatus] = useState<AssetIssueStatus>(issue.status === "Reported" ? "Under review" : issue.status);
  const [response, setResponse] = useState(issue.adminResponse || "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function submit(e: FormEvent) {
    e.preventDefault(); if (busy) return;
    if (status === "Resolved" && !response.trim()) {setError("Record the repair or resolution before closing this report."); return;}
    setBusy(true); setError("");
    try {await onSave(issue, status, response); onClose();}
    catch (err) {setError(err instanceof Error ? err.message : "Could not update report.");}
    finally {setBusy(false);}
  }
  return <div role="dialog" aria-modal="true" aria-labelledby="review-issue-title" className="cb-modal-overlay fixed inset-0 z-[70] bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-3">
    <div className={`${panel} w-full max-w-lg max-h-[90dvh] shadow-xl flex flex-col overflow-hidden`}>
      <header className="p-4 flex items-start justify-between gap-3 border-b border-slate-200 dark:border-slate-800"><div className="min-w-0"><h2 id="review-issue-title" className="text-lg font-bold">Review issue</h2><p className="text-xs text-slate-500 dark:text-slate-400 mt-1 break-words">{issue.assetCode} · {issue.issueType}</p></div><button aria-label="Close review" disabled={busy} onClick={onClose} className="p-2 shrink-0" type="button"><X size={20}/></button></header>
      <form onSubmit={submit} className="p-4 sm:p-5 overflow-y-auto min-h-0 space-y-4">
        <div className="bg-slate-50 dark:bg-slate-800 rounded-lg p-3 text-sm whitespace-pre-wrap break-words">{issue.description}</div>
        {error && <p role="alert" className="text-sm text-rose-700 dark:text-rose-300 break-words">{error}</p>}
        <label className="block text-sm font-semibold space-y-1.5"><span>Status</span><select className={field} value={status} onChange={e => setStatus(e.target.value as AssetIssueStatus)}>{assetIssueStatuses.map(s => <option key={s}>{s}</option>)}</select></label>
        <label className="block text-sm font-semibold space-y-1.5"><span>{status === "Resolved" ? "Resolution (required)" : "Update for reporter (optional)"}</span><textarea className={field} rows={4} value={response} required={status === "Resolved"} maxLength={2000} onChange={e => setResponse(e.target.value)} placeholder="What action is being taken?"/></label>
        <p className="text-xs text-slate-500 dark:text-slate-400">This note is visible to the reporter. Reviewing or resolving a report does not automatically change asset condition, availability or assignment. Use inventory or Return to update those separately.</p>
        {status === "Resolved" && <p className="text-xs text-amber-700 dark:text-amber-300">Resolved reports stay in history and cannot be edited. Create another report if the problem recurs.</p>}
        <div className="flex flex-wrap justify-end gap-2"><button type="button" disabled={busy} onClick={onClose} className={button}>Cancel</button><button type="submit" disabled={busy} className="cb-primary rounded-lg px-4 py-2.5 text-sm font-semibold disabled:opacity-50">{busy ? "Saving…" : "Save update"}</button></div>
      </form>
    </div>
  </div>;
}

export default function EquipmentIssues({ issues, isAdmin, loading, error, onRetry, onSave, onViewAsset, focusedIssueId }: {
  issues: AssetIssue[]; isAdmin: boolean; loading: boolean; error: string | null; onRetry: () => void;
  onSave: (issue: AssetIssue, status: AssetIssueStatus, response: string) => Promise<void>;
  onViewAsset?: (assetId: string) => void; focusedIssueId?: string | null;
}) {
  const [filter, setFilter] = useState<"open" | "resolved" | "all">("open");
  const [review, setReview] = useState<AssetIssue | null>(null);
  useEffect(() => { if (focusedIssueId) setFilter("all"); }, [focusedIssueId]);
  useEffect(() => {
    if (!focusedIssueId || loading) return;
    const node = document.getElementById(`equipment-issue-${focusedIssueId}`);
    node?.scrollIntoView({block: "nearest", behavior: "auto"});
    node?.focus({preventScroll: true});
  }, [focusedIssueId, filter, loading]);
  const openCount = issues.filter(i => i.status !== "Resolved").length;
  const shown = issues.filter(i => filter === "all" || (filter === "open" ? i.status !== "Resolved" : i.status === "Resolved")).sort((a,b) => Number(a.status === "Resolved") - Number(b.status === "Resolved") || (a.status !== "Resolved" && b.status !== "Resolved" ? assetIssuePriorities.indexOf(b.priority) - assetIssuePriorities.indexOf(a.priority) : 0) || issueTimestamp(b.createdAt) - issueTimestamp(a.createdAt));
  return <section className="space-y-3 min-w-0" aria-label="Equipment issues">
    <header className="flex flex-wrap justify-between items-start gap-2"><div><h2 className="font-bold text-base">{isAdmin ? "Equipment issues" : "My reported issues"}</h2><p className="text-sm text-slate-500 dark:text-slate-400">{isAdmin ? "Review damage, faults and missing equipment." : "Follow the progress of your reports."}</p></div>{!loading && !error && <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">{openCount} active</span>}</header>
    <div className="flex flex-wrap gap-2">{([['open','Active'],['resolved','Resolved'],['all','All']] as const).map(([key,label]) => <button type="button" key={key} onClick={() => setFilter(key)} aria-pressed={filter === key} className={`min-h-10 rounded-lg px-3 text-sm font-semibold border ${filter === key ? "bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300 border-indigo-300 dark:border-indigo-700" : "border-slate-200 dark:border-slate-700"}`}>{label}</button>)}</div>
    {error ? <div role="alert" className={`${panel} p-4 text-sm space-y-2`}><p>{error}</p><button className={button} type="button" onClick={onRetry}>Retry</button></div> : loading ? <p role="status" className={`${panel} p-5 text-sm text-slate-500`}>Loading reports…</p> : !shown.length ? <div className={`${panel} p-6 text-center space-y-2`}><CheckCircle2 className="mx-auto text-emerald-600" size={26}/><p className="text-sm font-semibold">{filter === "open" ? "No active issues" : "No reports to display"}</p><p className="text-xs text-slate-500 dark:text-slate-400">{isAdmin ? "New reports will appear here." : "Use Report an issue on your equipment to notify administrators."}</p></div> : <div className="grid gap-3 xl:grid-cols-2 min-w-0">{shown.map(issue => <article key={issue.id} id={`equipment-issue-${issue.id}`} tabIndex={-1} className={`${panel} cb-equipment-card min-w-0 p-4 space-y-3 ${focusedIssueId === issue.id ? "ring-2 ring-indigo-400" : ""}`}>
      <div className="flex flex-wrap items-start justify-between gap-2"><div className="min-w-0 flex-1"><h3 className="font-semibold break-words">{issue.issueType}</h3><p className="text-xs text-slate-500 dark:text-slate-400 mt-1 break-words">{issue.assetCode} · {issue.assetName}</p></div><span className={`rounded-md px-2 py-1 text-xs font-semibold ${priorityStyle[issue.priority] || priorityStyle.Minor}`}>{issue.priority}</span></div>
      <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs"><span className={`font-semibold ${issue.status === "Resolved" ? "text-emerald-700 dark:text-emerald-300" : "text-indigo-600 dark:text-indigo-300"}`}>{issue.status}</span><span className="text-slate-500 dark:text-slate-400">{issueDate(issue.createdAt)}</span></div>
      {isAdmin && <p className="text-xs text-slate-500 dark:text-slate-400 break-all">Reported by {issue.reporterEmail}</p>}
      <p className="text-xs text-slate-500 dark:text-slate-400 break-words">Affected: {issue.affectedItem === "Main equipment" ? "Equipment itself" : issue.affectedItem}</p>
      <p className="text-sm whitespace-pre-wrap break-words">{issue.description}</p>
      {issue.adminResponse && <div className="rounded-lg bg-slate-50 dark:bg-slate-800 p-3 space-y-1"><p className="text-xs font-semibold">{issue.status === "Resolved" ? "Resolution" : "Admin update"}</p><p className="text-sm whitespace-pre-wrap break-words">{issue.adminResponse}</p><p className="text-xs text-slate-500 dark:text-slate-400 break-words">{issueDate(issue.updatedAt)}{isAdmin ? ` · ${issue.updatedByEmail}` : ""}</p></div>}
      {isAdmin && <div className="flex flex-wrap gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">{issue.status !== "Resolved" && <button type="button" className="cb-primary rounded-lg px-3 py-2 text-sm font-semibold flex items-center justify-center gap-2 flex-1" onClick={() => setReview(issue)}><Wrench size={15}/> Review report</button>}{onViewAsset && <button type="button" className={`${button} flex items-center gap-1`} onClick={() => onViewAsset(issue.assetId)}>View asset <ChevronRight size={15}/></button>}</div>}
    </article>)}</div>}
    {review && <ReviewIssueModal key={review.id} issue={review} onClose={() => setReview(null)} onSave={onSave}/>}
  </section>;
}
