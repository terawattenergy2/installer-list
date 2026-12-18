'use strict';
const ProvidersTable=(()=>{
 const el=id=>document.getElementById(id),escape=escapeHTML;
 const pageSize=50;let page=0,rows=[];
 function refresh(){
  const select=el('providers-province'),current=select.value;
  select.innerHTML='<option value="">ทุกจังหวัด</option>';
  for(const province of DIRECTORY_META.provinces){const option=document.createElement('option');option.value=province;option.textContent=province;select.append(option);}
  select.value=current;render(true);
 }
 function filters(){return {search:el('providers-search').value,province:el('providers-province').value,source:el('providers-source').value,channel:el('providers-channel').value,type:''};}
 function rowHTML(v,index){
  const phone=v.phones.map(p=>`<a href="tel:${escape(dial(p.number))}">${escape(p.label)}</a>`).join('<br>')||'—';
  const email=v.emails.map(value=>`<a href="mailto:${escape(value)}">${escape(value)}</a>`).join('<br>')||'—';
  const dates=v.sources.map(s=>s+' '+(s==='PEA'?DIRECTORY_META.peaUpdatedAt:DIRECTORY_META.meaUpdatedAt)).join(' · ');
  return `<tr><th scope="row"><small>#${index+1}</small>${ProviderDetails.button(v.registration,v.name)}</th><td>${v.sources.map(s=>`<span class="source-badge source-${s.toLowerCase()}">${s}</span>`).join(' ')}</td><td>${v.selected.map(r=>escape(r.source)+': '+escape(r.id)).join('<br>')}</td><td>${escape(v.registration||'—')}</td><td>${escape(v.province||'—')}</td><td class="provider-address">${escape(v.address||'—')}</td><td>${v.contacts.map(escape).join('<br>')||'—'}</td><td>${phone}</td><td>${email}</td><td>${v.serviceAreas.length?`<details><summary>${v.serviceAreas.length} จังหวัด</summary><p>${v.serviceAreas.map(escape).join(', ')}</p></details>`:'ไม่ระบุพื้นที่ให้บริการ'}</td><td class="provider-number">${v.selectionCount===null?'—':v.selectionCount.toLocaleString('th-TH')}</td><td>${escape(dates)}</td></tr>`;
 }
 function render(reset=false){
  if(reset)page=0;
  rows=matching(filters());
  const sort=el('providers-sort').value;
  if(sort==='selections')rows.sort((a,b)=>(b.selectionCount??-1)-(a.selectionCount??-1)||a.name.localeCompare(b.name,'th'));
  else if(sort==='province')rows.sort((a,b)=>(a.province||'').localeCompare(b.province||'','th')||a.name.localeCompare(b.name,'th'));
  else rows.sort((a,b)=>a.name.localeCompare(b.name,'th'));
  const pages=Math.max(1,Math.ceil(rows.length/pageSize));page=Math.min(page,pages-1);
  const start=page*pageSize;
  el('providers-body').innerHTML=rows.slice(start,start+pageSize).map((v,i)=>rowHTML(v,start+i)).join('')||'<tr><td colspan="12">ไม่พบผู้ให้บริการที่ตรงกับตัวกรอง</td></tr>';
  el('providers-count').textContent=`พบ ${rows.length.toLocaleString('th-TH')} จาก ${records.length.toLocaleString('th-TH')} บริษัทไม่ซ้ำ`;
  const pea=records.filter(v=>v.sources.includes('PEA')).length,mea=records.filter(v=>v.sources.includes('MEA')).length,both=records.filter(v=>v.sources.includes('PEA')&&v.sources.includes('MEA')).length;
  el('providers-source-counts').textContent=`PEA ${pea.toLocaleString('th-TH')} บริษัท · MEA ${mea.toLocaleString('th-TH')} บริษัท · พบทั้งสองแหล่ง ${both.toLocaleString('th-TH')} บริษัท (นับเป็นหนึ่งแถว)`;
  el('providers-dates').textContent=`ข้อมูลส่วนกลางล่าสุด: PEA ${DIRECTORY_META.peaUpdatedAt} · MEA ${DIRECTORY_META.meaUpdatedAt}`;
  el('providers-page').textContent=`หน้า ${page+1} / ${pages}${rows.length?` · แสดง ${start+1}–${Math.min(start+pageSize,rows.length)} จาก ${rows.length.toLocaleString('th-TH')} บริษัท`:''}`;
  el('providers-prev').disabled=page===0;el('providers-next').disabled=page>=pages-1;el('providers-export').disabled=!rows.length;
 }
 for(const id of ['providers-search','providers-province','providers-source','providers-channel','providers-sort'])el(id).addEventListener(id==='providers-search'?'input':'change',()=>render(true));
 el('providers-reset').addEventListener('click',()=>{for(const id of ['providers-search','providers-province','providers-source','providers-channel'])el(id).value='';el('providers-sort').value='name';render(true);});
 el('providers-prev').addEventListener('click',()=>{if(page>0){page--;render();}});
 el('providers-next').addEventListener('click',()=>{if((page+1)*pageSize<rows.length){page++;render();}});
 el('providers-export').addEventListener('click',()=>{
  if(!rows.length)return;
  try{
   const f=filters(),stamp=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Bangkok',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
   ExcelExport.download(rows,{'วันที่ส่งออก':stamp,'ข้อมูล PEA ณ':DIRECTORY_META.peaUpdatedAt,'ข้อมูล MEA ณ':DIRECTORY_META.meaUpdatedAt,'จำนวนบริษัท':rows.length,'คำค้น':f.search||'ทั้งหมด','จังหวัดที่ให้บริการ':f.province||'ทุกจังหวัด','แหล่งข้อมูล':f.source||'MEA และ PEA','ช่องทางติดต่อ':f.channel||'ทั้งหมด','ขอบเขต':'ส่งออกทุกแถวที่ตรงกับตัวกรอง ไม่จำกัดเฉพาะหน้าที่กำลังแสดง','หมายเหตุ':'รวม MEA และ PEA โดยเลขผู้เสียภาษีเดียวกันเป็นหนึ่งแถว คอลัมน์ผู้สนใจเป็นข้อมูล PEA เท่านั้น ช่องว่างหมายถึงไม่มีข้อมูล'},`ตารางผู้ให้บริการ_MEA_PEA_${stamp}.xlsx`);
   el('providers-status').textContent=`ส่งออก ${rows.length.toLocaleString('th-TH')} บริษัทแล้ว`;
  }catch{el('providers-status').textContent='ส่งออกไม่สำเร็จ กรุณาลองอีกครั้ง';}
 });
 document.addEventListener('weekly-history-change',refresh);
 refresh();
 return {refresh};
})();
