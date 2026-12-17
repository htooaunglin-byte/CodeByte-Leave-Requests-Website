import { useMemo, useState } from "react";
import { ArrowDown, ArrowUp, Edit2, Plus, Trash2, X, GripVertical, CalendarDays } from "lucide-react";
import type { TeamMember } from "../types";
import { directoryGroupId, directoryLeadershipRank, directorySection, directorySectionName, sortDirectoryMembers, parseCohortDates, type EmployeeGrouping, type GroupChange } from "../employeeGroups";
import { celebrationToday } from "../celebrations.mjs";
import { cohortMembers, cohortStartDate } from "../cohortAnniversaries";
import { changeEmployeeGroups, newEmployeeGroupId } from "../employeeGroupService";

const inputClass = "cb-group-input min-w-0 w-full rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white px-3 py-2 text-sm";
const buttonClass = "cb-group-button inline-flex items-center justify-center gap-1.5 rounded-md border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 px-3 py-2 text-sm font-medium hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-50 disabled:cursor-not-allowed";
const primaryClass = "cb-primary cb-group-button inline-flex items-center justify-center gap-1.5 rounded-md px-3 py-2 text-sm font-semibold disabled:opacity-50 disabled:cursor-not-allowed";

interface Props {
  grouping: EmployeeGrouping;
  members: TeamMember[];
  writable: boolean;
  onClose: () => void;
}

export default function EmployeeGroups({ grouping, members, writable, onClose }: Props) {
  const [newName, setNewName] = useState("");
  const [dateEditing, setDateEditing] = useState<string | null>(null);
  const [groupDate, setGroupDate] = useState("");
  const [importOpen, setImportOpen] = useState(false);
  const [importText, setImportText] = useState("");
  const [editing, setEditing] = useState<string | null>(null);
  const [rename, setRename] = useState("");
  const [deleting, setDeleting] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [source, setSource] = useState("all");
  const [destination, setDestination] = useState("");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [dragging, setDragging] = useState<string | null>(null);
  const [dropTarget, setDropTarget] = useState<string | null>(null);
  const locked = !writable || busy;

  const eligible = useMemo(() => sortDirectoryMembers(members.filter(m => directoryLeadershipRank(m) > 3), grouping), [members, grouping]);
  const visible = eligible.filter(m => {
    const section = directorySection(m, grouping);
    return (source === "all" || source === section || (source !== "ungrouped" && !grouping.groups.some(g => `group:${g.id}` === source))) &&
      [m.name, m.email, directorySectionName(section, grouping)].some(value => value.toLowerCase().includes(search.trim().toLowerCase()));
  });
  const selectedIds = eligible.filter(m => selected.has(m.id)).map(m => m.id);
  const allVisibleSelected = visible.length > 0 && visible.every(m => selected.has(m.id));
  const validDestination = destination === "ungrouped" || grouping.groups.some(g => g.id === destination);
  const countFor = (id: string) => eligible.filter(m => directoryGroupId(m, grouping) === id).length;

  async function save(makeChange: () => GroupChange, message: string, after?: () => void) {
    if (locked) return;
    setBusy(true); setError(""); setNotice("");
    try {
      await changeEmployeeGroups(makeChange());
      after?.();
      setNotice(message);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to save group changes.");
    } finally { setBusy(false); }
  }
  function toggle(id: string) {
    setSelected(prev => { const next = new Set(prev); if (next.has(id)) next.delete(id); else next.add(id); return next; });
  }
  function toggleVisible() {
    setSelected(prev => { const next = new Set(prev); for (const member of visible) { if (allVisibleSelected) next.delete(member.id); else next.add(member.id); } return next; });
  }

  return (
    <section className="cb-group-manager bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-4 sm:p-5 space-y-4" aria-label="Manage employee groups">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">Manage groups</h2>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">Create your own categories, arrange their order and move employees between them. Leadership is kept separate.</p>
        </div>
        <button type="button" aria-label="Close group manager" onClick={onClose} disabled={busy} className="shrink-0 p-2 rounded-md text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-50"><X className="w-4 h-4" /></button>
      </div>
      {!writable && <p role="status" className="text-xs text-amber-700 dark:text-amber-300">Group editing requires a live connection to Firestore. Reconnect or check the published database rules.</p>}
      {error && <p role="alert" className="text-sm text-rose-700 dark:text-rose-300 break-words">{error}</p>}
      {notice && <p role="status" className="text-sm text-emerald-700 dark:text-emerald-300">{notice}</p>}
      <div className="cb-group-manager-grid">
        <div className="min-w-0 space-y-3">
          <h3 className="text-sm font-semibold text-slate-800 dark:text-slate-200">Groups <span className="font-normal text-slate-500">({grouping.groups.length})</span></h3>
          <form className="flex flex-wrap gap-2" onSubmit={e => { e.preventDefault(); void save(() => ({ type: "create", id: newEmployeeGroupId(), name: newName }), "Group created.", () => setNewName("")); }}>
            <input aria-label="New group name" placeholder="e.g. Cohort 1" maxLength={80} required disabled={locked} value={newName} onChange={e => setNewName(e.target.value)} className={`${inputClass} flex-1 min-w-[8rem]`} />
            <button type="submit" disabled={locked || !newName.trim()} className={primaryClass}><Plus className="w-4 h-4" /> Create</button>
          </form>
          {grouping.groups.length > 0 && <div className="space-y-2">
            <button type="button" className={buttonClass} disabled={locked} onClick={()=>setImportOpen(v=>!v)}><CalendarDays size={15}/> {importOpen?"Close date import":"Import cohort joining dates"}</button>
            {importOpen && <form className="space-y-2 rounded-md border border-slate-200 dark:border-slate-700 p-3" onSubmit={e=>{e.preventDefault();void save(()=>({type:"import-anniversary-dates",entries:parseCohortDates(importText)}),"Cohort joining dates saved.",()=>{setImportText("");setImportOpen(false);});}}>
              <p className="text-xs text-slate-500 dark:text-slate-400">Paste one existing group name and confirmed joining date per line (name,YYYY-MM-DD). Existing different dates will not be overwritten.</p>
              <textarea aria-label="Cohort joining dates" rows={5} className={inputClass} placeholder={'Group name,YYYY-MM-DD'} value={importText} onChange={e=>setImportText(e.target.value)} disabled={locked}/>
              <button type="submit" className={primaryClass} disabled={locked||!importText.trim()}>Save joining dates</button>
            </form>}
          </div>}
          {grouping.groups.length === 0 && <p className="text-xs text-slate-500 dark:text-slate-400 py-3">No custom groups yet. Create your first group above.</p>}
          <div className="cb-group-list divide-y divide-slate-100 dark:divide-slate-800">
            {grouping.groups.map((group, index) => (
              <div key={group.id} className={`py-3 space-y-2 ${dropTarget === group.id ? "cb-group-drop-target" : ""}`} onDragOver={e=>{if(!locked && dragging && dragging!==group.id){e.preventDefault();e.dataTransfer.dropEffect="move";setDropTarget(group.id);}}} onDragLeave={e=>{if(!e.currentTarget.contains(e.relatedTarget as Node))setDropTarget(null);}} onDrop={e=>{e.preventDefault();const id=dragging;setDragging(null);setDropTarget(null);if(id && id!==group.id && !locked)void save(()=>({type:"reorder",id,targetId:group.id}),"Group order saved.");}}>
                {editing === group.id ? (
                  <form className="flex flex-wrap gap-2" onSubmit={e => { e.preventDefault(); void save(() => ({ type: "rename", id: group.id, name: rename }), "Group renamed.", () => setEditing(null)); }}>
                    <input aria-label={`Rename ${group.name}`} required maxLength={80} value={rename} disabled={locked} onChange={e => setRename(e.target.value)} className={`${inputClass} flex-1 min-w-[8rem]`} />
                    <button type="submit" disabled={locked || !rename.trim()} className={primaryClass}>Save</button>
                    <button type="button" disabled={busy} onClick={() => setEditing(null)} className={buttonClass}>Cancel</button>
                  </form>
                ) : (
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="cb-group-drag" title="Drag to reorder; use arrow buttons for keyboard or touch" draggable={!locked} aria-hidden="true" aria-disabled={locked} onDragStart={e=>{if(locked){e.preventDefault();return;}e.dataTransfer.effectAllowed="move";e.dataTransfer.setData("text/plain",group.id);setDragging(group.id);}} onDragEnd={()=>{setDragging(null);setDropTarget(null);}}><GripVertical size={17}/></span>
                    <div className="min-w-0 flex-1"><p className="text-sm font-medium text-slate-900 dark:text-white break-words">{group.name}</p><p className="text-xs text-slate-500 dark:text-slate-400">{countFor(group.id)} employees</p></div>
                    <div className="flex flex-wrap items-center gap-1">
                      <button type="button" aria-label={`Move ${group.name} up`} title="Move up" disabled={locked || index === 0} onClick={() => void save(() => ({ type: "move", id: group.id, direction: -1 }), "Group order saved.")} className={buttonClass}><ArrowUp className="w-4 h-4" /></button>
                      <button type="button" aria-label={`Move ${group.name} down`} title="Move down" disabled={locked || index === grouping.groups.length - 1} onClick={() => void save(() => ({ type: "move", id: group.id, direction: 1 }), "Group order saved.")} className={buttonClass}><ArrowDown className="w-4 h-4" /></button>
                      <button type="button" aria-label={`Rename ${group.name}`} title="Rename" disabled={locked} onClick={() => { setEditing(group.id); setRename(group.name); setDeleting(null); }} className={buttonClass}><Edit2 className="w-4 h-4" /></button>
                      <button type="button" aria-label={`Delete ${group.name}`} title="Delete group" disabled={locked} onClick={() => { setDeleting(group.id); setEditing(null); }} className={`${buttonClass} text-rose-600 dark:text-rose-400`}><Trash2 className="w-4 h-4" /></button>
                    </div>
                  </div>
                )}
                <div className="pl-1 flex flex-wrap items-center gap-2">
                  {dateEditing === group.id ? <form className="flex flex-wrap items-center gap-2 w-full" onSubmit={e=>{e.preventDefault();void save(()=>({type:"set-anniversary-date",id:group.id,date:groupDate||null}),"Anniversary date saved.",()=>setDateEditing(null));}}>
                    <label className="text-xs text-slate-500 dark:text-slate-400" htmlFor={`group-date-${group.id}`}>Joining date</label>
                    <input id={`group-date-${group.id}`} type="date" max={celebrationToday()} className={`${inputClass} flex-1 min-w-[9rem]`} value={groupDate} onChange={e=>setGroupDate(e.target.value)} disabled={locked}/>
                    <button type="submit" className={primaryClass} disabled={locked}>Save</button><button type="button" className={buttonClass} disabled={busy} onClick={()=>setDateEditing(null)}>Cancel</button>
                    <p className="text-xs text-slate-500 dark:text-slate-400 w-full">Leave blank and save to turn off this group's anniversary.</p>
                  </form>:<><span className="text-xs text-slate-500 dark:text-slate-400">{cohortStartDate(group,cohortMembers(group,grouping,members))?`Joined ${cohortStartDate(group,cohortMembers(group,grouping,members))}`:"No anniversary date"}</span><button type="button" className="text-xs font-medium text-indigo-600 dark:text-indigo-400 disabled:opacity-50" disabled={locked} onClick={()=>{setGroupDate(cohortStartDate(group,cohortMembers(group,grouping,members))||"");setDateEditing(group.id);}}>{cohortStartDate(group,cohortMembers(group,grouping,members))?"Edit joining date":"Set joining date"}</button></>}
                </div>
                {deleting === group.id && <div className="rounded-md border border-rose-200 dark:border-rose-900 p-3 space-y-2">
                  <p className="text-xs text-slate-700 dark:text-slate-300">Delete <strong>{group.name}</strong>? Its {countFor(group.id)} employees will move to Ungrouped. No employee account or other data will be removed.</p>
                  <div className="flex flex-wrap gap-2"><button type="button" disabled={locked} className="rounded-md bg-rose-700 text-white px-3 py-2 text-xs font-medium disabled:opacity-50" onClick={() => void save(() => ({ type: "delete", id: group.id }), "Group deleted. Its employees are now ungrouped.", () => setDeleting(null))}>Delete group</button><button type="button" disabled={busy} className={buttonClass} onClick={() => setDeleting(null)}>Cancel</button></div>
                </div>}
              </div>
            ))}
          </div>
        </div>
        <div className="min-w-0 space-y-3">
          <h3 className="text-sm font-semibold text-slate-800 dark:text-slate-200">Assign employees</h3>
          <div className="flex flex-wrap gap-2">
            <input aria-label="Search employees to group" placeholder="Search employees" value={search} onChange={e => setSearch(e.target.value)} className={`${inputClass} flex-1 min-w-[8rem]`} />
            <select aria-label="Filter employees by current group" value={source === "all" || source === "ungrouped" || grouping.groups.some(g => `group:${g.id}` === source) ? source : "all"} onChange={e => setSource(e.target.value)} className={`${inputClass} flex-1 min-w-[8rem]`}><option value="all">All employees</option><option value="ungrouped">Ungrouped</option>{grouping.groups.map(g => <option key={g.id} value={`group:${g.id}`}>{g.name}</option>)}</select>
          </div>
          <div className="rounded-md border border-slate-200 dark:border-slate-700 overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs text-slate-600 dark:text-slate-300">
              <label className="flex items-center gap-2 cursor-pointer"><input type="checkbox" checked={allVisibleSelected} disabled={locked || !visible.length} onChange={toggleVisible} /> Select visible ({visible.length})</label>
              <button type="button" disabled={locked || selectedIds.length === 0} onClick={() => setSelected(new Set())} className="text-indigo-600 dark:text-indigo-400 disabled:opacity-50">Clear selection</button>
            </div>
            <div className="cb-group-employee-list divide-y divide-slate-100 dark:divide-slate-800">
              {visible.length === 0 && <p className="p-3 text-xs text-slate-500 dark:text-slate-400">No matching employees.</p>}
              {visible.map(member => <label key={member.id} className="flex items-center gap-3 px-3 py-2.5 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/50">
                <input className="shrink-0" type="checkbox" disabled={locked} checked={selected.has(member.id)} onChange={() => toggle(member.id)} />
                <div className="flex-1 min-w-0"><div className="text-sm font-medium text-slate-900 dark:text-white break-words">{member.name}{member.status === "Deactivated" && <span className="ml-1 text-xs text-slate-500">(Deactivated)</span>}</div><div className="text-xs text-slate-500 dark:text-slate-400 break-words">{directorySectionName(directorySection(member, grouping), grouping)}</div></div>
              </label>)}
            </div>
          </div>
          <div className="space-y-2">
            <p className="text-xs text-slate-500 dark:text-slate-400">{selectedIds.length} selected{selectedIds.length > 200 ? " (maximum 200 per move)" : ""}</p>
            <div className="flex flex-wrap gap-2">
              <select aria-label="Destination employee group" className={`${inputClass} flex-1 min-w-[8rem]`} value={validDestination ? destination : ""} onChange={e => setDestination(e.target.value)} disabled={locked}><option value="">Move to…</option>{grouping.groups.map(g => <option key={g.id} value={g.id}>{g.name}</option>)}<option value="ungrouped">Ungrouped</option></select>
              <button type="button" disabled={locked || !validDestination || !selectedIds.length || selectedIds.length > 200} className={primaryClass} onClick={() => void save(() => ({ type: "assign", ids: selectedIds, groupId: destination === "ungrouped" ? null : destination }), `${selectedIds.length} employee${selectedIds.length === 1 ? "" : "s"} moved.`, () => setSelected(new Set()))}>Move selected</button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
