'use strict';
(()=>{
 const el=id=>document.getElementById(id),escape=escapeHTML;
 let view=null,shown=[];
 const date=d=>new Date(d+'T00:00:00Z').toLocaleDateString('th-TH',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'});
 const number=n=>n===null?'—':n.toLocaleString('th-TH');
 const signed=n=>n===null?'—':(n>0?'+':'')+n.toLocaleString('th-TH');
 const percent=n=>n===null?'—':(n>0?'+':'')+n.toLocaleString('th-TH',{maximumFractionDigits:1})+'%';
 const tone=n=>n===null?'muted':n>0?'positive':n<0?'negative':'';
 function refresh(keep=true){
  try{
   const data=WeeklyHistory.read(),weeks=WeeklyHistory.weeks(data),select=el('weekly-week'),old=select.value;
   select.innerHTML=weeks.map(w=>`<option value="${w}">${escape(date(w))} – ${escape(date(WeeklyHistory.shift(w,6)))}</option>`).join('');
   select.value=keep&&weeks.includes(old)?old:weeks[0]||'';
   if(legacy.snapshots.length){const included=legacy.snapshots.every(s=>{const target=data.snapshots.find(t=>t.week===s.week&&t.date===s.date);if(!target||target.rows.length!==s.rows.length)return false;const map=new Map(target.rows.map(r=>[r[0],r[2]]));return s.rows.every(r=>map.get(r[0])===r[2]);});el('legacy-info').textContent=included?'ประวัติเดิมที่พบในเครื่องนี้รวมอยู่บนเว็บแล้ว · ไฟล์ในเครื่องยังเก็บสำรองไว้':'พบประวัติเดิมในเครื่อง '+legacy.snapshots.length+' บันทึก · ข้อมูลเดิมยังอยู่และสำรองได้';}
   render();
  }catch(error){el('weekly-status').textContent='อ่านประวัติไม่ได้: '+error.message;}
 }
 function render(){
  try{
   const data=WeeklyHistory.read(),week=el('weekly-week').value;
   if(!week){el('weekly-body').innerHTML='<tr><td colspan="8">ยังไม่มีข้อมูลผู้สนใจ PEA ให้กดอัปเดต PEA เพื่อเริ่มบันทึก</td></tr>';el('weekly-export').disabled=true;return;}
   view=WeeklyHistory.report(data,week,el('weekly-baseline').value);
   const query=normalize(el('weekly-search').value);
   shown=view.rows.filter(r=>normalize(r.name+' '+r.taxId).includes(query));
   const sort=el('weekly-sort').value;
   shown.sort(sort==='name'?(a,b)=>a.name.localeCompare(b.name,'th'):sort==='current'?(a,b)=>(b.current??-Infinity)-(a.current??-Infinity)||a.name.localeCompare(b.name,'th'):sort==='growth'?(a,b)=>(b.growth??-Infinity)-(a.growth??-Infinity)||a.name.localeCompare(b.name,'th'):(a,b)=>(b.delta??-Infinity)-(a.delta??-Infinity)||a.name.localeCompare(b.name,'th'));
   el('weekly-observed').textContent=`ข้อมูล PEA: สัปดาห์ที่เลือก ${view.current?date(view.current.date):'ไม่มีบันทึก'} · ฐานก่อนหน้า ${view.previous?date(view.previous.date):'ไม่มีบันทึก'} · บันทึกในสัปดาห์นี้ ${view.current?.captureCount||0} รอบ${view.current?.firstDate?' · รอบแรก '+date(view.current.firstDate):''}`;
   const comparable=shown.filter(r=>r.delta!==null),total=comparable.reduce((n,r)=>n+r.delta,0);
   el('weekly-net').textContent=comparable.length?signed(total):'—';
   el('weekly-comparable').textContent=number(comparable.length);
   el('weekly-gainers').textContent=number(comparable.filter(r=>r.delta>0).length);
   el('weekly-count').textContent=`${number(shown.length)} บริษัท · เปรียบเทียบได้ ${number(comparable.length)} บริษัท`;
   el('weekly-body').innerHTML=shown.map(r=>`<tr><th scope="row">${ProviderDetails.button(r.taxId,r.name)}<small>${escape(r.taxId)}</small></th><td>${number(r.previous)}</td><td>${number(r.current)}</td><td class="${tone(r.delta)}">${signed(r.delta)}</td><td class="${tone(r.growth)}">${percent(r.growth)}</td><td>${signed(r.previousDelta)}</td><td class="${tone(r.momentum)}">${percent(r.momentum)}</td><td class="weekly-note">${escape(r.status)}</td></tr>`).join('')||'<tr><td colspan="8">ไม่มีข้อมูลในสัปดาห์นี้ หรือไม่พบรายชื่อที่ค้นหา</td></tr>';
   el('weekly-export').disabled=!shown.length;
  }catch(error){el('weekly-status').textContent='แสดงสรุปไม่ได้: '+error.message;}
 }
 function activate(which,focus=false){
  for(const name of ['directory','weekly','providers']){const selected=name===which;el(name+'-tab').setAttribute('aria-selected',String(selected));el(name+'-tab').tabIndex=selected?0:-1;el(name+'-panel').hidden=!selected;}
  if(which==='weekly'){refresh();void loadShared();}
  if(which==='providers'){ProvidersTable.refresh();ProviderComparison.refreshIfOpen();void loadShared();}
  if(focus)el(which+'-tab').focus();
  try{history.replaceState(null,'',location.pathname+location.search+(which==='directory'?'':which==='providers'&&ProviderComparison.isOpen()?'#providers-compare':'#'+which));}catch{}
 }
 for(const name of ['directory','weekly','providers']){
  el(name+'-tab').addEventListener('click',()=>activate(name));
  el(name+'-tab').addEventListener('keydown',event=>{if(['ArrowLeft','ArrowRight','Home','End'].includes(event.key)){event.preventDefault();const tabs=['directory','weekly','providers'];activate(event.key==='Home'?tabs[0]:event.key==='End'?tabs[2]:tabs[(tabs.indexOf(name)+(event.key==='ArrowLeft'?2:1))%3],true);}});
 }
 for(const id of ['weekly-week','weekly-search','weekly-sort','weekly-baseline'])el(id).addEventListener(id==='weekly-search'?'input':'change',render);
 el('weekly-export').addEventListener('click',()=>{
  if(!shown.length)return;
  const round=n=>n===null?'':Math.round(n*10)/10;
  try{
   ExcelExport.download([],{'สัปดาห์เริ่มจันทร์':el('weekly-week').value,'ข้อมูลสัปดาห์นี้ ณ':view.current?.date||'ไม่มีข้อมูล','ฐานเปรียบเทียบ ณ':view.previous?.date||view.current?.firstDate||'ไม่มีข้อมูล','โหมดฐานเปรียบเทียบ':el('weekly-baseline').value==='previous-record'?'บันทึกก่อนหน้าที่มี อาจข้ามสัปดาห์ ไม่ใช่ WoW':'สัปดาห์ปฏิทินก่อนหน้า', 'คำค้น':el('weekly-search').value||'ทั้งหมด','วิธีคำนวณ':'เพิ่ม/ลดสุทธิ = ยอดล่าสุด − ฐานเปรียบเทียบ; ฐานใช้ยอดล่าสุดสัปดาห์ก่อน หากไม่มีใช้รอบแรกของสัปดาห์นี้ (ข้อมูลบางช่วง); เปลี่ยนแปลงยอดสะสม (%) = ผลต่าง / ยอดก่อน × 100; WoW ยอดเพิ่มสุทธิ (%) = (ยอดเพิ่มสุทธิสัปดาห์นี้ − สัปดาห์ก่อน) / ค่าสัมบูรณ์ของยอดเพิ่มสุทธิสัปดาห์ก่อน × 100','ข้อจำกัด':'ใช้บันทึกล่าสุดในแต่ละสัปดาห์ จันทร์–อาทิตย์ ไม่มีการเติมสัปดาห์ที่ขาดหรือแทนข้อมูลที่หายด้วยศูนย์ ฐาน 0 ไม่คำนวณเปอร์เซ็นต์ ยอดเป็นจำนวนจาก PEA ไม่ใช่จำนวนบุคคลไม่ซ้ำ'},`สรุปผู้สนใจรายสัปดาห์_${el('weekly-week').value}.xlsx`,{
    headers:['ชื่อบริษัท','เลขผู้เสียภาษี','ยอดฐานเปรียบเทียบ','ยอดสะสมสัปดาห์นี้','เพิ่ม/ลดสุทธิ','เปลี่ยนแปลงยอดสะสม (%)','เพิ่ม/ลดสุทธิสัปดาห์ก่อน','WoW ยอดเพิ่มสุทธิ (%)','หมายเหตุ'],
    values:shown.map(r=>[r.name,r.taxId,r.previous??'',r.current??'',r.delta??'',round(r.growth),r.previousDelta??'',round(r.momentum),r.status]),widths:[55,22,26,26,20,28,28,28,38]
   });el('weekly-status').textContent='ส่งออกสรุปรายสัปดาห์แล้ว';
  }catch{el('weekly-status').textContent='ส่งออกไม่สำเร็จ กรุณาลองอีกครั้ง';}
 });
 const legacy=WeeklyHistory.legacy();
 if(legacy.snapshots.length){el('legacy-backup').hidden=false;el('legacy-info').textContent=`พบประวัติเดิมในเครื่อง ${legacy.snapshots.length} บันทึก · ข้อมูลเดิมยังอยู่และสำรองได้`;}
 el('legacy-backup').addEventListener('click',()=>{
  try{const url=URL.createObjectURL(new Blob([JSON.stringify(WeeklyHistory.legacy(),null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='ประวัติเดิมในเบราว์เซอร์.json';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);}catch{el('weekly-status').textContent='สำรองประวัติเดิมไม่สำเร็จ';}
 });
 document.addEventListener('shared-update-log',event=>{
  const logs=event.detail;
  el('weekly-update-log').innerHTML=logs.map(log=>{const dateValue=new Date(log.observedAt);const stamp=['browser_import','seed'].includes(log.origin)?dateValue.toLocaleDateString('th-TH',{timeZone:'Asia/Bangkok'})+' (ประวัติเดิม ไม่ระบุเวลา)':dateValue.toLocaleString('th-TH',{timeZone:'Asia/Bangkok',day:'numeric',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit',second:'2-digit'});return `<li><strong>${escape(stamp)}</strong> · ${number(log.companies)} บริษัท · ยอดผู้สนใจสะสมรวม ${number(log.totalSelections)} · ${log.origin==='browser_import'?'ย้ายจากเบราว์เซอร์':log.origin==='seed'?'ข้อมูลตั้งต้น':'กดอัปเดตสำเร็จ'}</li>`;}).join('');
  if(logs[0])el('weekly-update-message').textContent=`บันทึกล่าสุด ${new Date(logs[0].observedAt).toLocaleString('th-TH',{timeZone:'Asia/Bangkok',hour:'2-digit',minute:'2-digit',second:'2-digit',day:'numeric',month:'short',year:'numeric'})} · การกดอัปเดตที่ยอดยังเท่าเดิมจะเพิ่มรอบบันทึก แต่ผลต่างยังเป็น 0`;
 });
 el('weekly-backup').addEventListener('click',()=>{
  try{const url=URL.createObjectURL(new Blob([JSON.stringify(WeeklyHistory.read(),null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='ประวัติผู้สนใจรายสัปดาห์.json';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);}catch{el('weekly-status').textContent='สำรองประวัติไม่สำเร็จ';}
 });
 document.addEventListener('weekly-history-change',()=>refresh(false));

 refresh(false);activate(['#providers','#providers-compare'].includes(location.hash)?'providers':location.hash==='#weekly'?'weekly':'directory');
})();
