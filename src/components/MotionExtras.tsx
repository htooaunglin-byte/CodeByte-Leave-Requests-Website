import { useEffect, useRef, useState } from 'react';

export function RollingNumber({value,animateOnMount=false,precision=0}:{value:number|string;animateOnMount?:boolean;precision?:number}) {
  const [shown,setShown]=useState(animateOnMount && typeof value==='number'?0:value);
  const previous=useRef(animateOnMount && typeof value==='number'?0:value);
  useEffect(()=>{
    const from=previous.current;
    if(typeof value!=='number'||typeof from!=='number'||matchMedia('(prefers-reduced-motion: reduce)').matches){previous.current=value;setShown(value);return;}
    let frame=0;const start=performance.now();
    const tick=(now:number)=>{const t=Math.min(1,(now-start)/650);const next=Number((from+(value-from)*(1-Math.pow(1-t,3))).toFixed(precision));previous.current=next;setShown(next);if(t<1)frame=requestAnimationFrame(tick);};
    frame=requestAnimationFrame(tick);return ()=>cancelAnimationFrame(frame);
  },[value,precision]);
  return <span aria-label={String(value)} className="cb-motion-number"><span key={String(value)} className="cb-number-digit">{shown}</span></span>;
}

export function HoldConfirm({onConfirm,busy}:{onConfirm:()=>void;busy:boolean}) {
  const [holding,setHolding]=useState(false);
  const [keyboardConfirm,setKeyboardConfirm]=useState(false);
  const timer=useRef<ReturnType<typeof setTimeout>|null>(null);
  const locked=useRef(false);
  const stop=()=>{if(timer.current!==null)clearTimeout(timer.current);timer.current=null;setHolding(false);};
  useEffect(()=>()=>{if(timer.current!==null)clearTimeout(timer.current);},[]);
  useEffect(()=>{if(!busy)locked.current=false;},[busy]);
  const confirm=()=>{if(locked.current||busy)return;locked.current=true;stop();setKeyboardConfirm(false);onConfirm();};
  return <button type="button" disabled={busy} className="cb-hold-confirm px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-lg text-xs font-semibold disabled:opacity-50" data-holding={holding} data-busy={busy}
    onPointerDown={e=>{if(e.button!==0||busy||locked.current)return;stop();setKeyboardConfirm(false);setHolding(true);timer.current=setTimeout(confirm,1500);}}
    onPointerUp={stop} onPointerLeave={stop} onPointerCancel={stop} onBlur={()=>{stop();setKeyboardConfirm(false);}}
    onClick={e=>{if(e.detail===0&&!busy){if(keyboardConfirm)confirm();else setKeyboardConfirm(true);}}}>
    <span>{busy?'Deleting…':keyboardConfirm?'Activate again to delete':'Hold to delete (1.5s)'}</span>
  </button>;
}
