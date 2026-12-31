const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
class DormedsApp {
  toast(){}
  viewStaffLanding(){throw Error('Unexpected landing');}
}
// Supabase uses the storage key for both persisted sessions and cross-tab
// auth broadcasts; do not let stale v1 clients observe a newly signed-in user.
const html=fs.readFileSync('index.html','utf8');
assert.match(html,/storageKey:\s*"dormeds-staff-auth-v3"/);
assert.doesNotMatch(html,/storageKey:\s*"dormeds-staff-auth-v1"/);
for(const name of ['secure-auth','superadmin','guest-customer','centre-registration','pharmacy-registration']){
  assert.doesNotMatch(fs.readFileSync(name+'.js','utf8'),/\.signOut\(\s*\)/,name+' must not revoke sessions globally');
}
const user={id:'staff'},location={hash:'#/'},storage=new Map();
let owner=false,profile=null,err=null,signOutCalls=0;
const auth={
  getUser:async()=>({data:{user:err?null:user},error:err}),
  getSession:async()=>({data:{session:{user}}}),
  signInWithPassword:async()=>({data:{user}}),
  signOut:async()=>{signOutCalls++;}
};
const sb={auth,from(table){
  const filters={};
  return {select(){return this;},eq(k,v){filters[k]=v;return this;},async maybeSingle(){
    assert.equal(filters.user_id,user.id);
    if(table==='user_profiles')return {data:profile};
    assert.equal(table,'app_admins');assert.equal(filters.role,'owner');
    return {data:owner?{role:'owner'}:null};
  }};
}};
let authListener,routeCalls=0;
auth.onAuthStateChange=fn=>{authListener=fn;};
const ctx={location,console,setTimeout:fn=>{fn();},localStorage:{removeItem(){}},window:{DORMEDS_STAFF_PORTAL:true,supabase:sb,addEventListener(){},sessionStorage:{
  getItem:k=>storage.get(k),removeItem:k=>storage.delete(k)
}},document:{getElementById:()=>({value:'test',style:{}}),querySelector:()=>({type:'file'})},DormedsApp};
for(const name of ['secure-auth','superadmin'])vm.runInNewContext(fs.readFileSync(name+'.js','utf8'),ctx);
(async()=>{
 const a=new DormedsApp();
 a.viewSuperAdminPanel=()=>{a.ownerPanel=true;};
 let status='';
 a.viewStaffStatus=t=>{status=t;};
 owner=true;await a.route();assert.equal(location.hash,'#/super-admin/dashboard');
 await a.route();assert.ok(a.ownerPanel);
 a.ownerPanel=false;await a.saLogin();assert.ok(a.ownerPanel);assert.equal(a._authBusy,false);
 owner=false;profile={user_id:user.id,status:'active',role:'pharmacy'};location.hash='#/super-admin/dashboard';
 let ownerDenied='';a.viewSuperAdminLogin=(app,notice)=>{ownerDenied=notice;};a.ownerPanel=false;
 await a.route();assert.match(ownerDenied,/does not have Super Admin access/);assert.equal(a.ownerPanel,false);assert.equal(signOutCalls,0,'Owner tab may not sign out a pharmacy session');
 await a.saLogin();assert.equal(signOutCalls,0,'Failed owner role check must not revoke valid staff login');
 let pharmacyPanel=false;a.viewDash=(app,role,view)=>{assert.equal(role,'pharmacy');assert.equal(view,'home');pharmacyPanel=true;};
 location.hash='#/login/pharmacy';await a.route();assert.equal(location.hash,'#/pharmacy/home');await a.route();assert.equal(pharmacyPanel,true);
 profile=null;location.hash='#/';await a.route();assert.equal(status,'Staff access unavailable');
 profile={status:'active',role:'customer'};location.hash='#/login/admin';
 await a.route();assert.equal(status,'Staff approval required');location.hash='#/';
 profile.role='admin';profile.admin_role='support';await a.route();await a.route();
 assert.equal(location.hash,'#/admin-support/home');assert.equal(storage.size,0);
 location.hash='#/';profile.role='service_centre';await a.route();assert.equal(location.hash,'#/service-centre/bookings');
 location.hash='#/';err={name:'AuthRetryableFetchError'};await a.route();
 assert.equal(status,'Staff access unavailable');assert.equal(a.user,null);
 err=null;
 const b=new DormedsApp();b.viewStaffStatus=()=>{};
 b.route=()=>{routeCalls++;};
 await b.init();b.user={id:user.id};location.hash='#/service-centre/bookings';
 const baseline=routeCalls;
 authListener('SIGNED_IN',{user});assert.equal(routeCalls,baseline,'File picker focus must not replace open report forms');
 authListener('TOKEN_REFRESHED',{user});assert.equal(routeCalls,baseline);
 b.user={id:user.id,role:'pharmacy'};location.hash='#/pharmacy/inventory';authListener('SIGNED_IN',{user});assert.equal(routeCalls,baseline,'Pharmacy focus must not reset the dashboard');
 authListener('SIGNED_IN',{user:{id:'different'}});assert.equal(routeCalls,baseline+1,'Different user must rerun role guard');
 authListener('PASSWORD_RECOVERY',{user});assert.equal(routeCalls,baseline+2,'Recovery must rerun route');
 b.viewLogin=()=>{};b.toast=()=>{};location.hash='#/pharmacy/home';authListener('SIGNED_OUT',null);assert.equal(location.hash,'#/login/pharmacy');assert.equal(signOutCalls,0,'Auth loss must not revoke another session');
 console.log('Staff routing, approval, owner restore, pharmacy logout recovery, same-route login and focus regressions passed.');
})().catch(e=>{console.error(e);process.exitCode=1;});

