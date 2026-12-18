const clean=value=>String(value??'').normalize('NFKC').replace(/\s+/g,' ').trim();
const unique=values=>[...new Set(values.filter(v=>v!==''))].sort((a,b)=>String(a).localeCompare(String(b),'th'));
const values=(rows,fn)=>unique(rows.flatMap(fn).map(clean));
function fields(rows){
 const counts=unique(rows.map(r=>r.selectionCount).filter(Number.isInteger));
 return {
  name:values(rows,r=>[r.name]).join(' / '),registration:values(rows,r=>[r.id]).join(' / '),
  address:values(rows,r=>[r.address]).join(' / '),province:values(rows,r=>[r.registeredProvince]).join(' / '),
  contacts:values(rows,r=>r.contacts||[]).join(' / '),
  phones:values(rows,r=>(r.phones||[]).map(p=>clean(p.number).replace(/[ -]/g,''))).join(' / '),
  emails:values(rows,r=>(r.emails||[]).map(v=>v.toLowerCase())).join(' / '),
  areas:values(rows,r=>r.serviceAreas||[]).join(', '),
  selectionCount:counts.length===1?counts[0]:counts.length?counts.join(' / '):null
 };
}
const labels={name:'ชื่อผู้ให้บริการ',registration:'เลขทะเบียนผู้ให้บริการ',address:'ที่อยู่จดทะเบียน',province:'จังหวัดจดทะเบียน',contacts:'ผู้ติดต่อ',phones:'โทรศัพท์',emails:'อีเมล',areas:'พื้นที่ให้บริการ',selectionCount:'จำนวนผู้สนใจ PEA'};
function group(snapshot,sources){
 const map=new Map();
 for(const source of sources)for(const row of snapshot[source]?.rows||[]){
  const key=clean(row.taxId);if(!key)continue;
  if(!map.has(key))map.set(key,{taxId:key,name:row.name,sources:{}});
  const company=map.get(key);(company.sources[source]??=[]).push(row);
 }
 return map;
}
function summary(company){
 if(!company)return null;
 return Object.entries(company.sources).map(([source,rows])=>{const f=fields(rows);return `${source} · ${f.name}\nเลขทะเบียน: ${f.registration||'ไม่ระบุ'}\nที่อยู่: ${f.address||'ไม่ระบุ'}\nโทรศัพท์: ${f.phones||'ไม่ระบุ'}\nอีเมล: ${f.emails||'ไม่ระบุ'}`;}).join('\n\n');
}
export function compareProviders(input,sourceFilter=''){
 const sources=sourceFilter?[sourceFilter]:['PEA','MEA'];
 const periods=sources.map(source=>({source,currentAt:input.current[source]?.observedAt||null,previousAt:input.previous[source]?.observedAt||null,available:!!input.current[source]?.rows?.length&&!!input.previous[source]?.rows?.length}));
 const available=periods.filter(p=>p.available).map(p=>p.source);
 const before=group(input.previous,available),after=group(input.current,available);
 const companies=[...new Set([...before.keys(),...after.keys()])].map(taxId=>{
  const old=before.get(taxId),now=after.get(taxId),changes=[];
  let status;
  if(!old||!now){status=now?'new':'missing';changes.push({source:Object.keys((now||old).sources).join(' + '),field:'provider',label:'รายชื่อผู้ให้บริการ',before:summary(old),after:summary(now)});}
  else{
   for(const source of available){
    const a=old.sources[source],b=now.sources[source];
    if(!a&&!b)continue;
    if(!a||!b){changes.push({source,field:'source',label:a?'ไม่พบในแหล่งข้อมูลนี้แล้ว':'เพิ่มเข้าแหล่งข้อมูลนี้',before:summary(a?{sources:{[source]:a}}:null),after:summary(b?{sources:{[source]:b}}:null)});continue;}
    const prev=fields(a),current=fields(b);
    for(const field of Object.keys(labels)){if(source!=='PEA'&&field==='selectionCount')continue;if(prev[field]!==current[field])changes.push({source,field,label:labels[field],before:prev[field],after:current[field]});}
   }
   status=changes.length?'changed':'unchanged';
  }
  return {taxId,name:(now||old).name,status,sources:unique([...Object.keys(old?.sources||{}),...Object.keys(now?.sources||{})]),changes,before:summary(old),after:summary(now)};
 });
 return {base:input.base,source:sourceFilter,periods,companies};
}
