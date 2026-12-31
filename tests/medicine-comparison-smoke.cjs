const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const nodes={};
class DormedsApp{
  constructor(){this.g={lat:23,lon:72,source:'manual'};this.db={search:()=>[],get:()=>[],getOne:()=>({name:'Dolo 650'}),autocomplete:()=>[]};}
  getPartnerLocation(){return this.g;}
  cSearch(){return 'sample browse';}
  cProduct(){return 'product detail';}
  viewCustomer(){}
  findPartnerPharmacies(){this.directory=true;}
  loadPartnerStaff(){this.legacy=true;}
  toast(m){this.message=m;}
}
const ctx={DormedsApp,document:{getElementById:id=>nodes[id]},window:{},location:{hash:'#/customer/home'},console,setTimeout,clearTimeout};
vm.runInNewContext(fs.readFileSync('medicine-comparison.js','utf8'),ctx);
(async()=>{
 const a=new DormedsApp();
 assert.equal(a.cSearch(''),'sample browse');
 assert.match(a.cSearch('Dolo%20650'),/Find medicine nearby/);
 assert.match(a.cSearch('%3Cscript%3E'),/&lt;script&gt;/);
 assert.match(a.cProduct('x'),/Dolo 650/);
 a.openMedicineSearch('Dolo 650');assert.equal(ctx.location.hash,'#/customer/search/Dolo%20650');
 nodes['partner-medicine-query']={value:'Dolo'};a.findPartnerPharmacies();assert.equal(ctx.location.hash,'#/customer/search/Dolo');
 nodes['partner-medicine-query'].value='';a.findPartnerPharmacies();assert.equal(a.directory,true);
 const root=nodes['dm-comparison-results']={dataset:{query:'Dolo'},innerHTML:'',textContent:''};
 const near={id:'near',name:'Nearby & <pharmacy>',phone:'1234567890',address:'A',distance_km:1.2,open_now:true,items:[{medicine_name:'Dolo 650 tablet',price:30,pack_label:'strip of 15 tablets'}]};
 const far={id:'far',name:'Far pharmacy',phone:'9876543210',address:'B',distance_km:3,open_now:true,items:[{medicine_name:'Dolo 650 tablet',price:25,pack_label:'strip of 10 tablets'},{medicine_name:'Dolo 500 tablet',price:null,pack_label:null}]};
 const closed={id:'closed',name:'Closed pharmacy',phone:'javascript:alert(1)',address:'C',distance_km:0.6,open_now:false,items:[{medicine_name:'Dolo 650 tablet',price:null}]};
 let args;
 ctx.window.supabase={rpc:async(n,p)=>{args={n,p};return {data:{radius_km:4,pharmacies:[far,closed,near]}}}};
 await a.loadMedicineComparison();
 assert.equal(args.n,'dormeds_compare_medicine_pharmacies');assert.equal(args.p.p_medicine,'Dolo');assert.equal(args.p.p_lat,23);
 assert.match(root.innerHTML,/Within 4 km/);assert.match(root.innerHTML,/₹30/);assert.match(root.innerHTML,/strip of 15 tablets/);
 assert.match(root.innerHTML,/1.2 km/);assert.match(root.innerHTML,/Est. 25–35 min/);assert.match(root.innerHTML,/ETA unavailable/);
 assert.match(root.innerHTML,/Price on enquiry/);assert.match(root.innerHTML,/Nearby &amp; &lt;pharmacy&gt;/);assert.doesNotMatch(root.innerHTML,/javascript:alert/);
 assert.ok(root.innerHTML.indexOf('Closed pharmacy')<root.innerHTML.indexOf('Far pharmacy'));
 a.renderMedicineComparison('price');assert.ok(root.innerHTML.indexOf('Far pharmacy')<root.innerHTML.indexOf('Nearby &amp;'));
 a.renderMedicineComparison('open');assert.doesNotMatch(root.innerHTML,/Closed pharmacy/);
 a.renderMedicineComparison('time');assert.ok(root.innerHTML.indexOf('Nearby &amp;')<root.innerHTML.indexOf('Far pharmacy'));
 ctx.window.supabase.rpc=async()=>({data:{radius_km:12,pharmacies:[]}});
 await a.loadMedicineComparison();assert.match(root.innerHTML,/Expanded to 12 km/);assert.match(root.innerHTML,/No partner pharmacies reporting matching stock/);
 let resolve;ctx.window.supabase.rpc=()=>new Promise(r=>resolve=r);
 const wait=a.loadMedicineComparison();a.g={lat:24,lon:72,source:'manual'};root.innerHTML='new location';resolve({data:{radius_km:4,pharmacies:[near]}});await wait;assert.equal(root.innerHTML,'new location');
 ctx.window.supabase.rpc=async()=>({error:{code:'PGRST202'}});await a.loadMedicineComparison();assert.match(root.innerHTML,/temporarily unavailable/);assert.doesNotMatch(root.innerHTML,/₹30/);
 const staff=nodes['partner-staff-panel']={innerHTML:'',textContent:''};
 a.user={id:'pharmacy'};
 const pharmacy={id:'p',name:'My pharmacy',active:true,is_open:true,open_until:'2099-12-31'};
 const stock=[{medicine_name:'Dolo 650 tablet',quantity:5,selling_price:30,pack_label:'strip of 15',updated_at:'2026-12-27'}];
 ctx.window.supabase.from=table=>({select:()=>({eq:()=>({maybeSingle:async()=>({data:pharmacy}),order:async()=>({data:stock})})})});
 await a.loadPartnerStaff();assert.match(staff.innerHTML,/Selling price/);assert.match(staff.innerHTML,/Pack size/);assert.match(staff.innerHTML,/₹30/);
 const button={disabled:false};const form=nodes['dm-priced-stock-form']={elements:{medicine:{focus(){}},quantity:{},price:{},pack:{}},reportValidity:()=>true,querySelector:()=>button};
 a.editPricedPartnerStock(0);assert.equal(form.elements.price.value,30);assert.equal(form.elements.pack.value,'strip of 15');
 ctx.window.supabase.rpc=async(n,p)=>{args={n,p};return{};};
 await a.savePricedPartnerStock(form);assert.equal(args.n,'dormeds_partner_set_priced_stock');assert.equal(args.p.p_quantity,5);assert.equal(args.p.p_price,30);assert.equal(args.p.p_pack,'strip of 15');
 assert.equal(button.disabled,false);
 // Same source for inventory and public search: simulate the server RPC boundary.
 const inventory=new Map();
 ctx.window.supabase.rpc=async(n,p)=>{
   if(n==='dormeds_partner_set_priced_stock'){
     inventory.set(p.p_name.toLowerCase(),{medicine_name:p.p_name,quantity:p.p_quantity,price:p.p_price,pack_label:p.p_pack});return {};
   }
   assert.equal(n,'dormeds_compare_medicine_pharmacies');
   const items=[...inventory.values()].filter(i=>i.quantity>0&&i.medicine_name.toLowerCase().includes(p.p_medicine.toLowerCase()));
   return {data:{radius_km:4,pharmacies:items.length?[{...near,items}]:[]}};
 };
 form.elements.medicine.value='Example brand (generic) 500mg tablet';form.elements.quantity.value=7;form.elements.price.value=42;form.elements.pack.value='10 tablets';
 await a.savePricedPartnerStock(form);
 root.dataset.query='generic';await a.loadMedicineComparison();assert.match(root.innerHTML,/Example brand/);assert.match(root.innerHTML,/₹42/);
 form.elements.quantity.value=0;await a.savePricedPartnerStock(form);await a.loadMedicineComparison();assert.doesNotMatch(root.innerHTML,/Example brand/);
 // The real staff route wrapper must render exactly one live panel, never the demo editor.
 class StaffApp {viewDash(app,role,v){app.body.innerHTML='legacy '+v;}loadPartnerStaff(){this.loads=(this.loads||0)+1;}phInventory(){return 'demo inventory';}phPricing(){return 'demo pricing';}}
 const staffCtx={DormedsApp:StaffApp,window:{DORMEDS_STAFF_PORTAL:true},document:{getElementById:()=>null},location:{},console};
 for(const f of ['pharmacy-nearby.js','medicine-comparison.js'])vm.runInNewContext(fs.readFileSync(f,'utf8'),staffCtx);
 const sa=new StaffApp();sa.loadPartnerStaff=()=>{sa.loads=(sa.loads||0)+1;};
 const body={innerHTML:'',insertAdjacentHTML(_,s){this.innerHTML=s+this.innerHTML;}};const app={body,querySelector:()=>body};
 for(const v of ['inventory','pricing']){sa.viewDash(app,'pharmacy',v);assert.match(body.innerHTML,/partner-staff-panel/);assert.doesNotMatch(body.innerHTML,/legacy/);}
 assert.equal(sa.phInventory(),'');assert.equal(sa.phPricing(),'');
 sa.viewDash(app,'pharmacy','home');assert.match(body.innerHTML,/partner-staff-panel/);assert.match(body.innerHTML,/legacy home/);assert.equal(sa.loads,3);
 console.log('Medicine comparison: live RPC, filters, price pack, ETA, escaping, no-stock/error/stale location, staff edit/save passed.');
})().catch(e=>{console.error(e);process.exitCode=1;});
