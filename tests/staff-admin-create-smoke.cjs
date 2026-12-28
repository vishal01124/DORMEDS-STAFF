const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
class DormedsApp {toast(message){this.message=message;} async route(){this.routes=(this.routes||0)+1;}}
const nodes={},button={disabled:false},fields={email:{value:'STAFF@example.test'},full_name:{value:'Staff'},password:{value:'LocalTestOnly!123'},confirm_password:{value:'LocalTestOnly!123'},admin_role:{value:'counsellor'},identity_verified:{checked:true}};
const form=nodes['dm-create-staff-admin']={elements:fields,reportValidity:()=>true,querySelector:()=>button,reset(){this.resetCalled=true;}};
const msg=nodes['dm-create-staff-admin-message']={textContent:''};
let calls=0,request,duplicate=false,confirm=true;
const sb={from:()=>({select:()=>({eq:()=>({order:async()=>({data:[]})})})}),functions:{invoke:async(n,p)=>{
 calls++;request=p;assert.equal(n,'create-staff-admin');
 return duplicate?{error:{context:{json:async()=>({code:'email_exists'})}}}:{data:{success:true,user_id:'new-staff'}};
}}};
const ctx={DormedsApp,window:{supabase:sb,confirm:()=>confirm},document:{getElementById:k=>nodes[k]},location:{hash:'#/super-admin/admins'},TextEncoder,console,setTimeout};
vm.runInNewContext(fs.readFileSync('superadmin.js','utf8'),ctx);
(async()=>{
 const app=new DormedsApp(),html=await app.saAdminUsers();
 assert.match(html,/Create staff admin account/);assert.match(html,/type="password"/);assert.match(html,/Customer Care/);assert.match(html,/Patient Counsellor/);
 fields.confirm_password.value='wrong';await app.saCreateAdmin(form);assert.equal(calls,0);
 fields.confirm_password.value=fields.password.value;confirm=false;await app.saCreateAdmin(form);assert.equal(calls,0);confirm=true;
 await app.saCreateAdmin(form);assert.equal(calls,1);assert.equal(request.body.email,'staff@example.test');assert.equal(request.body.admin_role,'counsellor');assert.equal(request.body.identity_verified,true);assert.equal(app.routes,1);assert.equal(fields.password.value,'');assert.equal(button.disabled,false);
 duplicate=true;fields.password.value=fields.confirm_password.value='LocalTestOnly!123';await app.saCreateAdmin(form);assert.match(msg.textContent,/already registered/);assert.equal(app.routes,1);assert.equal(fields.password.value,'');
 console.log('Super Admin account form: validation, confirmation, owner function call, duplicate feedback and credential clearing passed.');
})().catch(e=>{console.error(e);process.exitCode=1;});
