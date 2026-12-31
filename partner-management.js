/* Separate Super Admin partner directories and delivery onboarding. */
(()=>{
'use strict';
const P=DormedsApp.prototype,byId=id=>document.getElementById(id);
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const say=(id,msg)=>{const el=byId(id);if(el)el.textContent=msg;};
const labels={pharmacy:'Pharmacies',physio:'Physiotherapy centres',lab:'Laboratories',delivery:'Delivery partners'};
const field=(label,name,type='text',attrs='')=>'<label style="display:block;margin:10px 0">'+label+'<input class="inp" name="'+name+'" type="'+type+'" '+attrs+'></label>';
const card=(title,html)=>'<section class="sa-card" style="margin-bottom:16px"><h2>'+title+'</h2>'+html+'</section>';
const refresh='<button class="btn btn-g btn-sm" onclick="A.route()">Refresh</button>';
const err=()=>'<p role="alert">Unable to load this section. Apply migration 019 if not yet installed, or retry the connection.</p>'+refresh;
const row=(title,sub,status,kind,id,removed)=>'<article class="card" style="margin:10px 0;padding:16px"><h3>'+esc(title)+'</h3><p>'+esc(sub)+'</p><p><strong>'+esc(status)+'</strong></p>'+(!removed?'<button class="btn btn-g btn-sm" style="color:#e34e5f" data-kind="'+esc(kind)+'" data-id="'+esc(id)+'" onclick="A.saRemovePartner(this.dataset.kind,this.dataset.id,this)">Remove partner</button>':'<p>Archived · not available to customers</p>')+'</article>';
// Pharmacy inspection uses the approved request linked by pharmacy_id, not an email guess.
const pharmacyDate=v=>v&&Number.isFinite(Date.parse(v))?new Date(v).toLocaleString('en-IN',{timeZone:'Asia/Kolkata'}):'Not recorded';
const detail=(title,value)=>'<div style="min-width:0"><dt style="font-size:12px;color:#B1A9C8">'+esc(title)+'</dt><dd style="margin:4px 0 0;overflow-wrap:anywhere;color:#F1F5F9">'+esc(value||'Not recorded')+'</dd></div>';
P.saPharmacyDirectory=async function(){
 const sb=window.supabase;
 const [list,applications,accounts]=await Promise.all([
  sb.from('partner_pharmacies').select('id,owner_user_id,name,address,phone,latitude,longitude,active,is_open,open_until,created_at,removed_at').order('name'),
  sb.from('pharmacy_registration_requests').select('id,pharmacy_id,applicant_user_id,email,owner_name,licence_reference,name,address,phone,latitude,longitude,created_at,reviewed_at').eq('status','approved').order('reviewed_at',{ascending:false}),
  sb.from('user_profiles').select('user_id,full_name,role,status').eq('role','pharmacy').order('full_name')
 ]);
 if(list.error)throw list.error;
 const rows=list.data||[],approved=new Map(),profiles=new Map((accounts.data||[]).map(u=>[u.user_id,u]));
 for(const r of applications.data||[]) if(r.pharmacy_id&&!approved.has(r.pharmacy_id))approved.set(r.pharmacy_id,r);
 const state=p=>p.removed_at?'archived':p.active?'active':'inactive';
 const count=k=>rows.filter(p=>state(p)===k).length;
 const badge=(label,kind)=>'<span style="font-size:12px;font-weight:700;border:1px solid '+(kind==='active'?'#22C55E':kind==='inactive'?'#F59E0B':'#8B5CF6')+';color:'+(kind==='active'?'#86EFAC':kind==='inactive'?'#FCD34D':'#C4B5FD')+';background:rgba(0,0,0,.18);padding:5px 10px;border-radius:999px;white-space:nowrap">'+esc(label)+'</span>';
 const cards=rows.map(p=>{
  const r=approved.get(p.id),u=profiles.get(p.owner_user_id),k=state(p),verified=!!r?.licence_reference;
  const owner=r?.owner_name||u?.full_name||'Not recorded';
  const enabled=u?.status==='active';
  const open=p.active&&enabled&&p.is_open&&Date.parse(p.open_until)>Date.now();
  const searchable=[p.name,p.id,p.address,p.phone,owner,r?.email,r?.licence_reference].filter(Boolean).join(' ').toLowerCase();
  const coords=Number.isFinite(p.latitude)&&Number.isFinite(p.longitude)?p.latitude+', '+p.longitude:'';
  const headline=k==='active'?'Active':k==='inactive'?'Inactive':'Archived';
  return '<article data-pharmacy-entry data-state="'+k+'" data-search="'+esc(searchable)+'" class="card" style="padding:16px;margin:10px 0;background:#100D20;color:#F1F5F9;border-color:#312947">'+
    '<div style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px;flex-wrap:wrap"><div style="flex:1;min-width:150px"><h3 style="margin:0 0 6px;color:#F1F5F9;font-size:18px">'+esc(p.name)+'</h3><p style="color:#B1A9C8;overflow-wrap:anywhere">'+esc(p.address)+'</p><p style="margin-top:7px;overflow-wrap:anywhere">Licence: '+esc(verified?r.licence_reference:applications.error?'Unable to load':'Not recorded')+'</p></div><div style="display:flex;gap:6px;flex-wrap:wrap">'+badge(headline,k)+(k==='active'&&!enabled?badge('Staff access unavailable','inactive'):'')+'</div></div>'+
    '<details style="margin-top:12px;border-top:1px solid #312947;padding-top:12px"><summary style="cursor:pointer;font-weight:700;color:#93C5FD;padding:5px 0">Inspect full pharmacy details</summary>'+
    '<dl style="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(185px,100%),1fr));gap:14px;padding:14px 0">'+
    detail('Pharmacy ID',p.id)+detail('Application ID',r?.id)+detail('Owner / responsible pharmacist',owner)+detail('Registered email',r?.email)+detail('Drug licence reference',r?.licence_reference)+detail('Public contact number',p.phone)+detail('Staff account status',accounts.error?'Unable to load':u?.status||'Not available')+detail('Current pharmacy address',p.address)+detail('Map coordinates',coords)+detail('Application submitted (IST)',pharmacyDate(r?.created_at))+detail('Approval date (IST)',pharmacyDate(r?.reviewed_at))+detail('Directory created (IST)',pharmacyDate(p.created_at))+detail('Opening status',open?'Reported open':'Closed / not reported open')+
    (r?detail('Original application pharmacy name',r.name)+detail('Original application address',r.address)+detail('Original application contact',r.phone)+detail('Original application map coordinates',Number.isFinite(r.latitude)&&Number.isFinite(r.longitude)?r.latitude+', '+r.longitude:''):'')+
    (p.removed_at?detail('Archived (IST)',pharmacyDate(p.removed_at)):'')+'</dl>'+
    (!verified?'<p style="color:#FCD34D">No linked approved licence record is available. Verify the licence independently; do not assume it was verified.</p>':'<p style="color:#B1A9C8">Licence reference from the approved application; the platform does not independently verify its validity.</p>')+
    (coords?'<a style="display:inline-block;color:#93C5FD;margin:12px 0" href="https://www.google.com/maps/search/?api=1&amp;query='+encodeURIComponent(coords)+'" target="_blank" rel="noopener noreferrer">Open pharmacy location in Google Maps</a>':'')+
    '</details><div style="display:flex;flex-wrap:wrap;gap:8px;margin-top:12px">'+
    (k==='archived'?'<p style="color:#C4B5FD">Archived — cannot be reactivated here.</p>':
    '<button type="button" class="btn '+(k==='active'?'btn-g':'btn-p')+' btn-sm" data-id="'+esc(p.id)+'" data-name="'+esc(p.name)+'" data-active="'+(k==='active'?'false':'true')+'" onclick="A.saSetPharmacyActive(this)" '+(k==='inactive'&&!enabled?'disabled title="Active approved staff account required"':'')+'>'+(k==='active'?'Deactivate':'Activate')+'</button><button type="button" class="btn btn-g btn-sm" style="color:#FCA5A5" data-kind="pharmacy" data-id="'+esc(p.id)+'" onclick="A.saRemovePartner(this.dataset.kind,this.dataset.id,this)">Remove partner</button>')+'</div></article>';
 }).join('');
 return card('Registered pharmacies ('+rows.length+')','<div id="dm-pharmacy-directory" style="color:#F1F5F9"><div style="display:flex;gap:8px;flex-wrap:wrap;margin:12px 0">'+badge(count('active')+' active','active')+badge(count('inactive')+' inactive','inactive')+badge(count('archived')+' archived','archived')+'</div>'+
  '<p style="color:#B1A9C8;margin-bottom:12px">Deactivate to hide a pharmacy from customer search and new stock availability without deleting its records. Remove partner also revokes staff access.</p>'+
  '<div style="display:flex;flex-wrap:wrap;gap:10px;align-items:end;margin-bottom:12px"><label style="flex:2;min-width:180px;color:#E2D9F3">Search pharmacies<input id="dm-pharmacy-directory-search" class="sa-inp-dark" type="search" placeholder="Name, licence, owner, email, ID…" oninput="A.saFilterPharmacies()"></label><label style="flex:1;min-width:130px;color:#E2D9F3">Status<select id="dm-pharmacy-directory-status" class="sa-inp-dark" onchange="A.saFilterPharmacies()"><option value="all">All pharmacies</option><option value="active">Active</option><option value="inactive">Inactive</option><option value="archived">Archived</option></select></label>'+refresh+'</div>'+
  (applications.error||accounts.error?'<p role="alert" style="color:#FCD34D">Some registration or staff details could not be loaded. Refresh to retry.</p>':'')+
  '<p id="dm-pharmacy-directory-count" role="status" style="color:#B1A9C8">'+rows.length+' pharmacies</p><p id="dm-pharmacy-directory-action" role="status"></p>'+
  (cards||'<p style="padding:15px 0;color:#B1A9C8">No registered pharmacies yet. Approved applicants will appear here.</p>')+'</div>');
};
P.saFilterPharmacies=function(){
 const root=byId('dm-pharmacy-directory');if(!root)return;
 const q=(byId('dm-pharmacy-directory-search')?.value||'').trim().toLowerCase(),state=byId('dm-pharmacy-directory-status')?.value||'all';
 let visible=0;
 for(const node of root.querySelectorAll('[data-pharmacy-entry]')){
  const show=(state==='all'||node.dataset.state===state)&&node.dataset.search.includes(q);
  node.hidden=!show;node.style.display=show?'':'none';if(show)visible++;
 }
 say('dm-pharmacy-directory-count',visible+' matching pharmacies');
};
P.saSetPharmacyActive=async function(button){
 const id=button?.dataset.id,active=button?.dataset.active==='true';
 if(!id||!['true','false'].includes(button.dataset.active)||this._pharmacyActiveBusy)return;
 if(!window.confirm(active?'Activate this pharmacy? Verify its licence and staff account before making it discoverable.':'Deactivate this pharmacy? It will no longer appear in customer searches. Its records and staff account will be retained.'))return;
 this._pharmacyActiveBusy=true;button.disabled=true;
 try{
  const {data,error}=await window.supabase.from('partner_pharmacies').update({active,is_open:false,open_until:null}).eq('id',id).is('removed_at',null).eq('active',!active).select('id,active,is_open,open_until').maybeSingle();
  if(error)throw error;
  if(!data||data.id!==id||data.active!==active||data.is_open||data.open_until!==null)throw Error('Change was not confirmed. Refresh before retrying.');
  this.toast(active?'Pharmacy activated. Staff must mark it open separately.':'Pharmacy deactivated. Customer listing hidden.','success');await this.route();
 }catch(e){say('dm-pharmacy-directory-action',e.message||'Unable to save status. Refresh before retrying.');this.toast('Pharmacy status not confirmed.','error');}
 finally{this._pharmacyActiveBusy=false;button.disabled=false;}
};
P.saPartnerManagement=async function(kind){
 if(!Object.hasOwn(labels,kind))return '';
 const sb=window.supabase;
 try{
  if(kind==='delivery'){
   const [req,people]=await Promise.all([sb.from('delivery_registration_requests').select('*').order('created_at',{ascending:false}),sb.from('user_profiles').select('*').eq('role','delivery').order('created_at',{ascending:false})]);
   if(req.error||people.error)throw req.error||people.error;
   const requests=req.data||[],partners=people.data||[];
   return card('Delivery registration requests ('+requests.filter(r=>r.status==='pending').length+' pending)',refresh+(requests.map(r=>'<article class="card" style="padding:14px;margin:10px 0"><h3>'+esc(r.full_name)+'</h3><p>'+esc(r.email)+' · '+esc(r.phone)+'</p><p>'+esc(r.area)+' · '+esc(r.status)+'</p>'+(r.licence_path?'<button type="button" class="btn btn-g btn-sm" data-path="'+esc(r.licence_path)+'" onclick="A.saViewDeliveryLicence(this)">Open driving licence (private)</button>':'<p>Licence not uploaded.</p>')+(r.status==='pending'?'<div style="display:grid;gap:8px;margin:10px 0"><label><input type="checkbox" name="licence_verified"> I inspected the original driving licence and verified validity.</label><label><input type="checkbox" name="identity_verified"> I verified identity in person using a permitted alternative ID. No Aadhaar number retained.</label></div><button class="btn btn-p btn-sm" data-id="'+esc(r.id)+'" onclick="A.saReviewDelivery(this,true)">Approve & activate</button> <button class="btn btn-g btn-sm" data-id="'+esc(r.id)+'" onclick="A.saReviewDelivery(this,false)">Reject</button>':r.licence_verified_at&&r.identity_verified_at?'<p>Licence and identity reviewed.</p>':'')+'</article>').join('')||'<p>No applications yet.</p>'))+
   card('Registered delivery partners ('+partners.filter(p=>p.status==='active'&&!p.partner_removed_at).length+' active)',partners.map(p=>row(p.full_name,p.contact_phone||p.phone||'',p.partner_removed_at?'Removed':p.status,'delivery',p.user_id,p.partner_removed_at)).join('')||'<p>No registered delivery partners.</p>')+
   card('Rider onboarding','<p>New riders must submit a verified email and driving licence, then complete in-person identity verification. Direct email approval cannot bypass these checks.</p><a class="btn btn-g" href="#/delivery-register">Delivery registration</a>');
  }
  if(kind==='pharmacy'){const requests=await this.saAccessManagement(kind);try{return await this.saPharmacyDirectory()+requests;}catch(e){return card('Registered pharmacies',err())+requests;}}
  const listings=await sb.from('service_centres').select('*').eq('category',kind).order('name');
  const requests=await this.saAccessManagement(kind);
  if(listings.error)return card('Registered '+labels[kind].toLowerCase(),err())+requests;
  const records=listings.data||[],today=new Date(Date.now()+19800000).toISOString().slice(0,10);
  const isActive=p=>!p.removed_at&&(p.subscription_status==='active'&&p.subscription_end>=today);
  return card('Registered '+labels[kind].toLowerCase()+' ('+records.filter(isActive).length+' listed)',refresh+'<p>Remove a partner to stop new customer discovery and revoke staff access. Past booking records are retained.</p>'+
    (records.map(p=>row(p.name,[p.address,p.phone].filter(Boolean).join(' · '),p.removed_at?'Removed':isActive(p)?'Listed':'Not listed',kind,p.id,p.removed_at)).join('')||'<p>No partners registered yet.</p>'))+requests;
 }catch(e){return card(labels[kind],err());}
};
P.saRemovePartner=async function(kind,id,button){
 if(!Object.hasOwn(labels,kind)||!id||this._removePartnerBusy)return;
 if(!window.confirm('Remove this partner? It will stop appearing in new customer searches and lose staff access. Existing bookings and reports will be retained; follow up on any open appointments first.'))return;
 this._removePartnerBusy=true;if(button)button.disabled=true;
 try{
  const {data,error}=await window.supabase.rpc('dormeds_remove_partner',{p_kind:kind,p_id:id});
  if(error||data!==true)throw error||Error('Removal was not confirmed');
  this.toast('Partner removed from active directory. History retained.','success');await this.route();
 }catch(e){this.toast(esc(e.message||'Removal could not be verified. Refresh before retrying.'),'error');}
 finally{this._removePartnerBusy=false;if(button)button.disabled=false;}
};
P.saViewDeliveryLicence=async function(btn){
 btn.disabled=true;
 try{
  const {data,error}=await window.supabase.storage.from('delivery-licences').createSignedUrl(btn.dataset.path,60);
  if(error||!data?.signedUrl)throw error||Error('File unavailable');
  const a=document.createElement('a');a.href=data.signedUrl;a.target='_blank';a.rel='noopener noreferrer';a.className='btn btn-g btn-sm';a.textContent='View licence (link valid 60 seconds)';btn.after(a);
  setTimeout(()=>a.remove(),60000);
 }catch(e){this.toast(e.message||'Unable to open document','error');}finally{btn.disabled=false;}
};
P.saReviewDelivery=async function(btn,approve){
 const root=btn.closest('article'),licence=!!root?.querySelector('[name="licence_verified"]')?.checked,identity=!!root?.querySelector('[name="identity_verified"]')?.checked;
 if(this._deliveryReviewBusy)return;
 if(approve&&(!licence||!identity)){this.toast('Verify licence and alternate identity before approval.','error');return;}
 if(!window.confirm(approve?'Activate this verified delivery account?':'Reject this delivery application?'))return;
 this._deliveryReviewBusy=true;btn.disabled=true;
 try{const {data,error}=await window.supabase.rpc('dormeds_review_delivery_request',{p_request:btn.dataset.id,p_approve:approve,p_licence_verified:licence,p_identity_verified:identity});if(error||!data)throw error||Error('Decision not confirmed');this.toast(approve?'Delivery partner approved and active':'Request rejected','success');await this.route();}
 catch(e){this.toast(esc(e.message||'Unable to verify decision. Refresh before retrying.'),'error');}
 finally{this._deliveryReviewBusy=false;btn.disabled=false;}
};

const landing=P.viewStaffLanding;
P.viewStaffLanding=function(app,profile){landing.apply(this,arguments);if(!profile||profile.role==='customer')app.querySelector('.land-content')?.insertAdjacentHTML('beforeend','<div class="card" style="padding:16px;margin-top:16px"><h3>Become a delivery partner</h3><button class="btn btn-p btn-block" onclick="location.hash=\'#/delivery-register\'">Register / Check application</button></div>');};
const login=P.viewLogin;
P.viewLogin=function(app,role){login.apply(this,arguments);if(role==='delivery')app.querySelector('.login-card')?.insertAdjacentHTML('beforeend','<button class="btn btn-p btn-block" onclick="location.hash=\'#/delivery-register\'">Register delivery partner / Check application</button>');};
const href=()=>location.origin+location.pathname+'#/delivery-register';
P.viewDeliveryAuth=function(app){
 const register=this._deliveryAuthMode==='register';
 app.innerHTML='<div class="login"><div class="login-card"><h2>'+ (register?'Create delivery applicant account':'Delivery partner registration / sign in')+'</h2><p>Use a dedicated email. Verification and Super Admin approval are required.</p><form onsubmit="event.preventDefault();A.submitDeliveryAuth(this)">'+(register?field('Full name','full_name','text','required maxlength="120"'):'')+'<label>Email<input class="inp" id="dm-delivery-email" name="email" type="email" autocomplete="email" required maxlength="254" value="'+esc(this._deliveryEmailHint||'')+'"></label>'+field('Password','password','password','required '+(register?'minlength="8" autocomplete="new-password"':'autocomplete="current-password"'))+'<p id="dm-delivery-auth-status" role="status"></p><button type="submit" class="btn btn-p btn-block">'+(register?'Create account':'Sign in / Check application')+'</button></form><button class="btn btn-g btn-block" onclick="A._deliveryAuthMode=A._deliveryAuthMode===\'register\'?\'login\':\'register\';A.viewDeliveryAuth(document.getElementById(\'app\'))">'+(register?'Already registered? Sign in':'New partner? Create account')+'</button><button class="btn btn-g btn-block" onclick="A.sendDeliveryLink(false)">Resend verification email</button><button class="btn btn-g btn-block" onclick="A.sendDeliveryLink(true)">Forgot password</button><button class="btn btn-g btn-block" onclick="location.hash=\'#/portals\'">Back to staff portal</button></div></div>';
};
P.submitDeliveryAuth=async function(form){
 if(this._authBusy||!form.reportValidity())return;
 const btn=form.querySelector('button'),email=form.elements.email.value.trim(),password=form.elements.password.value,register=this._deliveryAuthMode==='register';
 this._deliveryEmailHint=email;this._authBusy=true;btn.disabled=true;
 try{
  const auth=window.supabase.auth,{data,error}=register?await auth.signUp({email,password,options:{data:{full_name:form.elements.full_name.value.trim(),dormeds_onboarding:'delivery'},emailRedirectTo:href()}}):await auth.signInWithPassword({email,password});
  if(register&&this.duplicateSignup(data,error)){this._deliveryAuthMode='login';this.viewDeliveryAuth(byId('app'));say('dm-delivery-auth-status','Email already registered. Sign in or use Forgot password.');return;}
  if(error)throw error;
  if(!data?.session){this._deliveryAuthMode='login';this.viewDeliveryAuth(byId('app'));say('dm-delivery-auth-status','Verify the email, then sign in to submit your application. Resend if needed.');return;}
  const profile=await this._refreshAuthenticatedProfile();
  if(!profile){say('dm-delivery-auth-status',this._staffAccessIssue||'Unable to verify account.');return;}
  await this.viewDeliveryRegistration(byId('app'),profile);
 }catch(e){say('dm-delivery-auth-status',e.message||'Unable to sign in.');}finally{this._authBusy=false;btn.disabled=false;}
};
P.sendDeliveryLink=async function(reset){
 const input=byId('dm-delivery-email');if(!input?.reportValidity()||this._authBusy)return;
 this._authBusy=true;
 try{const auth=window.supabase.auth,email=input.value.trim(),{error}=reset?await auth.resetPasswordForEmail(email,{redirectTo:location.origin+location.pathname+'#/delivery-password-reset'}):await auth.resend({type:'signup',email,options:{emailRedirectTo:href()}});say('dm-delivery-auth-status',error?'Unable to send email. Retry later.':'If eligible, check your email and open the link in this browser.');}catch{say('dm-delivery-auth-status','Unable to send email.');}finally{this._authBusy=false;}
};
P.viewDeliveryPasswordReset=function(app){
 app.innerHTML='<div class="login"><div class="login-card"><h2>Set delivery password</h2><form onsubmit="event.preventDefault();A.saveDeliveryPassword(this)">'+field('Password','password','password','required minlength="8" autocomplete="new-password"')+field('Confirm password','confirm','password','required minlength="8" autocomplete="new-password"')+'<button class="btn btn-p btn-block">Save password</button><p id="dm-delivery-reset-status"></p></form></div></div>';
};
P.saveDeliveryPassword=async function(form){
 if(this._authBusy||!form.reportValidity())return;
 const password=form.elements.password.value;
 if(password!==form.elements.confirm.value){say('dm-delivery-reset-status','Passwords must match.');return;}
 this._authBusy=true;
 try{const {error}=await window.supabase.auth.updateUser({password});if(error)throw error;location.hash='#/delivery-register';}catch(e){say('dm-delivery-reset-status',e.message||'Password could not be updated.');}finally{this._authBusy=false;}
};
P.viewDeliveryRegistration=async function(app,profile){
 if(!profile){this.viewDeliveryAuth(app);return;}
 if(profile.role==='delivery'){location.hash='#/delivery/home';return;}
 if(profile.role!=='customer'){this.viewStaffStatus('Dedicated delivery account required','Sign out and use a separate verified email.',true);return;}
 app.innerHTML='<div class="login"><div class="login-card"><h2>Delivery partner registration</h2><div id="dm-delivery-application" role="status">Checking application…</div><button class="btn btn-g btn-block" onclick="A.route()">Refresh status</button><button class="btn btn-g btn-block" onclick="A.staffPortalSignOut()">Sign out</button></div></div>';
 const root=byId('dm-delivery-application');
 try{const {data,error}=await window.supabase.from('delivery_registration_requests').select('id,status,created_at').eq('applicant_user_id',profile.user_id).order('created_at',{ascending:false});if(root!==byId('dm-delivery-application'))return;if(error)throw error;
 const rows=data||[],status=rows[0]?.status;
 root.innerHTML=rows.map(r=>'<p>Request '+esc(r.id)+' · '+esc(r.status)+'</p>').join('')+(status==='pending'||status==='approved'||status==='removed'?'':'<form onsubmit="event.preventDefault();A.submitDeliveryApplication(this)">'+field('Full name','full_name','text','required maxlength="120"')+field('Mobile number','phone','tel','required pattern="[+]?[0-9]{10,15}"')+field('Delivery area / city','area','text','required maxlength="250"')+'<label>Driving licence (PDF, JPG, PNG; max 5 MB)<input class="inp" name="licence" type="file" accept="application/pdf,image/jpeg,image/png" required></label><p>Identity verification: bring an original permitted alternate government ID for in-person review. Do not upload Aadhaar or other identity documents here. Optional masked Aadhaar verification is not enabled.</p><label><input type="checkbox" name="document_consent" required> I agree to private storage of my driving licence for DORMEDS Super Admin verification.</label><button class="btn btn-p btn-block">Submit request for approval</button><p id="dm-delivery-apply-status" role="status"></p></form>');
 }catch(e){root.textContent=e.message||'Unable to load registration. Refresh to retry.';}
};
P.submitDeliveryApplication=async function(form){
 if(this._deliveryApplyBusy||!form.reportValidity())return;
 this._deliveryApplyBusy=true;const btn=form.querySelector('button');btn.disabled=true;
 try{
 const sb=window.supabase,file=form.elements.licence.files[0],ext={'application/pdf':'pdf','image/jpeg':'jpg','image/png':'png'}[file?.type];
 if(!file||!ext||file.size<1||file.size>5242880||!form.elements.document_consent.checked)throw Error('Choose a PDF/JPG/PNG licence up to 5 MB and confirm consent.');
 const {data:auth,error:authError}=await sb.auth.getUser();if(authError||!auth?.user)throw Error('Sign in again.');
 const path=auth.user.id+'/licence_'+crypto.randomUUID()+'.'+ext;
 say('dm-delivery-apply-status','Uploading licence privately…');
 const uploaded=await sb.storage.from('delivery-licences').upload(path,file,{contentType:file.type,upsert:false});if(uploaded.error)throw uploaded.error;
 const {data,error}=await sb.rpc('dormeds_delivery_apply',{p_name:form.elements.full_name.value.trim(),p_phone:form.elements.phone.value.trim(),p_area:form.elements.area.value.trim(),p_licence_path:path});if(error||!data)throw error||Error('Request not confirmed');await this.route();
 }
 catch(e){say('dm-delivery-apply-status',e.message||'Unable to verify request. Refresh status.');}finally{this._deliveryApplyBusy=false;btn.disabled=false;}
};
})();
