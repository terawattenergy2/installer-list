'use strict';
const ProviderDetails=(()=>{
 const dialog=document.getElementById('provider-detail-dialog'),body=document.getElementById('provider-detail-body');
 function button(taxId,name){return `<button type="button" class="company-detail-link" data-provider-tax="${escapeHTML(taxId)}">${escapeHTML(name)}<span class="company-detail-hint">ดูข้อมูลและติดต่อ ↗</span></button>`;}
 function show(taxId){
  const company=matching({search:'',province:'',source:'',channel:'',type:''}).find(v=>v.registration===taxId);
  body.innerHTML=company?`<p class="provider-detail-notice">ข้อมูลติดต่อปัจจุบันที่บันทึกบนเว็บ · MEA ${escapeHTML(DIRECTORY_META.meaUpdatedAt)} · PEA ${escapeHTML(DIRECTORY_META.peaUpdatedAt)}<br>ยอดในตารางรายสัปดาห์เป็นข้อมูลของสัปดาห์ที่เลือก</p>${card(company)}`:`<p>ไม่พบรายละเอียดปัจจุบันของเลขผู้เสียภาษี ${escapeHTML(taxId)} ในรายชื่อที่บันทึกไว้ บริษัทนี้อาจมีเฉพาะในประวัติเก่า</p>`;
  if(!dialog.open)dialog.showModal();
 }
 document.addEventListener('click',event=>{const trigger=event.target.closest?.('[data-provider-tax]');if(trigger)show(trigger.dataset.providerTax);});
 document.getElementById('provider-detail-close').addEventListener('click',()=>dialog.close());
 dialog.addEventListener('click',event=>{if(event.target===dialog){const box=dialog.getBoundingClientRect();if(event.clientX<box.left||event.clientX>box.right||event.clientY<box.top||event.clientY>box.bottom)dialog.close();}});
 return {button,show};
})();
