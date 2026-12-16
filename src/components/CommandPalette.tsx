import { useEffect, useRef, useState } from 'react';
import { Search, ArrowUpRight, CalendarDays, Users, Laptop, Settings, LayoutDashboard, Plus, Moon, Sun, Rows3, type LucideIcon } from 'lucide-react';
import type { CompanyAsset, TeamMember } from '../types';
import { workspaceAssets } from '../workspaceOverview';
import type { ViewType } from '../App';

type Entry = { id:string; label:string; detail?:string; keywords?:string; icon:LucideIcon; run:()=>void; group:string };
type Props = { email:string; isAdmin:boolean; isDark:boolean; compact:boolean; members:TeamMember[]; assets:CompanyAsset[]; onClose:()=>void; onNavigate:(view:ViewType)=>void; onRequest:()=>void; onCalendar:()=>void; onBalances:()=>void; onEmployee:(member:TeamMember)=>void; onAsset:(id:string)=>void; onTheme:()=>void; onDensity:()=>void; };
export default function CommandPalette(p:Props) {
  const ref=useRef<HTMLDialogElement>(null);
  const input=useRef<HTMLInputElement>(null);
  const [query,setQuery]=useState('');
  const [active,setActive]=useState(0);
  useEffect(()=>{const el=ref.current; if(!el)return; el.showModal(); input.current?.focus(); return ()=>{if(el.open)el.close();};},[]);
  const entries:Entry[]=[
    {id:'overview',label:'Overview',group:'Pages',icon:LayoutDashboard,run:()=>p.onNavigate('overview')},
    {id:'leave',label:'Leave requests',group:'Pages',icon:CalendarDays,run:()=>p.onNavigate('leave-requests')},
    {id:'calendar',label:'Calendar & holidays',group:'Pages',icon:CalendarDays,run:p.onCalendar},
    {id:'balance',label:'Leave balances',group:'Pages',icon:CalendarDays,run:p.onBalances},
    {id:'employees',label:'Employees',keywords:'directory cohorts groups',group:'Pages',icon:Users,run:()=>p.onNavigate('team-management')},
    {id:'assets',label:p.isAdmin?'Company assets':'My equipment',group:'Pages',icon:Laptop,run:()=>p.onNavigate('company-assets')},
    {id:'settings',label:'Settings',group:'Pages',icon:Settings,run:()=>p.onNavigate('settings')},
    {id:'request',label:'Request leave',keywords:'new submit',group:'Actions',icon:Plus,run:p.onRequest},
    {id:'theme',label:p.isDark?'Switch to light mode':'Switch to dark mode',keywords:'theme appearance',group:'Actions',icon:p.isDark?Sun:Moon,run:p.onTheme},
    {id:'density',label:p.compact?'Use comfortable spacing':'Use compact spacing',keywords:'density layout',group:'Actions',icon:Rows3,run:p.onDensity},
    ...p.members.map(m=>({id:`employee:${m.id}`,label:m.name,detail:m.email,group:'Employees',icon:Users,run:()=>p.onEmployee(m)})),
    ...workspaceAssets(p.assets,p.isAdmin,p.email).map(a=>({id:`asset:${a.id}`,label:a.assetName,detail:a.assetCode,keywords:a.category,group:'Assets',icon:Laptop,run:()=>p.onAsset(a.id)})),
  ];
  const words=query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const matches=(words.length?entries.filter(e=>words.every(w=>[e.label,e.detail,e.keywords,e.group].filter(Boolean).join(' ').toLowerCase().includes(w))):entries.filter(e=>e.group==='Pages'||e.group==='Actions')).slice(0,40);
  const index=Math.min(active,Math.max(0,matches.length-1));
  useEffect(()=>{ref.current?.querySelector('[data-active="true"]')?.scrollIntoView({block:'nearest',behavior:'instant'});},[index,query]);
  const choose=(entry?:Entry)=>{if(!entry)return;ref.current?.close();p.onClose();entry.run();};
  return <dialog ref={ref} className="cb-command-dialog" aria-label="Search workspace" onCancel={e=>{e.preventDefault();ref.current?.close();p.onClose();}} onClick={e=>{if(e.target===e.currentTarget){ref.current?.close();p.onClose();}}}>
    <div className="cb-command-inner" onClick={e=>e.stopPropagation()}>
      <div className="cb-command-search"><Search size={20}/><input ref={input} value={query} aria-label="Search pages, employees and assets" placeholder="Search or run a command…" autoComplete="off" onChange={e=>{setQuery(e.target.value);setActive(0);}} onKeyDown={e=>{if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();if(matches.length)setActive((index+(e.key==='ArrowDown'?1:-1)+matches.length)%matches.length);}else if(e.key==='Enter'){e.preventDefault();choose(matches[index]);}}}/><button type="button" onClick={()=>{ref.current?.close();p.onClose();}} aria-label="Close search"><kbd>Esc</kbd></button></div>
      <div className="cb-command-results" aria-label="Search results">
        {!matches.length&&<p className="cb-command-empty">No matching pages, people or equipment.</p>}
        {matches.map((entry,i)=><div key={entry.id}>{(i===0||matches[i-1].group!==entry.group)&&<p className="cb-command-group">{entry.group}</p>}<button type="button" className="cb-command-entry" data-active={i===index} onPointerMove={()=>setActive(i)} onClick={()=>choose(entry)}><entry.icon size={18}/><span><strong>{entry.label}</strong>{entry.detail&&<small>{entry.detail}</small>}</span><ArrowUpRight size={15}/></button></div>)}
      </div>
      <footer><span><kbd>↑</kbd> <kbd>↓</kbd> Navigate</span><span><kbd>Enter</kbd> Open</span><span><kbd>Esc</kbd> Close</span></footer>
    </div>
  </dialog>;
}
