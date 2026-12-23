import { RollingNumber } from "./MotionExtras";
import { useMemo, useState, useEffect, type ReactNode } from 'react';
import { ArrowUpRight, ArrowRight, CalendarDays, Plus, Users, AlertCircle, Clock, Wallet } from 'lucide-react';
import type { CompanyAsset, LeaveRequest, AssetIssue, TeamMember } from '../types';
import type { HolidayOverrides } from '../data/burmeseHolidays';
import Celebrations from './Celebrations';
import { dateKey, overviewData, officeAbsenceEndLabel, type OfficeDay } from '../workspaceOverview';

type Props = {members:TeamMember[]; user:{name:string;email:string}; isAdmin:boolean; isLive:boolean; requests:LeaveRequest[]; assets:CompanyAsset[]; issues:AssetIssue[]; loadingLeaves:boolean; loadingAssets:boolean; loadingIssues:boolean; assetError:string|null; issueError:string|null; holidaysReady:boolean; holidayOverrides:HolidayOverrides; onLeave:(section:'summary'|'history'|'calendar'|'balances',request?:boolean,requestId?:string,historyStatus?:'Pending'|'Approved',personalType?:string)=>void; onAssets:()=>void; onEmployees:()=>void; onAsset:(id:string)=>void; onIssue:(id:string)=>void;};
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
  const [now,setNow]=useState(()=>new Date());
  useEffect(()=>{const timer=window.setInterval(()=>setNow(new Date()),30000);return ()=>window.clearInterval(timer);},[]);
  const hour=Number(new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Yangon',hour:'2-digit',hourCycle:'h23'}).format(now));
  const greeting=hour<12?'Good morning':hour<18?'Good afternoon':'Good evening';
  const nextHoliday=data.holidays[0];
  const untilHoliday=nextHoliday?Math.round((Date.parse(nextHoliday.dateStr)-Date.parse(today))/86400000):null;
  const recent=p.requests.filter(r=>r.requestorEmail?.toLowerCase()===p.user.email.toLowerCase() && r.status==='Approved').slice().sort((a,b)=>b.startDate.localeCompare(a.startDate)).slice(0,3);
  const scheduled=p.isAdmin?data.teamUpcoming:data.upcoming;
  const leaveReady=!p.loadingLeaves && p.isLive;
  const dateLabel=new Date(today+'T00:00:00').toLocaleDateString('en-GB',{weekday:'long',day:'numeric',month:'long',year:'numeric'});
  return <div className="cb-page cb-overview">
    <div className="cb-overview-intro cb-page-heading"><div><p className="cb-overview-date">{dateLabel}</p><h1>{greeting}, {p.user.name.split(' ')[0]} <span aria-hidden="true">👋</span></h1><p>Here’s what’s happening at CodeByte today.</p><p className="cb3-clock"><Clock size={14}/> {now.toLocaleTimeString("en-GB",{timeZone:"Asia/Yangon",hour:"2-digit",minute:"2-digit"})} · Myanmar time</p></div><button type="button" className="cb-overview-action cb-primary" onClick={()=>p.onLeave('summary',true)}><Plus size={17}/> Request leave</button></div>
    {!p.isLive && <div className="cb-overview-warning" role="status"><AlertCircle size={16}/> Connection unavailable. Information may be cached or incomplete.</div>}
    <div className="cb-overview-metrics">
      <button type="button" onClick={()=>p.onLeave('calendar')}><span>Out of office today</span><strong><RollingNumber value={leaveReady && p.holidaysReady?data.outOfOffice.length:'—'}/></strong><small>{leaveReady && p.holidaysReady ? `Tomorrow: ${data.tomorrowOffice.closedReason?'closed':`${data.tomorrowOffice.absences.length} on leave`}` : 'Team calendar'} <ArrowUpRight size={13}/></small></button>
      <button type="button" onClick={()=>p.onLeave('calendar')}><span>{p.isAdmin?'Team scheduled leave':'My scheduled leave'}</span><strong><RollingNumber value={leaveReady?scheduled.length:'—'}/></strong><small>Today onward <ArrowUpRight size={13}/></small></button>
      <button type="button" onClick={()=>p.onLeave('calendar')}><span><CalendarDays size={15}/> Next holiday</span><strong>{p.holidaysReady&&nextHoliday?pretty(nextHoliday.dateStr):'—'}</strong><small>{p.holidaysReady&&nextHoliday?`${nextHoliday.holiday.nameEn} · ${untilHoliday===0?'Today':`${untilHoliday} days`}`:'Shared holiday calendar'} <ArrowUpRight size={13}/></small></button>
    </div>
    <section className="cb-overview-section cb31-balance-section"><header><div><h2>My leave balance</h2><p className="cb-overview-note">Your personal leave entitlement · {today.slice(0,4)}</p></div><button onClick={()=>p.onLeave('history',false,undefined,undefined,'all')}>View leave history <ArrowRight size={14}/></button></header>
      {!leaveReady||!p.holidaysReady?<Empty>Waiting for the shared leave calendar and records…</Empty>:<div className="cb31-balance-grid">{data.balances.map(b=>{const remaining=Math.max(0,b.limit-b.used);const ratio=Math.min(1,remaining/b.limit);const tone=remaining===0?'empty':ratio<=.25?'low':b.name.toLowerCase();const label=b.name==='Casual'?'Casual & urgent leave':`${b.name} leave`;return <button type="button" key={b.name} className={`cb31-balance-card cb31-${tone}`} onClick={()=>p.onLeave('history',false,undefined,undefined,b.name==='Casual'?'Casual & Urgent':`${b.name} Leave`)} aria-label={`${label}: ${remaining} days remaining. View personal history`}><span className="cb31-balance-title">{label}<ArrowUpRight size={15}/></span><div className="cb31-ring"><svg viewBox="0 0 120 120" aria-hidden="true"><circle className="cb31-track" cx="60" cy="60" r="49"/><circle className="cb31-fill" cx="60" cy="60" r="49" pathLength="100" strokeDasharray={`${ratio*100} 100`} transform="rotate(-90 60 60)"/></svg><div className="cb31-ring-label"><strong><RollingNumber value={remaining} animateOnMount precision={1}/></strong><small>days remaining</small></div></div><span className="cb31-balance-meta"><span>{b.used} used</span><span>{b.limit} allocated</span></span><small>{Math.round(ratio*100)}% available{remaining===0?' · Exhausted':ratio<=.25?' · Low balance':''}</small></button>;})}</div>}
    </section>
    <section className="cb-overview-section cb-office-section"><header><div className="cb-office-title"><Users size={20} aria-hidden="true"/><div><h2>Out of office: today and tomorrow</h2><p>Quick check on team members who are out of office today and tomorrow.</p></div></div><button type="button" onClick={()=>p.onLeave('calendar')}>Calendar <ArrowRight size={14}/></button></header>
      {!leaveReady||!p.holidaysReady?<Empty>Waiting for the shared calendar and leave records…</Empty>:<div className="cb-office-days"><OfficeDayList label="Today's Absentees" day={data.todayOffice} tone="today"/><OfficeDayList label="Tomorrow's Absentees" day={data.tomorrowOffice} tone="tomorrow"/>{data.nextOffice&&<OfficeDayList label="Next working day" day={data.nextOffice} tone="next"/>}</div>}
    </section>
    <Celebrations today={today} email={p.user.email} members={p.members} isLive={p.isLive} isAdmin={p.isAdmin} onEmployees={p.onEmployees}/>
    <div className="cb-overview-columns">
      <div className="cb-overview-column">
        <section className="cb-overview-section"><header><h2>My upcoming leave</h2><button onClick={()=>p.onLeave('history',false,undefined,undefined,'all')}>View history <ArrowRight size={14}/></button></header>
          {!leaveReady?<Empty>Waiting for leave records…</Empty>:data.upcoming.length===0?<Empty>No scheduled leave.</Empty>:data.upcoming.slice(0,6).map(r=><button className="cb-overview-row" key={r.id} onClick={()=>p.onLeave('history',false,r.id)}><div><strong>{r.leaveType}</strong><small>Recorded</small></div><span>{dateRange(r)}</span><ArrowUpRight size={15}/></button>)}
        </section>
        <section className="cb-overview-section"><header><h2>Recent activity · my leave</h2><button onClick={()=>p.onLeave('history',false,undefined,undefined,'all')}>History <ArrowRight size={14}/></button></header>{!leaveReady?<Empty>Loading leave records…</Empty>:recent.length===0?<Empty>No recorded leave.</Empty>:recent.map(r=><button key={r.id} className="cb-overview-row" onClick={()=>p.onLeave('history',false,r.id)}><div><strong>{r.leaveType}</strong><small>Recorded · {r.dayType||'Full Day'}</small></div><span>{dateRange(r)}</span><ArrowUpRight size={15}/></button>)}</section>
      </div>
      <div className="cb-overview-column">
        <section className="cb-overview-section"><header><h2>Upcoming holidays</h2><button onClick={()=>p.onLeave('calendar')}>Calendar <ArrowRight size={14}/></button></header>{!p.holidaysReady?<Empty>Synchronizing shared holidays…</Empty>:data.holidays.length===0?<Empty>No holidays in the next 90 days.</Empty>:data.holidays.slice(0,5).map(({dateStr,holiday})=><div key={dateStr} className="cb-overview-row"><CalendarDays size={17}/><div><strong>{holiday.nameEn}</strong><small>{holiday.nameMm}</small></div><span>{pretty(dateStr)}</span></div>)}</section>
        <section className="cb-overview-section"><header><h2>Quick actions</h2></header><div className="cb3-actions"><button onClick={()=>p.onLeave('summary',true)}><Plus size={18}/> Request leave</button><button onClick={()=>p.onLeave('calendar')}><CalendarDays size={18}/> Team calendar</button><button onClick={()=>p.onLeave('balances')}><Wallet size={18}/> My balances</button></div></section>
        <button className="cb-overview-directory" onClick={p.onEmployees}><Users size={20}/><div><strong>Employee directory</strong><small>Browse teams and cohorts</small></div><ArrowRight size={16}/></button>
      </div>
    </div>
  </div>;
}
