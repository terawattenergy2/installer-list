'use strict';
const WeeklyHistory=(()=>{
 const key='installer-weekly-history-v1';
 const datePattern=/^\d{4}-\d{2}-\d{2}$/;
 function shift(date,days){const d=new Date(date+'T00:00:00Z');d.setUTCDate(d.getUTCDate()+days);return d.toISOString().slice(0,10);}
 function weekStart(date){if(!datePattern.test(date)||(!Number.isFinite(Date.parse(date+'T00:00:00Z'))||new Date(date+'T00:00:00Z').toISOString().slice(0,10)!==date))throw Error('วันที่ข้อมูลไม่ถูกต้อง');const d=new Date(date+'T00:00:00Z');return shift(date,-((d.getUTCDay()+6)%7));}
 let shared={version:2,snapshots:[]};
 function read(){return shared;}
 function setShared(data){
  if(data?.version!==2||!Array.isArray(data.snapshots)||data.snapshots.some(s=>!datePattern.test(s.week)||!datePattern.test(s.date)||!Array.isArray(s.rows)||!Array.isArray(s.openingRows)||s.rows.some(r=>!Array.isArray(r)||typeof r[0]!=='string'||!Number.isInteger(r[2])||r[2]<0)))throw Error('ข้อมูลประวัติส่วนกลางไม่ถูกต้อง');
  shared=data;
 }
 function report(data,week){
  const current=data.snapshots.find(s=>s.week===week),previous=data.snapshots.find(s=>s.week===shift(week,-7)),older=data.snapshots.find(s=>s.week===shift(week,-14));
  const map=s=>new Map((s?.rows||[]).map(r=>[r[0],r]));const now=map(current),prev=map(previous),old=map(older),opening=map(current?{rows:current.openingRows}:null);
  const ids=[...new Set([...now.keys(),...prev.keys()])];
  const rows=ids.map(id=>{
   const a=now.get(id),b=prev.get(id),c=old.get(id),baseline=b||opening.get(id),delta=a&&baseline?a[2]-baseline[2]:null,previousDelta=b&&c?b[2]-c[2]:null;
   return {id,name:(a||b)[1],taxId:(a||b)[3]||'',current:a?a[2]:null,previous:baseline?baseline[2]:null,delta,growth:delta!==null&&baseline[2]!==0?delta/baseline[2]*100:null,previousDelta,momentum:delta!==null&&previousDelta!==null&&previousDelta!==0?(delta-previousDelta)/Math.abs(previousDelta)*100:null,status:!current?'ไม่มีข้อมูลสัปดาห์นี้':!a?'ไม่พบในข้อมูลสัปดาห์นี้':!baseline?'ยังไม่มีฐานเปรียบเทียบ':!b?'นับจากรอบแรกของสัปดาห์ (ข้อมูลบางช่วง)':baseline[2]===0?'ฐานเปรียบเทียบเป็น 0':delta<0?'ยอดสะสมลดลงจากต้นทาง':'เปรียบเทียบกับสัปดาห์ก่อน'};
  });
  return {current,previous,older,rows};
 }
 function weeks(data){if(!data.snapshots.length)return [];const last=data.snapshots.at(-1).week;const result=[];for(let w=data.snapshots[0].week;w<=last;w=shift(w,7))result.push(w);return result.reverse();}
 return {read,setShared,report,weeks,shift,weekStart};
})();
