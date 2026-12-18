import { compareProviders } from './comparison.mjs';
// No user-provided records are accepted: writes always come from the fixed official-source proxy.
const service=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
const base=Deno.env.get('SUPABASE_URL');
const reply=(value,status=200)=>new Response(JSON.stringify(value),{status,headers:{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'}});
async function rpc(name,body={}){
 const response=await fetch(`${base}/rest/v1/rpc/${name}`,{method:'POST',headers:{apikey:service,Authorization:`Bearer ${service}`,'Content-Type':'application/json'},body:JSON.stringify(body),signal:AbortSignal.timeout(25000)});
 if(!response.ok)throw Error('DATABASE_UNAVAILABLE');return response.json();
}
async function page(source,page,snapshot){
 const response=await fetch('https://installer-list.vercel.app/api/update-directory',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({source,page,snapshot}),signal:AbortSignal.timeout(35000)});
 if(!response.ok)throw Error('SOURCE_UNAVAILABLE');
 const payload=await response.json();
 if(payload.source!==source||payload.page!==page||!Array.isArray(payload.data)||!Number.isInteger(payload.total)||payload.total<1||payload.total>10000||!Number.isInteger(payload.pages)||payload.pages<1||payload.pages>250)throw Error('INCOMPLETE_SOURCE');
 return payload;
}
async function completeSource(source){
 const first=await page(source,1);const batches=[first.data];let next=2;
 await Promise.all(Array.from({length:Math.min(3,first.pages-1)},async()=>{
  while(next<=first.pages){const number=next++;const result=await page(source,number,first.snapshot);if(result.total!==first.total||result.pages!==first.pages||(first.snapshot&&result.snapshot!==first.snapshot))throw Error('SOURCE_CHANGED');batches[number-1]=result.data;}
 }));
 const rows=batches.flat();
 if(rows.length!==first.total||new Set(rows.map(r=>r.originalId)).size!==first.total||rows.some(r=>r.source!==source||!/^\d{13}$/.test(r.taxId)||!r.name||!r.originalId||!Array.isArray(r.serviceAreas)||!Array.isArray(r.contacts)||!Array.isArray(r.phones)||!Array.isArray(r.emails)||(source==='PEA'&&(!Number.isInteger(r.selectionCount)||r.selectionCount<0))))throw Error('INCOMPLETE_SOURCE');
 return rows;
}
Deno.serve(async req=>{
 try{
  // Platform JWT verification remains enabled. Only the public anon API credential is used by this public-data endpoint.
  if(req.method==='GET'){
   const url=new URL(req.url);
   if(url.searchParams.get('view')==='comparison'){
    const base=url.searchParams.get('base')||'previous',source=url.searchParams.get('source')||'';
    if(!['previous','baseline'].includes(base)||!['','PEA','MEA'].includes(source))return reply({error:'INVALID_REQUEST'},400);
    return reply(compareProviders(await rpc('installer_directory_comparison_input',{p_base:base}),source));
   }
   return reply(await rpc('installer_directory_state'));
  }
  if(req.method!=='POST')return reply({error:'METHOD_NOT_ALLOWED'},405);
  const body=await req.json();
  if(!['PEA','MEA','both'].includes(body.source)||Object.keys(body).some(k=>k!=='source'))return reply({error:'INVALID_REQUEST'},400);
  const observedAt=new Date().toISOString();
  const batches={};for(const source of body.source==='both'?['PEA','MEA']:[body.source])batches[source]=await completeSource(source);
  return reply(await rpc('installer_directory_commit',{p_batches:batches,p_observed_at:observedAt}));
 }catch(error){console.error('Installer shared refresh failed',error.name);return reply({error:'โหลดหรือบันทึกข้อมูลส่วนกลางไม่สำเร็จ ข้อมูลที่บันทึกไว้เดิมยังอยู่'},502);}
});
