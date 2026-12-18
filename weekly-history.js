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
 function legacy(){
  const snapshots=[];
  const valid=s=>s&&datePattern.test(s.date)&&Array.isArray(s.rows)&&s.rows.length&&s.rows.every(r=>Array.isArray(r)&&typeof r[0]==='string'&&typeof r[1]==='string'&&Number.isInteger(r[2])&&r[2]>=0);
  try{const data=JSON.parse(localStorage.getItem('installer-weekly-history-v1')||'null');if(data?.version===1&&Array.isArray(data.snapshots))for(const snapshot of data.snapshots)if(valid(snapshot))snapshots.push({...snapshot,week:weekStart(snapshot.date)});}catch{}
  try{const data=JSON.parse(localStorage.getItem('installer-directory-manual-v1')||'null');if(data?.meta?.peaUpdatedAt&&Array.isArray(data.records)){
   const rows=data.records.flatMap(v=>(v.sourceRecords||[]).filter(r=>r.source==='PEA'&&Number.isInteger(r.selectionCount)&&r.selectionCount>=0).map(r=>[String(r.originalId||r.id),r.name,r.selectionCount,v.registration]));
   const snapshot={date:data.meta.peaUpdatedAt,rows};if(valid(snapshot))snapshots.push({...snapshot,week:weekStart(snapshot.date)});
  }}catch{}
  const unique=new Map();for(const s of snapshots){const rows=[...s.rows].sort((a,b)=>a[0].localeCompare(b[0]));unique.set(s.date+JSON.stringify(rows),{week:s.week,date:s.date,rows});}
  return {version:1,snapshots:[...unique.values()].sort((a,b)=>a.date.localeCompare(b.date))};
 }
 function report(data,week,mode='previous-week'){
  const current=data.snapshots.find(s=>s.week===week),previous=mode==='previous-record'?data.snapshots.filter(s=>s.week<week).sort((a,b)=>a.week.localeCompare(b.week)).at(-1):data.snapshots.find(s=>s.week===shift(week,-7)),older=data.snapshots.find(s=>s.week===shift(week,-14));
  const map=s=>new Map((s?.rows||[]).map(r=>[r[0],r]));const now=map(current),prev=map(previous),old=map(older),opening=map(current?{rows:current.openingRows}:null);
  const ids=[...new Set([...now.keys(),...prev.keys()])];
  const rows=ids.map(id=>{
   const a=now.get(id),b=prev.get(id),c=old.get(id),baseline=b||(mode==='previous-record'&&previous?null:opening.get(id)),delta=a&&baseline&&(b||(current?.captureCount||1)>1)?a[2]-baseline[2]:null,previousDelta=b&&c&&previous?.week===shift(week,-7)?b[2]-c[2]:null;
   return {id,name:(a||b)[1],taxId:(a||b)[3]||'',current:a?a[2]:null,previous:baseline?baseline[2]:null,delta,growth:delta!==null&&baseline[2]!==0?delta/baseline[2]*100:null,previousDelta,momentum:delta!==null&&previousDelta!==null&&previousDelta!==0?(delta-previousDelta)/Math.abs(previousDelta)*100:null,status:!current?'ไม่มีข้อมูลสัปดาห์นี้':!a?'ไม่พบในข้อมูลสัปดาห์นี้':!baseline?'ยังไม่มีฐานเปรียบเทียบ':!b?(current.captureCount<=1?'บันทึกแรก — รอรอบถัดไป':(delta===0?'อัปเดตแล้ว ยอดเท่ารอบแรก (ข้อมูลบางช่วง)':'นับจากรอบแรกของสัปดาห์ (ข้อมูลบางช่วง)')):previous?.week!==shift(week,-7)?'เทียบข้ามสัปดาห์จาก '+previous.date:baseline[2]===0?'ฐานเปรียบเทียบเป็น 0':delta<0?'ยอดสะสมลดลงจากต้นทาง':'เปรียบเทียบกับสัปดาห์ก่อน'};
  });
  return {current,previous,older,rows};
 }
 function weeks(data){if(!data.snapshots.length)return [];const last=data.snapshots.at(-1).week;const result=[];for(let w=data.snapshots[0].week;w<=last;w=shift(w,7))result.push(w);return result.reverse();}
 return {read,setShared,legacy,report,weeks,shift,weekStart};
})();
