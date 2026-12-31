/* Partner weekly business hours. Does not modify appointments or inventory. */
(() => {
'use strict';
const P=DormedsApp.prototype;
const days=['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
const byId=id=>document.getElementById(id);
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const status=v=>v===true?'Open now':v===false?'Closed now':'Hours not set';
const formRows=hours=>days.map((day,i)=>{
 const d=hours?.[i]||{mode:'closed',start:'09:00',end:'21:00'};
 return '<div data-hours-row style="display:grid;grid-template-columns:repeat(auto-fit,minmax(105px,1fr));gap:8px;align-items:end;margin:8px 0"><strong>'+day+'</strong><label>Schedule<select class="inp" aria-label="'+day+' schedule" name="mode'+i+'" onchange="A.toggleBusinessHourRow(this.form,'+i+')">'+[['closed','Closed'],['hours','Open hours'],['all_day','24 hours']].map(([v,l])=>'<option value="'+v+'" '+(d.mode===v?'selected':'')+'>'+l+'</option>').join('')+'</select></label><label>Opens<input class="inp" type="time" aria-label="'+day+' opens" name="start'+i+'" value="'+esc(d.start||'09:00')+'" '+(d.mode==='hours'?'required':'disabled')+'></label><label>Closes<input class="inp" type="time" aria-label="'+day+' closes" name="end'+i+'" value="'+esc(d.end||'21:00')+'" '+(d.mode==='hours'?'required':'disabled')+'></label></div>';
}).join('');
P.toggleBusinessHourRow=function(form,i){const on=form.elements['mode'+i].value==='hours';for(const k of ['start','end']){const input=form.elements[k+i];input.disabled=!on;input.required=on;}};
P.copyBusinessHours=function(form){const f=form.elements;for(let i=0;i<7;i++){if(i===1)continue;for(const k of ['mode','start','end'])f[k+i].value=f[k+1].value;this.toggleBusinessHourRow(form,i);}};
P._showBusinessHours=function(host,data){
 const form='<form id="dm-business-hours-form" onsubmit="event.preventDefault();A.saveBusinessHours(this)">'+formRows(data.hours)+'<button type="button" class="btn btn-g btn-sm" onclick="A.copyBusinessHours(this.form)">Copy Monday to all days</button> <button type="submit" class="btn btn-p">Save weekly opening hours</button><p data-hours-message role="status" aria-live="polite"></p></form>';
 host.innerHTML='<h3>Weekly business hours (IST)</h3><p><strong data-hours-status>'+esc(data.hours?status(data.open_now):'Hours not configured')+'</strong></p><p>Set your actual hours once. The customer app automatically shows open or closed. For overnight hours, choose a closing time earlier than the opening time. This does not change appointment request slots.</p>'+(!data.hours?'<p>No schedule saved. Select your working days and actual times before saving.</p>':'')+form;
 const manual=host.parentElement?.querySelector('[data-manual-hours]');if(manual)manual.hidden=Array.isArray(data.hours);
};
P._loadBusinessHours=async function(parent){
 const uid=this.user?.id;if(!parent?.isConnected||!uid||parent.querySelector('[data-business-hours]'))return;
 const host=document.createElement('section');host.className='dm-care-card card';host.dataset.businessHours='';host.style.cssText='padding:16px;margin:12px 0';host.innerHTML='<h3>Weekly business hours (IST)</h3><p>Loading hours…</p>';parent.prepend(host);
 try{
  const {data,error}=await window.supabase.rpc('dormeds_get_my_business_hours');
  if(!host.isConnected||uid!==this.user?.id)return;
  if(error||!data){host.innerHTML='<h3>Weekly business hours (IST)</h3><p>Business hours are not available yet. Refresh after the database update.</p>';return;}
  this._showBusinessHours(host,data);
 }catch{if(host.isConnected&&uid===this.user?.id)host.innerHTML='<p>Could not load business hours. Refresh and retry.</p>';}
};
P.saveBusinessHours=async function(form){
 if(!form?.isConnected||form!==byId('dm-business-hours-form')||!form.reportValidity())return;
 const uid=this.user?.id,host=form.closest('[data-business-hours]'),notice=form.querySelector('[data-hours-message]'),btn=form.querySelector('[type=submit]');
 if(!host||!uid||btn.disabled)return;
 const hours=days.map((_,i)=>{const f=form.elements,mode=f['mode'+i].value;return mode==='hours'?{mode,start:f['start'+i].value,end:f['end'+i].value}:{mode};});
 if(hours.some(d=>d.mode==='hours'&&(!d.start||!d.end||d.start===d.end))){notice.textContent='Opening and closing times must differ. For full-day service, select 24 hours.';return;}
 btn.disabled=true;notice.textContent='Saving…';
 try{
  const {data,error}=await window.supabase.rpc('dormeds_save_my_business_hours',{p_hours:hours});
  if(!host.isConnected||uid!==this.user?.id)return;
  if(error||!data){notice.textContent='Unable to save hours. Check your access and retry.';return;}
  this._showBusinessHours(host,data);host.querySelector('[data-hours-message]').textContent='Weekly hours saved. Customer status will update automatically.';this.toast('Business hours saved','success');
 }catch{if(host.isConnected)notice.textContent='Unable to save hours. Retry.';}
 finally{btn.disabled=false;}
};
const pharmacy=P.loadPartnerStaff;
if(typeof pharmacy==='function')P.loadPartnerStaff=async function(){const uid=this.user?.id;const out=await pharmacy.apply(this,arguments);const root=byId('partner-staff-panel');if(root&&uid===this.user?.id&&root.querySelector('#dm-priced-stock-form'))await this._loadBusinessHours(root);return out;};
const centre=P.viewServiceCentreBookings;
if(typeof centre==='function')P.viewServiceCentreBookings=async function(app){const uid=this.user?.id;const out=await centre.apply(this,arguments);const host=app?.querySelector('.main-body.page');if(uid&&uid===this.user?.id&&host&&location.hash.startsWith('#/service-centre/'))await this._loadBusinessHours(host);return out;};
})();