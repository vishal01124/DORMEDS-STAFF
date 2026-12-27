const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const byTable={
 partner_pharmacies:[{id:'p1',name:'Pharmacy A',active:true},{id:'p2',name:'Archived Pharmacy',active:false,removed_at:'x'}],
 service_centres:[{id:'c1',category:'physio',name:'Physio A',subscription_status:'active',subscription_end:'2099-01-01'},{id:'c2',category:'lab',name:'Lab B',subscription_status:'active',subscription_end:'2099-01-01'},{id:'c3',category:'lab',name:'Removed Lab',removed_at:'x'}],
 pharmacy_registration_requests:[{id:'r1',status:'pending',name:'Pharmacy Request'}],
 centre_registration_requests:[{id:'r2',status:'pending',category:'physio',name:'Physio Request'},{id:'r3',status:'pending',category:'lab',name:'Lab Request'}],
 delivery_registration_requests:[{id:'r4',status:'pending',full_name:'Delivery Request'}],
 user_profiles:[{user_id:'d1',role:'delivery',full_name:'Rider A',status:'active'},{user_id:'d2',role:'delivery',full_name:'Removed Rider',status:'disabled',partner_removed_at:'x'}]
};
let rpc=[],confirm=true,fail=false,scopeCalls=[],nodes={};
const sb={from(table){let rows=byTable[table]||[];const q={select(){return q},eq(k,v){rows=rows.filter(r=>r[k]===v);return q},order(){return q},then(resolve){resolve({data:rows})},maybeSingle(){return Promise.resolve({data:rows[0]})}};return q;},rpc:async(name,args)=>{rpc.push([name,args]);return fail?{error:{message:'not allowed'}}:{data:name==='dormeds_pharmacy_incomplete_signups'?[]:true}}};
class DormedsApp{async saAccessManagement(scope){scopeCalls.push(scope);return scope?'':'Legacy access';}viewStaffLanding(){}viewLogin(){}toast(){this.message=arguments[0]}async route(){this.refreshes=(this.refreshes||0)+1}}
const context={DormedsApp,window:{supabase:sb,confirm:()=>confirm,addEventListener(){}},document:{getElementById:id=>nodes[id]},location:{hash:'#/super-admin/physiotherapy',origin:'https://test.example',pathname:'/'},navigator:{},console};
for(const f of ['pharmacy-nearby.js','centre-registration.js','pharmacy-registration.js','partner-management.js']) vm.runInNewContext(fs.readFileSync(f,'utf8'),context);
(async()=>{
 const a=new DormedsApp();
 const phys=await a.saPartnerManagement('physio');assert.match(phys,/Physio A/);assert.match(phys,/Physio Request/);assert.doesNotMatch(phys,/Lab Request|Lab B|Pharmacy Request|Delivery Request/);assert.match(phys,/name="category" value="physio"/);
 const lab=await a.saPartnerManagement('lab');assert.match(lab,/Lab B/);assert.match(lab,/Lab Request/);assert.doesNotMatch(lab,/Physio Request|Physio A|Pharmacy Request/);assert.match(lab,/name="category" value="lab"/);assert.match(lab,/Archived/);
 const pharmacy=await a.saPartnerManagement('pharmacy');assert.match(pharmacy,/Pharmacy A/);assert.match(pharmacy,/Pharmacy Request/);assert.doesNotMatch(pharmacy,/Physio Request|Lab Request|Delivery Request/);
 const delivery=await a.saPartnerManagement('delivery');assert.match(delivery,/Delivery Request/);assert.match(delivery,/Rider A/);assert.match(delivery,/Removed Rider/);assert.doesNotMatch(delivery,/Physio Request|Pharmacy Request/);
 assert.equal(rpc.filter(([name])=>name==='dormeds_pharmacy_incomplete_signups').length,1);rpc=[];
 const button={disabled:false};confirm=false;await a.saRemovePartner('lab','c2',button);assert.equal(rpc.length,0);
 confirm=true;await a.saRemovePartner('lab','c2',button);assert.equal(rpc.at(-1)[0],'dormeds_remove_partner');assert.equal(rpc.at(-1)[1].p_kind,'lab');assert.equal(a.refreshes,1);assert.equal(button.disabled,false);
 fail=true;await a.saRemovePartner('lab','c2',button);assert.equal(a.refreshes,1);assert.match(a.message,/not allowed/);
 fail=false;await a.saReviewDelivery({dataset:{id:'r4'}},true);assert.equal(rpc.at(-1)[0],'dormeds_review_delivery_request');
 const form={reportValidity:()=>true,querySelector:()=>button,elements:{full_name:{value:'Test'},phone:{value:'9876543210'},area:{value:'Ahmedabad'}}};
 await a.submitDeliveryApplication(form);assert.equal(rpc.at(-1)[0],'dormeds_delivery_apply');assert.equal(rpc.at(-1)[1].p_area,'Ahmedabad');
 console.log('Four category-specific directories, isolated requests, removal confirmation, failure handling and delivery submission passed.');
})().catch(e=>{console.error(e);process.exitCode=1});
