import { useState, type FormEvent } from "react";
import { CalendarDays, Plus, Edit, Trash2, RotateCcw, X, Check, Loader2 } from "lucide-react";
import { type BurmeseHoliday, type HolidayOverrides, type HolidayChanges, getBurmeseHoliday, getBurmeseHolidaysInMonth, applyHolidayChanges, isHolidayDate } from "../data/burmeseHolidays";
import { getDaysDifference, type LeaveRequest } from "../types";
import { holidayService } from "../holidayService";

const field = "w-full min-w-0 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 px-3 py-2.5 text-sm";
const btn = "inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 disabled:opacity-50 disabled:cursor-not-allowed";
const categoryLabels: Record<BurmeseHoliday["category"], string> = { national: "National / public", cultural: "Cultural", religious: "Religious", company: "Company holiday" };
const monthNames = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const formatDate = (date: string) => new Date(`${date}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", weekday: "short", timeZone: "UTC" });
interface Editor {
  original: string | null;
  date: string;
  nameEn: string;
  nameMm: string;
  category: BurmeseHoliday["category"];
  expected: HolidayOverrides;
}
interface Props {
  year: number;
  month: number; // 1-based
  selectedDate: string;
  initialEditDate?: string;
  overrides: HolidayOverrides;
  ready: boolean;
  isAdmin: boolean;
  requests: LeaveRequest[];
  onSelect: (date: string) => void;
  onMonthChange: (year: number, month: number) => void;
  onClose: () => void;
}
function makeEditor(date: string, overrides: HolidayOverrides, editExisting: boolean): Editor {
  const h = editExisting ? getBurmeseHoliday(date, overrides) : null;
  return { original: h ? date : null, date, nameEn: h?.nameEn || "", nameMm: h?.nameMm || "", category: h?.category || "national", expected: { ...overrides } };
}

export default function HolidayManager({year, month, selectedDate, initialEditDate, overrides, ready, isAdmin, requests, onSelect, onMonthChange, onClose}: Props) {
  const [editor, setEditor] = useState<Editor | null>(() => isAdmin && initialEditDate ? makeEditor(initialEditDate, overrides, true) : null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const rows = getBurmeseHolidaysInMonth(year, month, overrides);
  const prefix = `${year}-${String(month).padStart(2, "0")}-`;
  const removed = Object.keys(overrides).filter(date => date.startsWith(prefix) && overrides[date] === null && getBurmeseHoliday(date)).sort();
  const years = Array.from(new Set([...Array.from({length: 12}, (_, i) => new Date().getFullYear() - 3 + i), year, ...Object.keys(overrides).map(date => Number(date.slice(0, 4)))])).sort((a,b) => a-b);
  const canManage = isAdmin && ready && !busy;
  const begin = (date: string, editExisting: boolean) => {
    setEditor(makeEditor(date, overrides, editExisting)); setError(""); setNotice("");
  };

  async function persist(changes: HolidayChanges, expected: HolidayOverrides, message: string, selected?: string) {
    if (!canManage) return;
    const next = applyHolidayChanges(overrides, changes);
    const dates = Object.keys(changes);
    const affected = requests.filter(r => r.status !== "Denied" && dates.some(d => r.startDate <= d && r.endDate >= d));
    const changed = affected.map(r => {
      const half = r.dayType === "AM" || r.dayType === "PM";
      const end = half ? r.startDate : r.endDate;
      const weight = half ? 0.5 : 1;
      return { request: r, before: getDaysDifference(r.startDate, end, overrides) * weight, after: getDaysDifference(r.startDate, end, next) * weight };
    }).filter(r => r.before !== r.after);
    const details = changed.slice(0, 6).map(({request, before, after}) => `${request.requestorName}: ${before} → ${after} day(s)${after === 0 ? " (review this request)" : ""}`).join("\n");
    if (!window.confirm(`${message}\n\nThis changes the shared company calendar and recalculates existing leave balances. ${affected.length} loaded pending/approved request(s) touch these dates; ${changed.length} change their working-day count.${details ? `\n\n${details}${changed.length > 6 ? "\n…" : ""}` : ""}\n\nExisting request dates and external email/spreadsheet records will not be rewritten. Continue?`)) return;
    setBusy(true); setError(""); setNotice("");
    try {
      await holidayService.save(changes, expected);
      setEditor(null); setNotice(message);
      if (selected) onSelect(selected);
    } catch (err) {
      setError((err as any)?.code === "permission-denied" ? "Holiday changes were denied. Check the published Firestore rules and your admin account." : err instanceof Error ? err.message : "Could not save the calendar change. Please retry.");
    } finally { setBusy(false); }
  }
  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!editor || !canManage) return;
    const date = editor.date;
    const nameEn = editor.nameEn.trim();
    const nameMm = editor.nameMm.trim();
    if (!isHolidayDate(date) || !nameEn || nameEn.length > 120 || nameMm.length > 120) { setError("Enter a valid date and holiday name (up to 120 characters)."); return; }
    if (date !== editor.original && getBurmeseHoliday(date, overrides)) { setError("A holiday already exists on this date. Select that holiday and edit it instead."); return; }
    const changes: Record<string, BurmeseHoliday | null> = { [date]: { nameEn, nameMm, category: editor.category } };
    if (editor.original && editor.original !== date) changes[editor.original] = null;
    await persist(changes, editor.expected, editor.original ? "Save holiday changes?" : "Add this holiday?", date);
  }
  const addDate = selectedDate.startsWith(prefix) ? selectedDate : `${prefix}01`;
  return <section aria-label="Holiday calendar" className="min-w-0 rounded-2xl border border-amber-200 dark:border-amber-900 bg-amber-50/30 dark:bg-slate-900 p-3 sm:p-4 space-y-4">
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div className="min-w-0">
        <h3 className="flex items-center gap-2 font-bold text-slate-900 dark:text-white"><CalendarDays className="w-5 h-5 text-amber-600 shrink-0"/>{isAdmin ? "Manage holidays" : "Company holiday calendar"}</h3>
        <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">Select a holiday to view it on the calendar. All listed holidays are excluded from leave deductions.</p>
      </div>
      <button type="button" onClick={onClose} disabled={busy} className={btn} aria-label="Close holidays"><X className="w-4 h-4"/> Close</button>
    </div>
    <div className="flex flex-wrap items-end gap-2">
      <label className="flex-1 min-w-[120px] text-xs font-semibold text-slate-600 dark:text-slate-400">Month<select aria-label="Holiday month" value={month} onChange={e => onMonthChange(year, Number(e.target.value))} className={`${field} mt-1`}>{monthNames.map((name,i) => <option key={name} value={i+1}>{name}</option>)}</select></label>
      <label className="flex-1 min-w-[92px] text-xs font-semibold text-slate-600 dark:text-slate-400">Year<select aria-label="Holiday year" value={year} onChange={e => onMonthChange(Number(e.target.value), month)} className={`${field} mt-1`}>{years.map(y => <option key={y} value={y}>{y}</option>)}</select></label>
      {isAdmin && <button type="button" onClick={() => begin(addDate, false)} disabled={!canManage} className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold px-4 py-2.5 disabled:opacity-50"><Plus className="w-4 h-4"/> Add holiday</button>}
    </div>
    {!ready && <p className="text-xs font-medium text-amber-800 dark:text-amber-300">Waiting for the shared holiday calendar. Changes are disabled until synchronized.</p>}
    {notice && <p role="status" className="text-sm text-emerald-700 dark:text-emerald-300">Holiday calendar saved successfully.</p>}
    {error && <p role="alert" className="break-words text-sm text-rose-700 dark:text-rose-300">{error}</p>}
    {editor && isAdmin && <form onSubmit={submit} className="rounded-xl border border-indigo-200 dark:border-indigo-900 bg-white dark:bg-slate-950 p-3 sm:p-4 space-y-3">
      <h4 className="text-sm font-bold text-slate-900 dark:text-white">{editor.original ? "Edit holiday" : "New holiday"}</h4>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="text-xs font-semibold text-slate-600 dark:text-slate-400 min-w-0">Date<input className={`${field} mt-1`} type="date" required value={editor.date} onChange={e => setEditor({...editor,date:e.target.value})} disabled={busy}/></label>
        <label className="text-xs font-semibold text-slate-600 dark:text-slate-400 min-w-0">Category<select className={`${field} mt-1`} value={editor.category} onChange={e => setEditor({...editor,category:e.target.value as BurmeseHoliday["category"]})} disabled={busy}>{Object.entries(categoryLabels).map(([value,label]) => <option key={value} value={value}>{label}</option>)}</select></label>
        <label className="text-xs font-semibold text-slate-600 dark:text-slate-400 min-w-0">Holiday name<input className={`${field} mt-1`} required maxLength={120} placeholder="e.g. National Day" value={editor.nameEn} onChange={e => setEditor({...editor,nameEn:e.target.value})} disabled={busy}/></label>
        <label className="text-xs font-semibold text-slate-600 dark:text-slate-400 min-w-0">Myanmar name (optional)<input className={`${field} mt-1`} maxLength={120} value={editor.nameMm} onChange={e => setEditor({...editor,nameMm:e.target.value})} disabled={busy}/></label>
      </div>
      <p className="text-xs text-slate-500 dark:text-slate-400">Dates apply to this calendar year only. Editing a date moves the holiday; it does not create a second holiday.</p>
      <div className="flex flex-wrap justify-end gap-2"><button type="button" className={btn} disabled={busy} onClick={() => {setEditor(null);setError("");}}>Cancel</button><button type="submit" disabled={!canManage} className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-indigo-600 text-white px-4 py-2 text-sm font-semibold disabled:opacity-50">{busy ? <Loader2 className="w-4 h-4 animate-spin"/> : <Check className="w-4 h-4"/>} Save holiday</button></div>
    </form>}
    {rows.length === 0 && <p className="text-sm text-slate-500 dark:text-slate-400 py-3">No holidays in {monthNames[month-1]} {year}.</p>}
    <div className="grid gap-2 sm:grid-cols-2">
      {rows.map(({dateStr, holiday}) => <article key={dateStr} className="min-w-0 rounded-xl border border-amber-200 dark:border-amber-900 bg-white dark:bg-slate-900 p-3 space-y-2">
        <button type="button" onClick={() => onSelect(dateStr)} className="block w-full min-w-0 text-left rounded focus-visible:ring-2 focus-visible:ring-indigo-500">
          <p className="text-xs font-semibold text-amber-700 dark:text-amber-300">{formatDate(dateStr)}</p>
          <p className="text-sm font-bold text-slate-900 dark:text-slate-100 break-words">{holiday.nameEn}</p>
          {holiday.nameMm && <p className="text-xs text-slate-600 dark:text-slate-400 break-words">{holiday.nameMm}</p>}
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{categoryLabels[holiday.category]} · {overrides[dateStr] ? "Edited / custom" : "Built-in"}</p>
        </button>
        {isAdmin && <div className="flex flex-wrap gap-2 border-t border-slate-100 dark:border-slate-800 pt-2">
          <button type="button" className={btn} disabled={!canManage} onClick={() => begin(dateStr,true)}><Edit className="w-3.5 h-3.5"/> Edit</button>
          <button type="button" className={`${btn} !text-rose-700 dark:!text-rose-300`} disabled={!canManage} onClick={() => persist({[dateStr]:null},overrides,`Remove ${holiday.nameEn} on ${formatDate(dateStr)}?`)}><Trash2 className="w-3.5 h-3.5"/> Remove</button>
          {overrides[dateStr] && getBurmeseHoliday(dateStr) && <button type="button" className={btn} disabled={!canManage} onClick={() => persist({[dateStr]:undefined},overrides,`Restore built-in holiday for ${formatDate(dateStr)}?`)}><RotateCcw className="w-3.5 h-3.5"/> Reset</button>}
        </div>}
      </article>)}
    </div>
    {isAdmin && removed.length > 0 && <div className="space-y-2"><h4 className="text-xs font-semibold text-slate-500 dark:text-slate-400">Removed built-in holidays (this month)</h4>{removed.map(date => <div key={date} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 dark:border-slate-700 p-3"><div className="min-w-0"><p className="text-sm font-medium text-slate-700 dark:text-slate-300 break-words">{getBurmeseHoliday(date)?.nameEn}</p><p className="text-xs text-slate-500">{formatDate(date)}</p></div><button type="button" className={btn} disabled={!canManage} onClick={() => persist({[date]:undefined},overrides,`Restore ${getBurmeseHoliday(date)?.nameEn} on ${formatDate(date)}?`)}><RotateCcw className="w-3.5 h-3.5"/> Restore</button></div>)}</div>}
  </section>;
}
