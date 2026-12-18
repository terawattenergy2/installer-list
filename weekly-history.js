'use strict';
const WeeklyHistory=(()=>{
 const key='installer-weekly-history-v1';
 const datePattern=/^\d{4}-\d{2}-\d{2}$/;
 function shift(date,days){const d=new Date(date+'T00:00:00Z');d.setUTCDate(d.getUTCDate()+days);return d.toISOString().slice(0,10);}
 function weekStart(date){if(!datePattern.test(date)||(!Number.isFinite(Date.parse(date+'T00:00:00Z'))||new Date(date+'T00:00:00Z').toISOString().slice(0,10)!==date))throw Error('วันที่ข้อมูลไม่ถูกต้อง');const d=new Date(date+'T00:00:00Z');return shift(date,-((d.getUTCDay()+6)%7));}
 function read(){
  const raw=localStorage.getItem(key);if(!raw)return {version:1,snapshots:[]};
  const data=JSON.parse(raw);
  if(data.version!==1||!Array.isArray(data.snapshots)||data.snapshots.some(s=>!datePattern.test(s.week)||!datePattern.test(s.date)||!Array.isArray(s.rows)||s.rows.some(r=>!Array.isArray(r)||typeof r[0]!=='string'||typeof r[1]!=='string'||!Number.isInteger(r[2])||r[2]<0)))throw Error('ประวัติที่บันทึกไว้ไม่ถูกต้อง');
  return data;
 }
 function capture(records,date,onlyIfAbsent=false){
  const week=weekStart(date),data=read(),existing=data.snapshots.find(s=>s.week===week);
  if(existing&&(onlyIfAbsent||existing.date>date))return false;
  const rows=records.flatMap(v=>v.sourceRecords.filter(r=>r.source==='PEA'&&Number.isInteger(r.selectionCount)&&r.selectionCount>=0).map(r=>[String(r.originalId||r.id),r.name,r.selectionCount,v.registration]));
  if(!rows.length)return false;
  if(new Set(rows.map(r=>r[0])).size!==rows.length)throw Error('ข้อมูล PEA มีรหัสซ้ำ จึงไม่บันทึกประวัติ');
  data.snapshots=data.snapshots.filter(s=>s.week!==week).concat({week,date,rows}).sort((a,b)=>a.week.localeCompare(b.week));
  localStorage.setItem(key,JSON.stringify(data));return true;
 }
 function report(data,week){
  const current=data.snapshots.find(s=>s.week===week),previous=data.snapshots.find(s=>s.week===shift(week,-7)),older=data.snapshots.find(s=>s.week===shift(week,-14));
  const map=s=>new Map((s?.rows||[]).map(r=>[r[0],r]));const now=map(current),prev=map(previous),old=map(older);
  const ids=[...new Set([...now.keys(),...prev.keys()])];
  const rows=ids.map(id=>{
   const a=now.get(id),b=prev.get(id),c=old.get(id),delta=a&&b?a[2]-b[2]:null,previousDelta=b&&c?b[2]-c[2]:null;
   return {id,name:(a||b)[1],taxId:(a||b)[3]||'',current:a?a[2]:null,previous:b?b[2]:null,delta,growth:delta!==null&&b[2]!==0?delta/b[2]*100:null,previousDelta,momentum:delta!==null&&previousDelta!==null&&previousDelta!==0?(delta-previousDelta)/Math.abs(previousDelta)*100:null,status:!current?'ไม่มีข้อมูลสัปดาห์นี้':!previous?'ไม่มีข้อมูลสัปดาห์ก่อน':!a?'ไม่พบในข้อมูลสัปดาห์นี้':!b?'ยังไม่มีฐานเปรียบเทียบ':b[2]===0?'ฐานสัปดาห์ก่อนเป็น 0':delta<0?'ยอดสะสมลดลงจากต้นทาง':'เปรียบเทียบได้'};
  });
  return {current,previous,older,rows};
 }
 function weeks(data){if(!data.snapshots.length)return [];const last=data.snapshots.at(-1).week;const result=[];for(let w=data.snapshots[0].week;w<=last;w=shift(w,7))result.push(w);return result.reverse();}
 return {read,capture,report,weeks,shift,weekStart};
})();
