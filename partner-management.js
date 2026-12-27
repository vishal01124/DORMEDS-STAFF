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
P.saPartnerManagement=async function(kind){
 if(!Object.hasOwn(labels,kind))return '';
 const sb=window.supabase;
 try{
  if(kind==='delivery'){
   const [req,people]=await Promise.all([sb.from('delivery_registration_requests').select('*').order('created_at',{ascending:false}),sb.from('user_profiles').select('*').eq('role','delivery').order('created_at',{ascending:false})]);
   if(req.error||people.error)throw req.error||people.error;
   const requests=req.data||[],partners=people.data||[];
   return card('Delivery registration requests ('+requests.filter(r=>r.status==='pending').length+' pending)',refresh+(requests.map(r=>'<article class="card" style="padding:14px;margin:10px 0"><h3>'+esc(r.full_name)+'</h3><p>'+esc(r.email)+' · '+esc(r.phone)+'</p><p>'+esc(r.area)+' · '+esc(r.status)+'</p>'+(r.status==='pending'?'<button class="btn btn-p btn-sm" data-id="'+esc(r.id)+'" onclick="A.saReviewDelivery(this,true)">Approve</button> <button class="btn btn-g btn-sm" data-id="'+esc(r.id)+'" onclick="A.saReviewDelivery(this,false)">Reject</button>':'')+'</article>').join('')||'<p>No applications yet.</p>'))+
   card('Registered delivery partners ('+partners.filter(p=>p.status==='active'&&!p.partner_removed_at).length+' active)',partners.map(p=>row(p.full_name,p.contact_phone||p.phone||'',p.partner_removed_at?'Removed':p.status,'delivery',p.user_id,p.partner_removed_at)).join('')||'<p>No registered delivery partners.</p>')+
   card('Manually approve an existing verified email','<p>Use a dedicated verified delivery account. Verify the partner before approval.</p><form onsubmit="event.preventDefault();A.saManualDelivery(this)">'+field('Email','email','email','required maxlength="254"')+'<button type="submit" class="btn btn-p">Approve delivery partner</button><p id="dm-delivery-manual-status" role="status"></p></form><p>New partners can apply through <a href="#/delivery-register">Delivery registration</a>.</p>');
  }
  const listings=kind==='pharmacy'?await sb.from('partner_pharmacies').select('*').order('name'):await sb.from('service_centres').select('*').eq('category',kind).order('name');
  const requests=await this.saAccessManagement(kind);
  if(listings.error)return card('Registered '+labels[kind].toLowerCase(),err())+requests;
  const records=listings.data||[],today=new Date(Date.now()+19800000).toISOString().slice(0,10);
  const isActive=p=>!p.removed_at&&(kind==='pharmacy'?p.active:p.subscription_status==='active'&&p.subscription_end>=today);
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
P.saReviewDelivery=async function(btn,approve){
 if(this._deliveryReviewBusy||!window.confirm(approve?'Verify the partner identity before approving staff access. Proceed?':'Reject this delivery application?'))return;
 this._deliveryReviewBusy=true;btn.disabled=true;
 try{const {data,error}=await window.supabase.rpc('dormeds_review_delivery_request',{p_request:btn.dataset.id,p_approve:approve});if(error||!data)throw error||Error('Decision not confirmed');this.toast(approve?'Delivery partner approved':'Request rejected','success');await this.route();}
 catch(e){this.toast(esc(e.message||'Unable to verify decision. Refresh before retrying.'),'error');}
 finally{this._deliveryReviewBusy=false;btn.disabled=false;}
};
P.saManualDelivery=async function(form){
 if(this._deliveryReviewBusy||!form.reportValidity()||!window.confirm('Approve this verified dedicated email for delivery access?'))return;
 const btn=form.querySelector('button');this._deliveryReviewBusy=true;btn.disabled=true;
 try{
 const email=form.elements.email.value.trim().toLowerCase(),sb=window.supabase;
 const r=await sb.from('delivery_registration_requests').select('id').eq('email',email).eq('status','pending').maybeSingle();
 if(r.error)throw r.error;
 const {data,error}=r.data?await sb.rpc('dormeds_review_delivery_request',{p_request:r.data.id,p_approve:true}):await sb.rpc('dormeds_approve_email_staff',{p_email:email,p_role:'delivery',p_admin_role:null});
 if(error||!data)throw error||Error('Approval not confirmed');
 this.toast('Delivery partner approved','success');await this.route();
 }catch(e){say('dm-delivery-manual-status',e.message||'Approval failed');}finally{this._deliveryReviewBusy=false;btn.disabled=false;}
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
 root.innerHTML=rows.map(r=>'<p>Request '+esc(r.id)+' · '+esc(r.status)+'</p>').join('')+(status==='pending'||status==='approved'||status==='removed'?'':'<form onsubmit="event.preventDefault();A.submitDeliveryApplication(this)">'+field('Full name','full_name','text','required maxlength="120"')+field('Mobile number','phone','tel','required pattern="[+]?[0-9]{10,15}"')+field('Delivery area / city','area','text','required maxlength="250"')+'<button class="btn btn-p btn-block">Submit request for approval</button><p id="dm-delivery-apply-status"></p></form>');
 }catch(e){root.textContent=e.message||'Unable to load registration. Refresh to retry.';}
};
P.submitDeliveryApplication=async function(form){
 if(this._deliveryApplyBusy||!form.reportValidity())return;
 this._deliveryApplyBusy=true;const btn=form.querySelector('button');btn.disabled=true;
 try{const {data,error}=await window.supabase.rpc('dormeds_delivery_apply',{p_name:form.elements.full_name.value.trim(),p_phone:form.elements.phone.value.trim(),p_area:form.elements.area.value.trim()});if(error||!data)throw error||Error('Request not confirmed');await this.route();}
 catch(e){say('dm-delivery-apply-status',e.message||'Unable to verify request. Refresh status.');}finally{this._deliveryApplyBusy=false;btn.disabled=false;}
};
})();
