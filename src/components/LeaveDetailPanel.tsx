import {useEffect,useRef} from 'react';
import {X,Paperclip,Edit2} from 'lucide-react';
import type {LeaveRequest} from '../types';
import {formatWithDayOfWeek} from '../types';
export default function LeaveDetailPanel({request,days,isAdmin,calendarReady,onClose,onEdit}:{request:LeaveRequest;days:number;isAdmin:boolean;calendarReady:boolean;onClose:()=>void;onEdit:()=>void}) {
 const ref=useRef<HTMLDialogElement>(null);
 useEffect(()=>{const dialog=ref.current;if(!dialog)return;dialog.showModal();return ()=>{if(dialog.open)dialog.close();};},[]);
 const close=()=>{ref.current?.close();onClose();};
 return <dialog ref={ref} className="cb-leave-detail" aria-label="Leave request details" onCancel={e=>{e.preventDefault();close();}} onClick={e=>{if(e.target===e.currentTarget)close();}}>
   <div className="cb-leave-detail-inner" onClick={e=>e.stopPropagation()}>
     <header><div><p>Leave request</p><h2>{request.requestorName}</h2></div><button type="button" aria-label="Close details" onClick={close}><X size={20}/></button></header>
     <div className="cb-leave-detail-content"><dl><div><dt>Status</dt><dd><span className={`cb-request-status cb-request-${request.status.toLowerCase()}`}>{request.status}</span></dd></div><div><dt>Leave type</dt><dd>{request.leaveType}</dd></div><div><dt>From</dt><dd>{formatWithDayOfWeek(request.startDate)}</dd></div><div><dt>To</dt><dd>{formatWithDayOfWeek(request.endDate)}</dd></div><div><dt>Day type</dt><dd>{request.dayType||'Full Day'}</dd></div><div><dt>Working days</dt><dd>{calendarReady?days:'Calendar syncing'}</dd></div></dl>
       <section><h3>Reason / notes</h3><p className="whitespace-pre-wrap">{request.reason||'No notes provided.'}</p></section>
       {!!request.attachments?.length&&<section><h3>Attachments</h3>{request.attachments.map((att,i)=><a key={i} href={att.url} download={att.name} target="_blank" rel="noopener noreferrer"><Paperclip size={16}/>{att.name}</a>)}</section>}
     </div>
     <footer><button type="button" className="cb-overview-action" onClick={close}>Close</button>{isAdmin&&<button type="button" className="cb-primary cb-overview-action" onClick={()=>{close();onEdit();}}><Edit2 size={16}/> Edit form</button>}</footer>
   </div>
 </dialog>;
}
