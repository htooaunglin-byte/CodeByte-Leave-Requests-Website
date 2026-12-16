import {useEffect, useMemo, useState} from 'react';
import {Cake, Gift, Sparkles, Award, RefreshCw, ArrowRight} from 'lucide-react';
import {auth} from '../firebase';
import {upcomingAnniversaries, compareEvents, type CelebrationEvent} from '../celebrations.mjs';
import type {TeamMember} from '../types';

type State = {status:'loading'|'ok'|'not-configured'|'unavailable'; events:CelebrationEvent[]; forEmail:string; date:string};
const dateLabel=(date:string)=>new Date(`${date}T00:00:00Z`).toLocaleDateString('en-GB',{day:'numeric',month:'short',timeZone:'UTC'});
const daysLabel=(days:number)=>days===0?'Today':days===1?'Tomorrow':`In ${days} days`;
const fresh=(email:string,date:string):State=>({status:'loading',events:[],forEmail:email,date});
function EventRow({event}:{event:CelebrationEvent}) {
  const birthday=event.kind==='birthday';
  return <li className={`cb-celebration-row ${birthday?'cb-celebration-birthday':'cb-celebration-anniversary'}`}>
    <span className="cb-celebration-date"><strong>{event.date.slice(-2).replace(/^0/,'')}</strong><span>{dateLabel(event.date).split(' ').slice(1).join(' ')}</span></span>
    <div className="cb-celebration-person"><strong>{event.name}</strong><span>{birthday?'Birthday':`${event.years} ${event.years===1?'year':'years'} at CodeByte`}</span></div>
    <span className="cb-celebration-countdown">{daysLabel(event.daysAway)}</span>
  </li>;
}
export default function Celebrations({today,email,members,isLive,isAdmin,onEmployees}:{today:string;email:string;members:TeamMember[];isLive:boolean;isAdmin:boolean;onEmployees:()=>void}) {
  const [state,setState]=useState<State>(()=>fresh(email,today));
  const [refresh,setRefresh]=useState(0);
  useEffect(()=>{
    const controller=new AbortController();
    let request:AbortController|null=null;
    let inFlight=false;
    const load=async()=>{
      if(controller.signal.aborted || inFlight) return;
      inFlight=true;
      request=new AbortController();
      const cancel=()=>request?.abort();
      controller.signal.addEventListener('abort',cancel,{once:true});
      const timeout=window.setTimeout(cancel,24000);
      try {
        const user=auth?.currentUser;
        if(!user || user.email?.trim().toLowerCase()!==email.trim().toLowerCase()) throw new Error('Authentication required');
        const token=await user.getIdToken();
        if(controller.signal.aborted || request.signal.aborted) return;
        const response=await fetch('/api/celebrations',{headers:{Authorization:`Bearer ${token}`,Accept:'application/json'},cache:'no-store',signal:request.signal});
        const data=await response.json();
        if(controller.signal.aborted) return;
        if(response.ok && data.status==='ok' && data.today===today && Array.isArray(data.events)) {
          setState({status:'ok',events:data.events,forEmail:email,date:today});
        } else setState({status:data.status==='not-configured'?'not-configured':'unavailable',events:[],forEmail:email,date:today});
      } catch {
        if(!controller.signal.aborted) setState({status:'unavailable',events:[],forEmail:email,date:today});
      } finally {window.clearTimeout(timeout);controller.signal.removeEventListener('abort',cancel);inFlight=false;}
    };
    setState(fresh(email,today));
    if(!isLive) {setState({status:'unavailable',events:[],forEmail:email,date:today});return ()=>controller.abort();}
    void load();
    const timer=window.setInterval(()=>void load(),300000);
    return ()=>{controller.abort();window.clearInterval(timer);};
  },[email,today,refresh,isLive]);
  const current=state.forEmail===email&&state.date===today?state:fresh(email,today);
  const anniversaries=useMemo(()=>isLive?upcomingAnniversaries(members,today):[],[members,today,isLive]);
  const birthdays=current.status==='ok'&&isLive?current.events:[];
  const happeningToday=[...birthdays,...anniversaries].filter(event=>event.daysAway===0).sort(compareEvents);
  const futureBirthdays=birthdays.filter(event=>event.daysAway>0);
  const futureAnniversaries=anniversaries.filter(event=>event.daysAway>0);
  const hasAnniversaryDates=members.some(m=>m.status!=='Deactivated'&&!!m.employmentStartDate);
  return <section className="cb-overview-section cb-celebrations" aria-labelledby="cb-celebrations-heading">
    <header className="cb-celebrations-header">
      <div className="cb-celebrations-heading"><span className="cb-celebrations-icon"><Gift size={21} strokeWidth={1.8}/></span><div><h2 id="cb-celebrations-heading">Team celebrations</h2><p>Birthdays &amp; work anniversaries · Next 30 days</p></div></div>
      <button type="button" className="cb-celebrations-refresh" onClick={()=>setRefresh(v=>v+1)} disabled={current.status==='loading'||!isLive} aria-label="Refresh celebrations" title="Refresh celebrations"><RefreshCw size={15}/><span>Refresh</span></button>
    </header>
    {happeningToday.length>0&&<div className="cb-celebration-today" aria-label="Celebrations today">
      <div className="cb-celebration-today-decor" aria-hidden="true"><Sparkles size={30}/><i/><i/><i/><i/><i/><i/></div>
      <div className="cb-celebration-today-heading"><Sparkles size={16}/> Celebrating today!</div>
      <div className="cb-celebration-today-grid">{happeningToday.map(event=><div key={event.id} className="cb-celebration-greeting"><span className="cb-celebration-greeting-icon">{event.kind==='birthday'?<Cake size={24}/>:<Award size={24}/>}</span><div><p>{event.kind==='birthday'?'Happy birthday!':`Happy ${event.years}-year work anniversary!`}</p><strong>{event.name}</strong></div></div>)}</div>
    </div>}
    <div className="cb-celebrations-columns">
      <div className="cb-celebration-column"><h3><Cake size={16}/> Upcoming birthdays {current.status==='ok'&&<span>{futureBirthdays.length}</span>}</h3>
        {current.status==='loading'?<p className="cb-celebration-empty" role="status">Connecting to birthday roster…</p>:current.status==='not-configured'?<p className="cb-celebration-empty" role="status">{isAdmin?'Birthday roster connection needs to be configured in Vercel.':'Birthday calendar is not connected yet.'}</p>:current.status==='unavailable'?<p className="cb-celebration-empty" role="status">Birthday calendar is temporarily unavailable.</p>:futureBirthdays.length===0?<p className="cb-celebration-empty">No upcoming birthdays in the next 30 days.</p>:<ul className="cb-celebration-list">{futureBirthdays.map(event=><EventRow key={event.id} event={event}/>)}</ul>}
      </div>
      <div className="cb-celebration-column cb-celebration-work"><h3><Award size={16}/> Work anniversaries <span>{futureAnniversaries.length}</span></h3>
        {!isLive?<p className="cb-celebration-empty">Waiting for the shared employee directory.</p>:futureAnniversaries.length?<ul className="cb-celebration-list">{futureAnniversaries.map(event=><EventRow key={event.id} event={event}/>)}</ul>:<p className="cb-celebration-empty">{hasAnniversaryDates?'No upcoming work anniversaries in the next 30 days.':'Work anniversaries will appear when employment start dates are added.'}</p>}
        {isAdmin&&<button type="button" className="cb-celebration-manage" onClick={onEmployees}>Manage start dates in Employees <ArrowRight size={13}/></button>}
      </div>
    </div>
  </section>;
}
