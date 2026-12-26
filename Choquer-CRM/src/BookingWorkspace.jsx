import React, {useState, useEffect} from "react";
import {CalendarDays, Users} from "lucide-react";
import {buildSearchIndex, searchLeads} from "../shared/search.mjs";
import LeadAvatar from "./LeadAvatar.jsx";
import "./style.css";
import "./booking-workspace.css";

const resources = ["C1","C2","C3","C4","C5","C6","intake"];
const machine = id => id === "intake" ? "Drop-off desk" : id === "C6" ? "6 · Staffed bay" : "Cabinet " + id.slice(1);
const service = kind => ({standard:"DIY cabinet",extended:"Extended clearance",dropoff:"Staffed drop-off"}[kind] || "Equipment block");
const hours = row => row.start.slice(11,16) + "–" + row.end.slice(11,16);
const today = () => new Intl.DateTimeFormat("en-CA",{timeZone:"America/Vancouver",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date());
const minutes = iso => Number(iso.slice(11,13))*60 + Number(iso.slice(14,16));
async function staff(password, route, data={}) {
  const response = await fetch("/api/staff/"+route,{method:"POST",headers:{"Content-Type":"application/json",Authorization:"Bearer "+password},body:JSON.stringify(data)});
  const result = await response.json();
  if (!response.ok) throw Error(result.error || "Unable to load bookings.");
  return result;
}

function DayGrid({rows, day, select}) {
  const active = rows.filter(row=>row.status!=="cancelled");
  const span = row=>[row.start.slice(0,10)<day?0:minutes(row.start),row.end.slice(0,10)>day?1440:minutes(row.end)];
  const spans = active.map(span);
  const first = Math.floor(Math.min(510,...spans.map(s=>s[0]))/30)*30;
  const last = Math.ceil(Math.max(990,...spans.map(s=>s[1]))/30)*30;
  const slots = Array.from({length:(last-first)/30},(_,i)=>first+i*30);
  return <div className="calendar-scroll"><div className="day-grid">
    <b>Pacific time</b>{resources.map(r=><b key={r}>{machine(r)}</b>)}
    <div>{slots.map(m=><div className="time-mark" key={m}>{String(Math.floor(m/60)).padStart(2,"0")}:{String(m%60).padStart(2,"0")}</div>)}</div>
    {resources.map(r=><div className="lane" key={r}>{active.filter(v=>v.resource===r).map(v=>{
      const [a,b]=span(v);
      return <button className={'appointment '+(v.kind?'':'block')} key={v.id} style={{top:(a-first)/30*48,height:Math.max(16,(b-a)/30*48-2)}} onClick={()=>select(v)}>{hours(v)}<br/>{v.name || "Blocked"}</button>
    })}</div>)}
  </div></div>
}

function RecordDetail({row,save,close}) {
  const [stage,setStage]=useState(row.lead_status), [note,setNote]=useState(row.lead_note);
  const m=row.metadata || {};
  return <section className="record"><button onClick={close}>← Close details</button><h2>{row.name || "Equipment block"}</h2><p>{service(row.kind)} · {machine(row.resource)} · {row.status}</p><p>{row.start.slice(0,10)} · {hours(row)}</p>
    {row.kind && <><p>{row.contact}</p><p>{row.item}</p>
    {row.kind==="dropoff" && <p>Requested pickup · {row.requested || "Flexible"}<br/>Confirmed pickup · {row.confirmed || "Pending"}</p>}
    <h3>Booking journey</h3><dl>{Object.entries({"Referring site":m.referrer,"Landing page":m.landing,"Pages visited":m.visited?.join(" → "),"Opened booking from":m.bookingFrom,"Submitted from":m.submission}).map(([k,v])=><React.Fragment key={k}><dt>{k}</dt><dd>{v || "Unavailable"}</dd></React.Fragment>)}</dl>
    <label>Lead stage <select value={stage} onChange={e=>setStage(e.target.value)}>{["new","contacted","closed"].map(k=><option key={k}>{k}</option>)}</select></label><label>Staff notes<textarea maxLength={4000} value={note} onChange={e=>setNote(e.target.value)}/></label><button className="primary" onClick={()=>save({id:row.id,stage,note,priorStage:row.lead_status,priorNote:row.lead_note})}>Save changes</button></>}
  </section>
}

export default function BookingWorkspace({calendar=false}) {
  const [password,key]=useState(""), [rows,setRows]=useState(null), [error,fail]=useState(""), [cal,setCal]=useState(calendar), [day,setDay]=useState(today), [grid,setGrid]=useState(true), [query,search]=useState(""), [active,select]=useState(null);
  async function refresh(){try{setRows(await staff(password,"leads"));fail("")}catch(e){fail(e.message)}}
  useEffect(()=>{const pop=()=>{setCal(location.pathname.includes("calendar"));select(null)};window.addEventListener("popstate",pop);return()=>window.removeEventListener("popstate",pop)},[]);
  const signedIn = rows !== null;
  useEffect(()=>{
    if(!signedIn) return;
    let current=true;
    const poll=async()=>{
      if(document.hidden) return;
      try { const latest=await staff(password,"leads"); if(current) setRows(latest); }
      catch(e){ if(current) fail(e.message); }
    };
    const timer=window.setInterval(poll,30000);
    window.addEventListener("focus",poll);
    return ()=>{current=false;clearInterval(timer);window.removeEventListener("focus",poll)};
  },[signedIn,password]);
  function view(value){setCal(value);select(null);history.pushState({}, "",value?"/crm/calendar/":"/crm/")}
  async function save(payload){try{await staff(password,"lead-update",payload);select(null);await refresh()}catch(e){fail(e.message)}}
  if(!rows)return <main className="booking-login"><form onSubmit={e=>{e.preventDefault();refresh()}}><h1>U-Blast CRM</h1><label>Staff password<input autoComplete="current-password" type="password" required value={password} onChange={e=>key(e.target.value)}/></label><button className="primary">Sign in</button><p role="alert">{error}</p></form></main>;
  const leads=rows.filter(r=>r.kind);
  const results=query.trim()?searchLeads(buildSearchIndex(leads.map(r=>({...r,email:r.contact,phone:r.contact,message:r.item,createdAt:r.start,source:machine(r.resource),notes:[r.lead_note,r.lead_status].join(" "),record:r}))),query).map(match=>match.record):leads;
  const dated=rows.filter(r=>r.start.slice(0,10)<=day && (r.end.slice(0,10)>day || (r.end.slice(0,10)===day && minutes(r.end)>0))).sort((a,b)=>a.start.localeCompare(b.start));
  const shown=cal?dated:results;
  return <main className="book-workspace"><header><strong>U-BLAST / CRM</strong><button onClick={()=>location.reload()}>Sign out</button></header>
    <nav><button aria-pressed={!cal} onClick={()=>view(false)}><Users size={16}/>Leads</button><button aria-pressed={cal} onClick={()=>view(true)}><CalendarDays size={16}/>Booking calendar</button><a href="/booking-staff/">Manage appointments ↗</a></nav>
    <h1>{cal?"Booking calendar":"Booking leads"}</h1><div className="controls">{cal?<><label>Shop date <input type="date" value={day} onChange={e=>setDay(e.target.value || today())}/></label><button onClick={()=>setDay(today())}>Today</button><button aria-pressed={grid} onClick={()=>setGrid(true)}>Grid</button><button aria-pressed={!grid} onClick={()=>setGrid(false)}>List</button></>:<input aria-label="Search leads" placeholder="Search leads or projects" value={query} onChange={e=>search(e.target.value)}/>}<button onClick={refresh}>Refresh</button></div>
    {error && <p role="alert">{error}</p>}
    {active && <RecordDetail key={active.id} row={active} save={save} close={()=>select(null)}/>}
    {cal && grid?<DayGrid rows={dated} day={day} select={select}/>:<div className="calendar-scroll"><table><thead><tr>{["Customer","Visit","Time (Pacific)","Machine","Booking status","Lead stage"].map(c=><th key={c}>{c}</th>)}</tr></thead><tbody>{shown.map(v=><tr key={v.id}><td><button onClick={()=>select(v)}>{v.kind && <LeadAvatar lead={v}/>} {v.name || "Equipment block"}</button></td><td data-label="Visit">{service(v.kind)}</td><td data-label="Pacific time">{v.start.slice(0,10)} · {hours(v)}</td><td data-label="Machine">{machine(v.resource)}</td><td data-label="Booking">{v.status}</td><td data-label="Lead stage">{v.kind?v.lead_status:"—"}</td></tr>)}</tbody></table>{!shown.length && <p>No {cal?"bookings on this date":"matching leads"}.</p>}</div>}
  </main>
}
