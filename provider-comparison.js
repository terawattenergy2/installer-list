'use strict';
const ProviderComparison=(()=>{
 const el=id=>document.getElementById(id),escape=escapeHTML;
 const labels={new:'เพิ่มใหม่',changed:'ข้อมูลเปลี่ยน',missing:'ไม่พบในรอบล่าสุด',unchanged:'ไม่เปลี่ยน'};
 let open=location.hash==='#providers-compare',data=null,shown=[],page=0,sequence=0,controller=null;
 const pageSize=20;
 const value=v=>v===null?'ไม่พบในชุดข้อมูล':v===''?'ไม่ระบุ':String(v);
 const time=t=>t?new Date(t).toLocaleString('th-TH',{timeZone:'Asia/Bangkok',day:'numeric',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit',second:'2-digit'}):'ยังไม่มีข้อมูล';
 function mode(compare){
  open=compare;el('providers-current-view').hidden=compare;el('providers-comparison-view').hidden=!compare;el('providers-export').hidden=compare;
  for(const [id,active] of [['providers-list-mode',!compare],['providers-compare-mode',compare]]){el(id).setAttribute('aria-selected',String(active));el(id).tabIndex=active?0:-1;}
  if(!el('providers-panel').hidden){try{history.replaceState(null,'',location.pathname+location.search+(compare?'#providers-compare':'#providers'));}catch{}}
 }
 async function load(){
  const request=++sequence;controller?.abort();controller=new AbortController();
  el('comparison-message').textContent='กำลังอ่านข้อมูลสองรอบที่บันทึกไว้บนเว็บ…';el('comparison-export').disabled=true;
  try{
   const query=new URLSearchParams({view:'comparison',base:el('comparison-base').value,source:el('comparison-source').value});
   const response=await fetch('/api/shared-directory?'+query,{cache:'no-store',signal:controller.signal});
   const result=await response.json();if(!response.ok||!Array.isArray(result.companies)||!Array.isArray(result.periods))throw Error('โหลดตารางเปรียบเทียบไม่ได้');
   if(request!==sequence)return;data=result;page=0;
   const unavailable=result.periods.filter(p=>!p.available).map(p=>p.source);
   el('comparison-message').textContent=unavailable.length?`ยังไม่มีรายละเอียดรอบก่อนของ ${unavailable.join(' / ')} กดอัปเดตเพื่อเก็บสองรอบ หรือเลือก “ข้อมูลตั้งต้นที่เก็บไว้”`:'เปรียบเทียบจากข้อมูลที่บันทึกจริง แยกตามแหล่ง MEA / PEA';
   el('comparison-periods').innerHTML=result.periods.map(p=>`<div><strong>${escape(p.source)}</strong><span>รอบก่อน: ${escape(result.base==='baseline'&&p.previousAt?new Date(p.previousAt).toLocaleDateString('th-TH',{timeZone:'Asia/Bangkok'})+' (ข้อมูลตั้งต้น ไม่ระบุเวลา)':time(p.previousAt))}</span><span>รอบล่าสุด: ${escape(time(p.currentAt))}</span></div>`).join('');
   render();
  }catch(error){if(error.name==='AbortError')return;if(request===sequence){data=null;shown=[];el('comparison-count').textContent='';el('comparison-periods').innerHTML='';for(const key of ['new','changed','missing','unchanged'])el('comparison-'+key+'-count').textContent='—';el('comparison-prev').disabled=true;el('comparison-next').disabled=true;el('comparison-page').textContent='';el('comparison-body').innerHTML='<tr><td colspan="6">โหลดตารางเปรียบเทียบไม่สำเร็จ กรุณาลองใหม่</td></tr>';el('comparison-message').textContent='ติดต่อข้อมูลเปรียบเทียบไม่ได้ ข้อมูลที่บันทึกไว้ยังอยู่';}}
 }
 function render(reset=false){
  if(reset)page=0;if(!data)return;
  const counts={new:0,changed:0,missing:0,unchanged:0};
  const companies=data.companies.map(company=>{const changes=company.changes.filter(c=>el('comparison-scope').value==='all'||c.field!=='selectionCount');const status=company.status==='changed'&&!changes.length?'unchanged':company.status;counts[status]++;return {...company,changes,status};});
  for(const key of Object.keys(counts))el('comparison-'+key+'-count').textContent=counts[key].toLocaleString('th-TH');
  const search=normalize(el('comparison-search').value),status=el('comparison-status').value;
  shown=companies.filter(c=>(status==='all'||status==='differences'&&c.status!=='unchanged'||c.status===status)&&normalize([c.name,c.taxId,...c.changes.flatMap(d=>[d.before??'',d.after??''])].join(' ')).includes(search));
  const order={new:0,changed:1,missing:2,unchanged:3};shown.sort((a,b)=>order[a.status]-order[b.status]||a.name.localeCompare(b.name,'th'));
  const pages=Math.max(1,Math.ceil(shown.length/pageSize));page=Math.min(page,pages-1);
  el('comparison-body').innerHTML=shown.slice(page*pageSize,(page+1)*pageSize).map(company=>{
   const changes=company.changes.length?company.changes:[{source:company.sources.join(' + '),label:'รายละเอียดผู้ให้บริการ',before:company.before,after:company.after}];
   return changes.map((change,i)=>`<tr>${i===0?`<td rowspan="${changes.length}"><span class="comparison-badge comparison-${company.status}">${labels[company.status]}</span></td><th scope="rowgroup" rowspan="${changes.length}">${ProviderDetails.button(company.taxId,company.name)}<small>${escape(company.taxId)}</small></th>`:''}<td>${escape(change.source)}</td><td>${escape(change.label)}</td><td class="comparison-before">${escape(value(change.before))}</td><td class="comparison-after">${escape(value(change.after))}</td></tr>`).join('');
  }).join('')||`<tr><td colspan="6">${data.periods.some(p=>p.available)?'ไม่พบรายการที่ตรงตัวกรอง — รอบนี้อาจไม่มีข้อมูลเปลี่ยนแปลง':'ยังไม่มีชุดข้อมูลสองรอบสำหรับเปรียบเทียบ'}</td></tr>`;
  el('comparison-count').textContent=`พบ ${shown.length.toLocaleString('th-TH')} บริษัท · แยกแถวตามช่องข้อมูลที่เปลี่ยน`;
  el('comparison-page').textContent=`หน้า ${page+1} / ${pages}`;el('comparison-prev').disabled=page===0;el('comparison-next').disabled=page>=pages-1;el('comparison-export').disabled=!shown.length;
 }
 el('providers-list-mode').addEventListener('click',()=>mode(false));el('providers-compare-mode').addEventListener('click',()=>{mode(true);void load();});
 for(const id of ['providers-list-mode','providers-compare-mode'])el(id).addEventListener('keydown',e=>{if(['ArrowLeft','ArrowRight','Home','End'].includes(e.key)){e.preventDefault();const compare=e.key==='Home'?false:e.key==='End'?true:!open;mode(compare);el(compare?'providers-compare-mode':'providers-list-mode').focus();if(compare)void load();}});
 for(const id of ['comparison-base','comparison-source'])el(id).addEventListener('change',()=>load());
 for(const id of ['comparison-status','comparison-scope','comparison-search'])el(id).addEventListener(id==='comparison-search'?'input':'change',()=>render(true));
 el('comparison-reload').addEventListener('click',()=>load());
 el('comparison-prev').addEventListener('click',()=>{if(page){page--;render();}});el('comparison-next').addEventListener('click',()=>{if((page+1)*pageSize<shown.length){page++;render();}});
 el('comparison-export').addEventListener('click',()=>{
  if(!shown.length)return;
  const values=[];
  for(const company of shown)for(const change of company.changes.length?company.changes:[{source:company.sources.join(' + '),label:'รายละเอียดผู้ให้บริการ',before:company.before,after:company.after}])values.push([labels[company.status],company.name,company.taxId,change.source,change.label,change.before??'',change.after??'']);
  try{ExcelExport.download([],{จำนวนบริษัท:shown.length,ฐานเปรียบเทียบ:data.base==='baseline'?'ข้อมูลตั้งต้นที่เก็บไว้':'รอบก่อนหน้า',ขอบเขต:el('comparison-scope').value==='all'?'รวมยอดผู้สนใจ PEA':'รายละเอียดผู้ให้บริการ',รอบข้อมูล:data.periods.map(p=>`${p.source}: ${p.previousAt||'ไม่มีข้อมูล'} → ${p.currentAt||'ไม่มีข้อมูล'}`).join(' | '),หมายเหตุ:'ไม่พบในรอบล่าสุดหมายถึงไม่ปรากฏในชุดข้อมูลที่ดึง ไม่ได้ยืนยันว่าบริษัทเลิกกิจการ ส่งออกครบทุกหน้าตามตัวกรอง'},'เปรียบเทียบการอัปเดตผู้ให้บริการ.xlsx',{headers:['สถานะ','บริษัท','เลขผู้เสียภาษี','แหล่งข้อมูล','ข้อมูลที่เปลี่ยน','ก่อนอัปเดต','หลังอัปเดต'],values,widths:[24,50,22,16,28,80,80]});el('comparison-message').textContent=`ส่งออก ${shown.length.toLocaleString('th-TH')} บริษัท ${values.length.toLocaleString('th-TH')} แถวแล้ว`;}catch{el('comparison-message').textContent='ส่งออกไม่สำเร็จ กรุณาลองอีกครั้ง';}
 });
 document.addEventListener('weekly-history-change',()=>{data=null;if(open&&!el('providers-panel').hidden)void load();});
 mode(open);
 return {refreshIfOpen(){if(open)void load();},isOpen:()=>open};
})();
