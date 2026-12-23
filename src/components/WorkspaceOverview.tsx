import { RollingNumber } from "./MotionExtras";
import { useMemo, useState, useEffect, type ReactNode } from 'react';
import { ArrowUpRight, ArrowRight, CalendarDays, Plus, Laptop, Users, AlertCircle } from 'lucide-react';
import type { CompanyAsset, LeaveRequest, AssetIssue, TeamMember } from '../types';
import type { HolidayOverrides } from '../data/burmeseHolidays';
import Celebrations from './Celebrations';
import { dateKey, overviewData, workspaceAssets, officeAbsenceEndLabel, type OfficeDay } from '../workspaceOverview';

type Props = {members:TeamMember[]; user:{name:string;email:string}; isAdmin:boolean; isLive:boolean; requests:LeaveRequest[]; assets:CompanyAsset[]; issues:AssetIssue[]; loadingLeaves:boolean; loadingAssets:boolean; loadingIssues:boolean; assetError:string|null; issueError:string|null; holidaysReady:boolean; holidayOverrides:HolidayOverrides; onLeave:(section:'summary'|'history'|'calendar'|'balances',request?:boolean,requestId?:string,historyStatus?:'Pending'|'Approved')=>void; onAssets:()=>void; onEmployees:()=>void; onAsset:(id:string)=>void; onIssue:(id:string)=>void;};
const pretty = (d:string) => new Date(d+'T00:00:00').toLocaleDateString('en-GB',{day:'numeric',month:'short'});
const dateRange = (r:LeaveRequest) => r.startDate===r.endDate ? pretty(r.startDate) : `${pretty(r.startDate)} – ${pretty(r.endDate)}`;
function Empty({children}:{children:ReactNode}) { return <p className="cb-overview-empty">{children}</p>; }
const officeLeaveColors: Record<LeaveRequest['leaveType'], string> = {
  'Annual Leave': 'annual', 'Casual Leave': 'casual', 'Medical Leave': 'medical',
  'Urgent Leave': 'urgent', 'Unpaid Leave': 'unpaid',
};
function OfficeDayList({label, day, tone}:{label:string; day:OfficeDay; tone:'today'|'tomorrow'|'next'}) {
  const dateLabel = new Date(`${day.date}T00:00:00Z`).toLocaleDateString('en-US',{weekday:'long',month:'short',day:'numeric',year:'numeric',timeZone:'UTC'});
  return <div className={`cb-office-day cb-office-${tone}`}>
    <div className="cb-office-day-heading">
      <div className="cb-office-heading-label"><span className="cb-office-dot" aria-hidden="true"/><h3>{label}</h3><span className="cb-office-count" aria-label={`${day.absences.length} people out of office`}>{day.closedReason ? 'Closed' : day.absences.length}</span></div>
      <time className="cb-office-date" dateTime={day.date}>{dateLabel}</time>
    </div>
    {day.closedReason?<p className="cb-office-message cb-office-closed">{day.closedReason}</p>:day.absences.length===0?<p className="cb-office-message">No scheduled absences.</p>:<ul className="cb-office-people" aria-label={`${label} — scheduled absences`}>
      {day.absences.map(person=>{
        const until = officeAbsenceEndLabel(person, day.date);
        const initials = (person.key.includes('@') ? person.key.split('@')[0] : person.requestorName).slice(0,2).toUpperCase();
        return <li key={person.key} className="cb-office-person">
          <span className="cb-office-avatar" aria-hidden="true">{initials}</span>
          <div className="cb-office-person-body"><strong>{person.requestorName}</strong>
            <div className="cb-office-person-meta">
              {person.leavePeriods.map(period=><span key={period.leaveType} className={`cb-office-leave-type cb-office-type-${officeLeaveColors[period.leaveType] || 'other'}`} aria-label={`${period.leaveType}, ${period.dayType==='AM'?'Morning (AM)':period.dayType==='PM'?'Afternoon (PM)':'Full day'}`}>{period.leaveType}{period.dayType==='Full Day'?'':` (${period.dayType})`}</span>)}
              {until&&<time className="cb-office-until" dateTime={person.multiDayEndDate!}>{until}</time>}
            </div>
          </div>
        </li>;
      })}
    </ul>}
  </div>;
}
export default function WorkspaceOverview(p:Props) {
  const [today,setToday] = useState(()=>dateKey(new Date()));
  useEffect(()=>{const timer=window.setInterval(()=>setToday(dateKey(new Date())),60000);return ()=>window.clearInterval(timer);},[]);
  const data=useMemo(()=>overviewData(p.requests,p.user.email,p.holidayOverrides,today),[p.requests,p.user.email,p.holidayOverrides,today]);
  const inventory=workspaceAssets(p.assets,p.isAdmin,p.user.email);
  const myAssets=workspaceAssets(p.assets,false,p.user.email);
  const openIssues=p.issues.filter(i=>i.status!=='Resolved' && (p.isAdmin || i.reporterEmail.toLowerCase()===p.user.email.toLowerCase()));
  const scheduled=p.isAdmin?data.teamUpcoming:data.upcoming;
  const leaveReady=!p.loadingLeaves && p.isLive;
  const dateLabel=new Date(today+'T00:00:00').toLocaleDateString('en-GB',{weekday:'long',day:'numeric',month:'long',year:'numeric'});
  return <div className="cb-page cb-overview">
    <div className="cb-overview-intro cb-page-heading"><div><p className="cb-overview-date">{dateLabel}</p><h1>Welcome, {p.user.name.split(' ')[0]}</h1><p>Your workspace at a glance.</p></div><button type="button" className="cb-overview-action cb-primary" onClick={()=>p.onLeave('summary',true)}><Plus size={17}/> Request leave</button></div>
    {!p.isLive && <div className="cb-overview-warning" role="status"><AlertCircle size={16}/> Connection unavailable. Information may be cached or incomplete.</div>}
    <div className="cb-overview-metrics">
      <button type="button" onClick={()=>p.onLeave('calendar')}><span>Out of office today</span><strong><RollingNumber value={leaveReady && p.holidaysReady?data.outOfOffice.length:'—'}/></strong><small>{leaveReady && p.holidaysReady ? `Tomorrow: ${data.tomorrowOffice.closedReason?'closed':`${data.tomorrowOffice.absences.length} on leave`}` : 'Team calendar'} <ArrowUpRight size={13}/></small></button>
      <button type="button" onClick={()=>p.onLeave('calendar')}><span>{p.isAdmin?'Team scheduled leave':'My scheduled leave'}</span><strong><RollingNumber value={leaveReady?scheduled.length:'—'}/></strong><small>Today onward <ArrowUpRight size={13}/></small></button>
      <button type="button" onClick={p.onAssets}><span>{p.isAdmin?'Company assets':'My equipment'}</span><strong><RollingNumber value={p.loadingAssets||p.assetError?'—':inventory.length}/></strong><small>{p.isAdmin?'Inventory':'Assigned equipment'} <ArrowUpRight size={13}/></small></button>
      <button type="button" onClick={()=>openIssues[0]?p.onIssue(openIssues[0].id):p.onAssets()}><span>Open equipment issues</span><strong><RollingNumber value={p.loadingIssues||p.issueError?'—':openIssues.length}/></strong><small>Equipment reports <ArrowUpRight size={13}/></small></button>
    </div>
    <section className="cb-overview-section cb-office-section"><header><div className="cb-office-title"><Users size={20} aria-hidden="true"/><div><h2>Out of office: today and tomorrow</h2><p>Quick check on team members who are out of office today and tomorrow.</p></div></div><button type="button" onClick={()=>p.onLeave('calendar')}>Calendar <ArrowRight size={14}/></button></header>
      {!leaveReady||!p.holidaysReady?<Empty>Waiting for the shared calendar and leave records…</Empty>:<div className="cb-office-days"><OfficeDayList label="Today's Absentees" day={data.todayOffice} tone="today"/><OfficeDayList label="Tomorrow's Absentees" day={data.tomorrowOffice} tone="tomorrow"/>{data.nextOffice&&<OfficeDayList label="Next working day" day={data.nextOffice} tone="next"/>}</div>}
    </section>
    <Celebrations today={today} email={p.user.email} members={p.members} isLive={p.isLive} isAdmin={p.isAdmin} onEmployees={p.onEmployees}/>
    <div className="cb-overview-columns">
      <div className="cb-overview-column">
        <section className="cb-overview-section"><header><h2>{p.isAdmin?'Team scheduled leave':'My scheduled leave'}</h2><button onClick={()=>p.onLeave('history',false,undefined,'Approved')}>View history <ArrowRight size={14}/></button></header>
          {!leaveReady?<Empty>Waiting for leave records…</Empty>:scheduled.length===0?<Empty>No scheduled leave.</Empty>:scheduled.slice(0,6).map(r=><button className="cb-overview-row" key={r.id} onClick={()=>p.onLeave('history',false,r.id)}><div><strong>{p.isAdmin?r.requestorName:r.leaveType}</strong><small>{p.isAdmin?r.leaveType:'Recorded'}</small></div><span>{dateRange(r)}</span><ArrowUpRight size={15}/></button>)}
        </section>
        <section className="cb-overview-section"><header><h2>My leave balances</h2><button onClick={()=>p.onLeave('balances')}>Details <ArrowRight size={14}/></button></header>
          {!leaveReady||!p.holidaysReady?<Empty>Waiting for the shared leave calendar and records…</Empty>:<><div className="cb-overview-balances">{data.balances.map(b=><div key={b.name}><span>{b.name}</span><strong>{Math.max(0,b.limit-b.used)}<small> / {b.limit} days</small></strong><div className="cb-overview-progress"><i style={{width:`${Math.min(100,Math.max(0,b.used/b.limit*100))}%`}}/></div></div>)}</div><p className="cb-overview-note">Leave is recorded automatically when submitted.{data.myPending.length>0?' Balances also include existing records marked Pending.':''}</p></>}
        </section>
        <section className="cb-overview-section"><header><h2>My equipment</h2><button onClick={p.onAssets}>View equipment <ArrowRight size={14}/></button></header>{p.loadingAssets||p.assetError?<Empty>{p.assetError||'Loading equipment…'}</Empty>:myAssets.length===0?<Empty>No equipment currently assigned.</Empty>:myAssets.slice(0,5).map(a=><button key={a.id} className="cb-overview-row" onClick={()=>p.onAsset(a.id)}><Laptop size={17}/><div><strong>{a.assetName}</strong><small>{a.assetCode}</small></div><span>{a.condition}</span><ArrowUpRight size={15}/></button>)}</section>
      </div>
      <div className="cb-overview-column">
        <section className="cb-overview-section"><header><h2>Upcoming holidays</h2><button onClick={()=>p.onLeave('calendar')}>Calendar <ArrowRight size={14}/></button></header>{!p.holidaysReady?<Empty>Synchronizing shared holidays…</Empty>:data.holidays.length===0?<Empty>No holidays in the next 90 days.</Empty>:data.holidays.slice(0,5).map(({dateStr,holiday})=><div key={dateStr} className="cb-overview-row"><CalendarDays size={17}/><div><strong>{holiday.nameEn}</strong><small>{holiday.nameMm}</small></div><span>{pretty(dateStr)}</span></div>)}</section>
        {p.isAdmin&&<section className="cb-overview-section"><header><h2>Equipment issues</h2><button onClick={p.onAssets}>Assets <ArrowRight size={14}/></button></header>{p.loadingIssues||p.issueError?<Empty>{p.issueError||'Loading reports…'}</Empty>:!openIssues.length?<Empty>No open reports.</Empty>:openIssues.slice(0,5).map(i=><button key={i.id} className="cb-overview-row" onClick={()=>p.onIssue(i.id)}><div><strong>{i.assetCode} · {i.assetName}</strong><small>{i.issueType}</small></div><span>{i.status}</span><ArrowUpRight size={15}/></button>)}</section>}
        <button className="cb-overview-directory" onClick={p.onEmployees}><Users size={20}/><div><strong>Employee directory</strong><small>Browse teams and cohorts</small></div><ArrowRight size={16}/></button>
      </div>
    </div>
  </div>;
}
