/* Pharmacy-only onboarding for the standalone staff portal. No privileged client writes. */
(()=>{
'use strict';
const P=DormedsApp.prototype, byId=id=>document.getElementById(id);
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const say=(node,message)=>{if(node)node.textContent=message;};
const href=()=>location.origin+location.pathname+'#/pharmacy-register';
const field=(label,name,type='text',opts='')=>'<label style="display:block;margin:10px 0">'+label+'<input class="inp" name="'+name+'" type="'+type+'" '+opts+'></label>';
const details=manual=>field('Pharmacy / medical store name *','name','text','required maxlength="160"')+
 field('Owner / responsible pharmacist name *','owner_name','text','required maxlength="120"')+
 field('Public pharmacy contact number *','phone','tel','required pattern="[+]?[0-9]{10,15}" maxlength="16" placeholder="10-digit number or +91..."')+
 field('Complete pharmacy address *','address','text','required maxlength="500"')+
 field('Pharmacy drug licence reference *','licence_reference','text','required maxlength="250"')+
 '<p style="font-size:13px">Enter the actual pharmacy location from <a href="https://www.google.com/maps" target="_blank" rel="noopener noreferrer">Google Maps</a>. This is used for nearby medicine searches.</p>'+
 (!manual?'<button type="button" class="btn btn-g" onclick="A.usePharmacyRegistrationLocation(this.form)">Use device location (at my pharmacy)</button>':'')+
 '<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px">'+field('Latitude *','latitude','number','required min="-90" max="90" step="any"')+field('Longitude *','longitude','number','required min="-180" max="180" step="any"')+'</div>';
const readDetails=form=>Object.fromEntries(['name','owner_name','phone','address','licence_reference','latitude','longitude'].map(k=>[k,String(form.elements[k].value||'').trim()]));
const openStatus=r=>['pending','invited','approved'].includes(r.status);
const ownRows=uid=>window.supabase.from('pharmacy_registration_requests').select('id,name,status,pharmacy_id,created_at').eq('applicant_user_id',uid).order('created_at',{ascending:false});
const labels={pending:'Pending Super Admin approval',invited:'Invitation approved — awaiting email verification / claim',approved:'Approved',rejected:'Rejected'};
const requestCard=r=>'<article class="card" style="padding:14px;margin:10px 0"><strong>'+esc(r.name)+'</strong><p>Status: '+esc(labels[r.status]||r.status)+'</p><p style="overflow-wrap:anywhere">Request ID: '+esc(r.id)+'</p>'+(r.pharmacy_id?'<p style="overflow-wrap:anywhere">Pharmacy ID: '+esc(r.pharmacy_id)+'</p>':'')+'</article>';

const oldLanding=P.viewStaffLanding;
P.viewStaffLanding=function(app,profile){
 oldLanding.apply(this,arguments);
 const host=app.querySelector('.land-content');
 if(host&&(!profile||profile.role==='customer'))host.insertAdjacentHTML('beforeend','<div class="card" style="padding:16px;margin-top:16px"><h3>Register your pharmacy</h3><p>Apply as a licensed pharmacy or claim an approved invitation.</p><button class="btn btn-p btn-block" onclick="location.hash=\'#/pharmacy-register\'">Register pharmacy / Check request</button></div>');
};
const oldLogin=P.viewLogin;
P.viewLogin=function(app,role){
 oldLogin.apply(this,arguments);
 if(role==='pharmacy')app.querySelector('.login-card')?.insertAdjacentHTML('beforeend','<button class="btn btn-p btn-block" onclick="location.hash=\'#/pharmacy-register\'">Register pharmacy / Check application</button>');
};

P.viewPharmacyAuth=function(app){
 const register=this._pharmacyAuthMode==='register';
 app.innerHTML='<div class="login"><div class="login-card"><div class="login-icon">🏪</div><h2>'+(register?'Create pharmacy applicant account':'Pharmacy registration / Sign in')+'</h2><p>Step 1 of 3: Create your account and verify your email. Step 2: Fill and submit pharmacy details. Step 3: Wait for Super Admin approval. Creating an account alone is not a submitted application.</p><form onsubmit="event.preventDefault();A.submitPharmacyAuth(this)">'+
 (register?field('Owner full name','full_name','text','required maxlength="120" autocomplete="name"'):'')+
 '<label>Email<input class="inp" name="email" id="dm-pharmacy-email" type="email" required maxlength="254" autocomplete="email" value="'+esc(this._pharmacyEmailHint||'')+'"></label>'+
 '<label>Password<input class="inp" name="password" type="password" required '+(register?'minlength="8" autocomplete="new-password"':'autocomplete="current-password"')+'></label><p id="dm-pharmacy-auth-message" role="status"></p>'+
 '<button class="btn btn-p btn-block" type="submit">'+(register?'Create account & continue':'Sign in / Complete application')+'</button></form>'+
 '<button class="btn btn-g btn-block" onclick="A._pharmacyAuthMode=A._pharmacyAuthMode===\'register\'?\'login\':\'register\';A.viewPharmacyAuth(document.getElementById(\'app\'))">'+(register?'Already registered? Sign in':'New pharmacy? Create account')+'</button>'+
 '<button class="btn btn-g btn-block" onclick="A.sendPharmacyAuthLink(false)">Resend verification email</button><button class="btn btn-g btn-block" onclick="A.sendPharmacyAuthLink(true)">Forgot password</button>'+
 '<button class="btn btn-g btn-block" onclick="location.hash=\'#/portals\'">Back to staff portal</button></div></div>';
};
P.submitPharmacyAuth=async function(form){
 if(this._authBusy||!form.reportValidity())return;
 const btn=form.querySelector('button[type=submit]'),msg=byId('dm-pharmacy-auth-message');
 const email=form.elements.email.value.trim(),password=form.elements.password.value;
 this._pharmacyEmailHint=email;this._authBusy=true;btn.disabled=true;
 const register=this._pharmacyAuthMode==='register';
 try{
  if(register)try{window.sessionStorage?.setItem('dm_pharmacy_registration_intent','1');}catch{}
  const auth=window.supabase.auth;
  const {data,error}=register?await auth.signUp({email,password,options:{data:{full_name:form.elements.full_name.value.trim(),dormeds_onboarding:'pharmacy'},emailRedirectTo:href()}}):await auth.signInWithPassword({email,password});
  if(register&&this.duplicateSignup(data,error)){
   this._pharmacyAuthMode='login';this.viewPharmacyAuth(byId('app'));say(byId('dm-pharmacy-auth-message'),'Email already registered. Sign in or use Forgot password.');return;
  }
  if(error?.code==='email_not_confirmed'){say(msg,'Email verification is still pending. Check your inbox or Spam, or resend the verification email. No pharmacy application has been submitted yet.');return;}
  if(error)throw error;
  if(!data?.session){this._pharmacyAuthMode='login';this.viewPharmacyAuth(byId('app'));say(byId('dm-pharmacy-auth-message'),'Account created, but no pharmacy application has been submitted. Open the verification email (check Spam), then sign in here and submit your pharmacy details. Use Resend verification email if needed.');return;}
  const profile=await this._refreshAuthenticatedProfile();
  if(!profile){say(msg,this._staffAccessIssue||'Could not load your verified account. Please retry.');return;}
  if(profile.role==='pharmacy'){location.hash='#/pharmacy/home';return;}
  if(profile.role!=='customer'){this.viewStaffStatus('Dedicated pharmacy account required','Use an email reserved for pharmacy access.',true);return;}
  this._pharmacyAuthMode='login';await this.viewPharmacyRegistration(byId('app'),profile);
 }catch(e){say(msg,e.message||'Unable to sign in.');}
 finally{this._authBusy=false;btn.disabled=false;}
};
P.sendPharmacyAuthLink=async function(reset){
 const input=byId('dm-pharmacy-email'),msg=byId('dm-pharmacy-auth-message');
 if(!input?.reportValidity()||this._authBusy)return;
 this._authBusy=true;
 try{
  const email=input.value.trim(),auth=window.supabase.auth;
  if(!reset)try{window.sessionStorage?.setItem('dm_pharmacy_registration_intent','1');}catch{}
  const {error}=reset?await auth.resetPasswordForEmail(email,{redirectTo:location.origin+location.pathname+'#/pharmacy-password-reset'}):await auth.resend({type:'signup',email,options:{emailRedirectTo:href()}});
  say(msg,error?'Unable to send email: '+(error.message||'retry later.'):'If eligible, a verification or reset email will arrive. Check Spam and open it in this browser.');
 }catch{say(msg,'Could not send email. Retry later.');}
 finally{this._authBusy=false;}
};
P.viewPharmacyPasswordReset=function(app){
 app.innerHTML='<div class="login"><div class="login-card"><h2>Set pharmacy password</h2><form onsubmit="event.preventDefault();A.savePharmacyPassword(this)">'+field('New password','password','password','required minlength="8" autocomplete="new-password"')+field('Confirm password','confirm_password','password','required minlength="8" autocomplete="new-password"')+'<p id="dm-pharmacy-reset-message" role="status"></p><button type="submit" class="btn btn-p btn-block">Save password</button></form><button class="btn btn-g btn-block" onclick="A.staffPortalSignOut()">Cancel / sign out</button></div></div>';
};
P.savePharmacyPassword=async function(form){
 if(this._authBusy||!form.reportValidity())return;
 const msg=byId('dm-pharmacy-reset-message'),btn=form.querySelector('button[type=submit]');
 if(form.elements.password.value!==form.elements.confirm_password.value){say(msg,'Passwords must match.');return;}
 this._authBusy=true;btn.disabled=true;
 try{
  const profile=await this._refreshAuthenticatedProfile();
  if(!profile||!['customer','pharmacy'].includes(profile.role))throw Error('Open a valid pharmacy password reset link.');
  const {error}=await window.supabase.auth.updateUser({password:form.elements.password.value});if(error)throw error;
  await window.supabase.auth.signOut({scope:'local'});this._pharmacyAuthMode='login';location.hash='#/pharmacy-register';this.toast('Password saved. Sign in again.','success');
 }catch(e){say(msg,e.message||'Unable to save password.');}
 finally{this._authBusy=false;btn.disabled=false;}
};

P.usePharmacyRegistrationLocation=function(form){
 const msg=byId('dm-pharmacy-form-message');
 if(!navigator.geolocation||!window.isSecureContext){say(msg,'Device location is unavailable. Enter the coordinates from Google Maps.');return;}
 say(msg,'Finding your pharmacy location…');
 navigator.geolocation.getCurrentPosition(pos=>{
  if(!form.isConnected)return;
  const {latitude,longitude,accuracy}=pos.coords;
  if(!Number.isFinite(accuracy)||accuracy>100){say(msg,'Location is too approximate. Use precise GPS or enter the pharmacy map pin.');return;}
  form.elements.latitude.value=latitude.toFixed(6);form.elements.longitude.value=longitude.toFixed(6);say(msg,'Location added. Confirm it is the pharmacy address.');
 },()=>say(msg,'Location unavailable. Enter the pharmacy map coordinates.'),{enableHighAccuracy:true,timeout:15000,maximumAge:0});
};
P.viewPharmacyRegistration=async function(app,profile){
 if(!profile){this._pharmacyAuthMode=this._pharmacyAuthMode||'login';this.viewPharmacyAuth(app);return;}
 if(profile.role==='pharmacy'){location.hash='#/pharmacy/home';return;}
 if(profile.role!=='customer'){this.viewStaffStatus('Dedicated pharmacy account required','Use a separate verified email for pharmacy registration.',true);return;}
 app.innerHTML='<div class="login" style="align-items:flex-start;padding:20px"><div class="login-card" style="max-width:680px;width:100%"><h2>Pharmacy registration</h2><p>Step 2 of 3: complete your licensed pharmacy details and press Submit pharmacy request. Only after submission can Super Admin approve your application.</p><div id="dm-pharmacy-request-status" role="status">Checking your application…</div><button class="btn btn-g btn-block" onclick="A.route()">Refresh status / Open dashboard</button><button class="btn btn-g btn-block" onclick="A.claimPharmacyInvitation()">Check my approved invitation</button><div id="dm-pharmacy-application"></div><button class="btn btn-g btn-block" onclick="A.staffPortalSignOut()">Sign out</button><button class="btn btn-g btn-block" onclick="location.hash=\'#/portals\'">Back to staff portal</button></div></div>';
 const root=byId('dm-pharmacy-request-status'),host=byId('dm-pharmacy-application'),uid=profile.user_id;
 try{
  const {data,error}=await ownRows(uid);
  if(root!==byId('dm-pharmacy-request-status')||this.user?.id!==uid)return;
  if(error){say(root,'Unable to load pharmacy registration. Review migration 018 or retry.');return;}
  const rows=data||[];root.innerHTML=rows.map(requestCard).join('')||'<p>No registration request yet.</p>';
  if(rows.some(openStatus))return;
  if(this._pharmacyClaimBusy)return;
  this._pharmacyClaimBusy=true;
  let claim;try{claim=await window.supabase.rpc('dormeds_claim_pharmacy_invite');}finally{this._pharmacyClaimBusy=false;}
  if(root!==byId('dm-pharmacy-request-status')||this.user?.id!==uid)return;
  if(claim.error){say(root,claim.error.message||'Could not check an invitation.');return;}
  if(claim.data){location.hash='#/pharmacy/home';return;}
  host.innerHTML='<form onsubmit="event.preventDefault();A.submitPharmacyApplication(this)">'+details(false)+'<p id="dm-pharmacy-form-message" role="status"></p><button type="submit" class="btn btn-p btn-block">Submit pharmacy request</button></form>';
 }catch{say(root,'Could not load application. Refresh status and retry.');}
};
P.claimPharmacyInvitation=async function(){
 if(this._pharmacyClaimBusy)return;
 const root=byId('dm-pharmacy-request-status'),uid=this.user?.id;
 this._pharmacyClaimBusy=true;
 try{
  const {data,error}=await window.supabase.rpc('dormeds_claim_pharmacy_invite');
  if(root!==byId('dm-pharmacy-request-status')||this.user?.id!==uid)return;
  if(error)throw error;
  if(data){location.hash='#/pharmacy/home';return;}
  this._pharmacyClaimBusy=false;await this.route();
 }catch(e){say(root,e.message||'Could not claim invitation. Refresh status.');}
 finally{this._pharmacyClaimBusy=false;}
};
P.submitPharmacyApplication=async function(form){
 if(this._pharmacyApplyBusy||!form.reportValidity())return;
 const uid=this.user?.id,root=byId('dm-pharmacy-request-status'),host=byId('dm-pharmacy-application'),msg=byId('dm-pharmacy-form-message'),btn=form.querySelector('button[type=submit]');
 if(!uid)return;
 this._pharmacyApplyBusy=true;btn.disabled=true;say(msg,'Submitting request…');
 const still=()=>this.user?.id===uid&&host===byId('dm-pharmacy-application');
 try{
  let r;try{r=await window.supabase.rpc('dormeds_pharmacy_apply',{p_details:readDetails(form)});}catch(e){r={error:e};}
  if(!still())return;
  if(!r.error&&r.data){root.innerHTML='<h3>Request submitted</h3><p>Pending Super Admin approval.</p><p style="overflow-wrap:anywhere">Request ID: '+esc(r.data)+'</p>';host.innerHTML='';return;}
  // A timed-out write may have succeeded. Verify saved state rather than resubmit blindly.
  let check;try{check=await ownRows(uid);}catch(e){check={error:e};}
  if(!still())return;
  const saved=(check.data||[]).find(openStatus);
  if(!check.error&&saved){root.innerHTML=requestCard(saved);host.innerHTML='';return;}
  say(msg,check.error?'Could not verify saved status. Refresh approval status before retrying.':r.error?.message||'Request not saved. Please retry.');
 }catch(e){say(msg,e.message||'Could not verify the request. Refresh status.');}
 finally{this._pharmacyApplyBusy=false;btn.disabled=false;}
};

// Super Admin: owner authorization is also enforced by database RPCs.
const oldAccess=P.saAccessManagement;
P.saAccessManagement=async function(section){
 const old=await oldAccess.apply(this,arguments);
 if(section&&section!=='pharmacy')return old;
 try{
  const {data,error}=await window.supabase.from('pharmacy_registration_requests').select('*').order('created_at',{ascending:false});
  if(error)throw error;
  const rows=data||[];
  const queue='<section class="sa-card"><h2>Pharmacy registration requests ('+rows.filter(r=>r.status==='pending').length+' pending)</h2><p>Verify the pharmacy licence, owner, address and map pin before approval.</p><button class="btn btn-g btn-sm" onclick="A.route()">Refresh requests</button>'+
   (rows.map(r=>'<article class="card" style="padding:14px;margin:10px 0"><h3>'+esc(r.name)+'</h3><p>'+esc(r.owner_name)+' · '+esc(r.email)+' · '+esc(r.phone)+'</p><p>'+esc(r.address)+'</p><p>Licence: '+esc(r.licence_reference)+' · '+esc(labels[r.status]||r.status)+'</p><p><a target="_blank" rel="noopener noreferrer" href="https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(r.latitude+','+r.longitude)+'">Check pharmacy map pin</a></p>'+
    (r.pharmacy_id?'<p style="overflow-wrap:anywhere">Pharmacy ID: '+esc(r.pharmacy_id)+'</p>':'')+
    (r.status==='pending'?'<button type="button" class="btn btn-p btn-sm" data-id="'+esc(r.id)+'" onclick="A.reviewPharmacyRequest(this,true)">Approve & activate pharmacy</button> ':'')+
    (['pending','invited'].includes(r.status)?'<button type="button" class="btn btn-g btn-sm" data-id="'+esc(r.id)+'" onclick="A.reviewPharmacyRequest(this,false)">Reject / revoke invitation</button>':'')+
    (r.status==='invited'?'<p>Share <a href="'+esc(href())+'" target="_blank" rel="noopener noreferrer">the pharmacy registration link</a> with the invited email. No email was sent automatically.</p>':'')+'</article>').join('')||'<p>No pharmacy requests yet.</p>')+
   '<p id="dm-pharmacy-review-message" role="status"></p></section>';
  const manual='<section class="sa-card"><h2>Manually add / invite pharmacy</h2><p>If the email already has a verified dedicated account, approval creates its partner pharmacy immediately. Otherwise the invitation is held until the same email is verified and signs in. A unique pharmacy ID is generated automatically.</p><form onsubmit="event.preventDefault();A.manualAddPharmacy(this)">'+field('Pharmacy owner email *','email','email','required maxlength="254"')+details(true)+'<label><input type="checkbox" name="verified" required> I have verified the pharmacy licence, owner identity and pharmacy location.</label><p id="dm-pharmacy-manual-message" role="status"></p><button class="btn btn-p" type="submit">Add / invite pharmacy</button></form></section>';
  // Independent read-only owner queue. Missing migration must not hide real applications.
  let incomplete;
  try{
   const {data,error}=await window.supabase.rpc('dormeds_pharmacy_incomplete_signups');
   if(error)throw error;
   const signups=data||[];
   incomplete='<section class="sa-card"><h2>Incomplete pharmacy signups ('+signups.length+')</h2><p>Account created, but no pharmacy application submitted. These accounts cannot be approved from this list. Ask the applicant to verify their email and complete the pharmacy form.</p><button class="btn btn-g btn-sm" onclick="A.route()">Refresh signups</button>'+
    (signups.map(u=>'<article class="card" style="padding:14px;margin:10px 0"><strong>'+esc(u.email)+'</strong><p>'+esc(u.email_verified?'Email verified — pharmacy details not submitted':'Email verification pending')+'</p><p>'+esc(new Date(u.created_at).toLocaleString())+'</p></article>').join('')||'<p>No incomplete pharmacy signups.</p>')+'</section>';
  }catch(e){incomplete='<section class="sa-card"><h2>Incomplete pharmacy signups</h2><p role="alert">Could not load incomplete signups. Apply migration 020 if not installed, or refresh. Submitted registration requests remain available.</p></section>';}
  return queue+incomplete+manual+old;
 }catch(error){return '<section class="sa-card"><h2>Pharmacy registration requests</h2><p>Registration is unavailable. Apply migration 018 or retry. Existing staff controls remain below.</p><button class="btn btn-g" onclick="A.route()">Retry</button></section>'+old;}
};
P.reviewPharmacyRequest=async function(btn,approve){
 if(this._pharmacyReviewBusy||!btn.dataset.id)return;
 if(!window.confirm(approve?'Have you verified the pharmacy licence, owner identity and location? Approve and activate it?':'Reject this pharmacy request or revoke this invitation?'))return;
 this._pharmacyReviewBusy=true;btn.disabled=true;
 const msg=byId('dm-pharmacy-review-message'),id=btn.dataset.id;
 try{
  let r;try{r=await window.supabase.rpc('dormeds_review_pharmacy_request',{p_request:id,p_approve:approve,p_licence_verified:approve});}catch(e){r={error:e};}
  if(r.error){
   const {data,error}=await window.supabase.from('pharmacy_registration_requests').select('status').eq('id',id).maybeSingle();
   if(error||data?.status!==(approve?'approved':'rejected'))throw r.error;
  }
  this.toast(approve?'Pharmacy approved':'Request rejected','success');await this.route();
 }catch(e){say(msg,(e.message||'Unable to verify decision')+' — refresh requests before retrying.');}
 finally{this._pharmacyReviewBusy=false;btn.disabled=false;}
};
P.manualAddPharmacy=async function(form){
 if(this._pharmacyManualBusy||!form.reportValidity()||!form.elements.verified.checked)return;
 this._pharmacyManualBusy=true;
 const btn=form.querySelector('button[type=submit]'),msg=byId('dm-pharmacy-manual-message');
 btn.disabled=true;say(msg,'Saving verified pharmacy…');
 try{
  const email=form.elements.email.value.trim(),{data,error}=await window.supabase.rpc('dormeds_manual_pharmacy_add',{p_email:email,p_details:readDetails(form),p_licence_verified:true});
  if(error||!data)throw error||Error('No saved request returned');
  this.toast(data.status==='approved'?'Pharmacy added successfully':'Approved invitation created. Share the registration link.','success');await this.route();
 }catch(e){say(msg,(e.message||'Unable to verify result')+' — refresh requests before retrying.');}
 finally{this._pharmacyManualBusy=false;btn.disabled=false;}
};
})();
