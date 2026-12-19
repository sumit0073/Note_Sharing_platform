"use client";
import { useState } from "react";
type Ticket = {id:string;subject:string;message:string;status:string;reply:string|null;user?:{name:string}};
export default function Tickets({initialTickets,staff=false}:{initialTickets:Ticket[];staff?:boolean}) {
 const [tickets,setTickets]=useState(initialTickets);const [error,setError]=useState("");const [pending,setPending]=useState(false);
 const endpoint=staff?"/api/admin/support":"/api/support";
 async function send(event:React.FormEvent<HTMLFormElement>,id?:string) {
  event.preventDefault();const form=event.currentTarget;setPending(true);setError("");
  try {const data=new FormData(form);
  const response=await fetch(endpoint,{method:staff?"PATCH":"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(staff?{id,reply:data.get("reply")}:{subject:data.get("subject"),message:data.get("message")})});
  const result=await response.json();if(!response.ok){setError(result.error??"Request failed");return;}
  form.reset();const fresh=await fetch(endpoint);const values=await fresh.json();if(fresh.ok)setTickets(values.data??[]);
  }catch{setError("Unable to complete request. Try again.");}finally{setPending(false);}
 }
 return <section><h1 className="font-serif text-3xl">{staff?"User queries and issues":"Your support requests"}</h1>
 {error&&<p role="alert" className="mt-3 text-terracotta">{error}</p>}
 {!staff&&<form className="mt-6 space-y-3 rounded-xl border border-line bg-paper p-4" onSubmit={e=>send(e)}>
 <label className="block text-sm">Subject<input required name="subject" minLength={4} maxLength={120} className="mt-1 block w-full rounded-lg border border-line bg-paper p-2"/></label>
 <label className="block text-sm">Describe your question or issue<textarea required name="message" minLength={10} maxLength={2000} rows={4} className="mt-1 block w-full rounded-lg border border-line bg-paper p-2"/></label>
 <button disabled={pending} className="rounded-full bg-forest px-4 py-2 text-white">Submit request</button></form>}
 <div className="mt-6 space-y-4">{tickets.length===0&&<p className="text-muted">No support requests yet.</p>}{tickets.map(t=><article key={t.id} className="rounded-xl border border-line bg-paper p-4"><p className="font-medium">{t.subject}</p><p className="text-xs text-muted">{t.status}{staff&&t.user?` · ${t.user.name}`:""}</p><p className="mt-2 whitespace-pre-wrap break-words">{t.message}</p>
 {t.reply&&<p className="mt-3 rounded-lg bg-leaf p-3 whitespace-pre-wrap break-words">Reply: {t.reply}</p>}
 {staff&&t.status==="OPEN"&&<form className="mt-3 space-y-2" onSubmit={e=>send(e,t.id)}><label className="block text-sm">Reply<textarea required name="reply" minLength={2} maxLength={2000} rows={3} className="mt-1 block w-full rounded-lg border border-line bg-paper p-2"/></label><button disabled={pending} className="rounded-full bg-forest px-4 py-2 text-white">Reply and resolve</button></form>}</article>)}</div></section>;
}
