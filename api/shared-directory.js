'use strict';
// This is a publishable legacy anon credential, not a privileged database key.
const publicAnon='eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im1yZXFhd29zdmhnYmlpdXZkZGRlIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODgzMTc2MjAsImV4cCI6MjEwMzg5MzYyMH0.Uri830XxGeFdN9RZb1NDqT9rNVHlGgP2BhlbpJsEgIo';
module.exports=async(req,res)=>{
 res.setHeader('Cache-Control','no-store');
 if(!['GET','POST'].includes(req.method)){res.setHeader('Allow','GET, POST');return res.status(405).json({error:'METHOD_NOT_ALLOWED'});}
 try{
  let body;const view=req.method==='GET'&&req.query?.view==='comparison'?'comparison':'';const base=req.query?.base||'previous',source=req.query?.source||'';
  if(view&&(!['previous','baseline'].includes(base)||!['','PEA','MEA'].includes(source)))return res.status(400).json({error:'INVALID_REQUEST'});
  if(req.method==='POST'){body=typeof req.body==='string'?JSON.parse(req.body):req.body||{};if(!['PEA','MEA','both'].includes(body.source)||Object.keys(body).some(k=>k!=='source'))return res.status(400).json({error:'INVALID_REQUEST'});}
  const response=await fetch('https://mreqawosvhgbiiuvddde.supabase.co/functions/v1/installer-shared'+(view?'?'+new URLSearchParams({view,base,source}):''),{method:req.method,headers:{Authorization:`Bearer ${publicAnon}`,apikey:publicAnon,'Content-Type':'application/json','x-region':'ap-southeast-1'},...(body?{body:JSON.stringify(body)}:{}),signal:AbortSignal.timeout(115000)});
  const payload=await response.json();
  if(!response.ok)return res.status(response.status===400?400:502).json({error:'โหลดหรือบันทึกข้อมูลส่วนกลางไม่สำเร็จ กรุณาลองใหม่ ข้อมูลเดิมยังอยู่'});
  if(view?(!Array.isArray(payload.companies)||!Array.isArray(payload.periods)):(!payload.sources||!payload.history||!Array.isArray(payload.history.snapshots)))throw Error('INVALID_SHARED_RESPONSE');
  return res.status(200).json(payload);
 }catch{return res.status(502).json({error:'ติดต่อที่เก็บข้อมูลส่วนกลางไม่ได้ กรุณาลองใหม่ ข้อมูลเดิมยังอยู่'});}
};
