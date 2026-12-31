const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const els={}; class DormedsApp{constructor(){this.user={id:'staff'}} toast(){}}
let currentForm,call=null,shown=null;
const host={isConnected:true,querySelector:()=>notice};
const notice={textContent:''},btn={disabled:false};
const doc={getElementById:id=>id==='dm-business-hours-form'?currentForm:null};
const ctx={DormedsApp,document:doc,window:{supabase:{rpc:async(n,p)=>{call={n,p};return {data:{hours:p.p_hours,open_now:true}}}}}};
vm.runInNewContext(fs.readFileSync('business-hours.js','utf8'),ctx);
const a=new DormedsApp();a._showBusinessHours=(_,data)=>{shown=data;};
for(let i=0;i<7;i++){els['mode'+i]={value:'closed'};els['start'+i]={value:'09:00'};els['end'+i]={value:'21:00'};}
currentForm={isConnected:true,elements:els,reportValidity:()=>true,closest:()=>host,querySelector:s=>s==='[type=submit]'?btn:notice};
(async()=>{
 a.toggleBusinessHourRow(currentForm,0);assert.equal(els.start0.disabled,true);
 els.mode1.value='hours';els.start1.value='22:00';els.end1.value='02:00';a.copyBusinessHours(currentForm);assert.equal(els.start6.value,'22:00');assert.equal(els.end0.value,'02:00');assert.equal(els.start6.disabled,false);
 els.mode0.value='closed';els.mode6.value='all_day';
 els.end1.value='22:00';await a.saveBusinessHours(currentForm);assert.equal(call,null);assert.match(notice.textContent,/must differ/);
 els.end1.value='02:00';await a.saveBusinessHours(currentForm);assert.equal(call.n,'dormeds_save_my_business_hours');assert.equal(call.p.p_hours[0].mode,'closed');assert.equal(call.p.p_hours[6].mode,'all_day');assert.equal(call.p.p_hours[1].start,'22:00');assert.equal(call.p.p_hours[1].end,'02:00');assert.equal(shown.open_now,true);assert.equal(btn.disabled,false);console.log('Business hours editor: weekly copy, off day, 24 hours, overnight, validation, server save passed.');
})().catch(e=>{console.error(e);process.exitCode=1});