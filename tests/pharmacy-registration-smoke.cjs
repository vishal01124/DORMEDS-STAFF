const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const nodes={};let calls=[],toasts=[];
const app=nodes.app={innerHTML:'',querySelector:()=>({insertAdjacentHTML:(where,html)=>app.innerHTML+=html})};
class DormedsApp{
 constructor(){this.user={id:'applicant'};}
 viewStaffLanding(){app.innerHTML='Staff portal';}
 viewLogin(){app.innerHTML='Staff sign in';}
 async saAccessManagement(){return 'existing staff controls';}
 viewStaffStatus(){this.blocked=true;}
 async route(){this.routed=true;}
 toast(m){toasts.push(m);}
 async _refreshAuthenticatedProfile(){return {user_id:'applicant',role:'customer'};}
}
let rows=[],rpcData={};
const supabase={from(table){assert.equal(table,'pharmacy_registration_requests');return {select:()=>({eq:()=>({order:async()=>({data:rows}),maybeSingle:async()=>({data:rows[0]})}),order:async()=>({data:rows})})};},rpc:async(name,params)=>{calls.push({name,params});return rpcData[name]||{data:null};}};
const ctx={DormedsApp,document:{getElementById:id=>nodes[id]},window:{supabase,confirm:()=>true},location:{origin:'https://test.example',pathname:'/',hash:'#/pharmacy-register'},navigator:{},console};
vm.runInNewContext(fs.readFileSync('pharmacy-registration.js','utf8'),ctx);
(async()=>{
 const a=new DormedsApp();
 a.viewStaffLanding(app,null);assert.match(app.innerHTML,/Register your pharmacy/);
 a.viewLogin(app,'pharmacy');assert.match(app.innerHTML,/Register pharmacy/);
 a.viewPharmacyAuth(app);assert.match(app.innerHTML,/New pharmacy\? Create account/);
 a._pharmacyAuthMode='register';a.viewPharmacyAuth(app);assert.match(app.innerHTML,/Owner full name/);assert.match(app.innerHTML,/Creating an account alone is not a submitted application/);
 const root=nodes['dm-pharmacy-request-status']={innerHTML:'',textContent:''},host=nodes['dm-pharmacy-application']={innerHTML:''};
 await a.viewPharmacyRegistration(app,{role:'customer',user_id:'applicant'});
 assert.match(host.innerHTML,/Pharmacy drug licence reference/);assert.match(host.innerHTML,/Submit pharmacy request/);
 const btn={disabled:false},msg=nodes['dm-pharmacy-form-message']={textContent:''};
 const form={reportValidity:()=>true,querySelector:()=>btn,elements:Object.fromEntries(Object.entries({name:'Test Pharmacy',owner_name:'Owner',phone:'1234567890',address:'Test',licence_reference:'TEST-LIC',latitude:'23',longitude:'72'}).map(([k,v])=>[k,{value:v}]))};
 rpcData.dormeds_pharmacy_apply={data:'request-1'};
 await a.submitPharmacyApplication(form);assert.equal(calls.at(-1).name,'dormeds_pharmacy_apply');assert.equal(calls.at(-1).params.p_details.licence_reference,'TEST-LIC');assert.match(root.innerHTML,/Pending Super Admin approval/);assert.equal(host.innerHTML,'');
 rows=[{id:'one',name:'<pharmacy>',status:'pending'}];await a.viewPharmacyRegistration(app,{role:'customer',user_id:'applicant'});assert.match(root.innerHTML,/&lt;pharmacy&gt;/);assert.doesNotMatch(root.innerHTML,/<pharmacy>/);
 rpcData.dormeds_pharmacy_incomplete_signups={data:[{email:'waiting@example.test',created_at:'2026-12-27T00:00:00Z',email_verified:false}]};let owner=await a.saAccessManagement();assert.match(owner,/Incomplete pharmacy signups \(1\)/);assert.match(owner,/Email verification pending/);assert.match(owner,/waiting@example.test/);assert.match(owner,/Pharmacy registration requests \(1 pending\)/);assert.match(owner,/Approve & activate pharmacy/);assert.match(owner,/Manually add \/ invite pharmacy/);assert.match(owner,/existing staff controls/);
 rpcData.dormeds_pharmacy_incomplete_signups={error:{message:'Missing function'}};owner=await a.saAccessManagement();assert.match(owner,/migration 020/);assert.match(owner,/Approve & activate pharmacy/);
 const decision={dataset:{id:'one'},disabled:false};rpcData.dormeds_review_pharmacy_request={data:'pharmacy-1'};
 await a.reviewPharmacyRequest(decision,true);assert.equal(calls.at(-1).params.p_licence_verified,true);assert.equal(a.routed,true);
 form.elements.email={value:'test@example.com'};form.elements.verified={checked:true};rpcData.dormeds_manual_pharmacy_add={data:{status:'invited',request_id:'two'}};
 await a.manualAddPharmacy(form);assert.equal(calls.at(-1).name,'dormeds_manual_pharmacy_add');assert.equal(calls.at(-1).params.p_email,'test@example.com');assert.match(toasts.at(-1),/invitation created/);
 rows=[];rpcData.dormeds_claim_pharmacy_invite={data:'pharmacy-1'};
 await a.viewPharmacyRegistration(app,{role:'customer',user_id:'applicant'});assert.equal(ctx.location.hash,'#/pharmacy/home');
 await a.viewPharmacyRegistration(app,{role:'delivery',user_id:'applicant'});assert.equal(a.blocked,true);
 console.log('Pharmacy registration, request, invitation, approval and manual add UI tests passed.');
})().catch(e=>{console.error(e);process.exitCode=1;});
