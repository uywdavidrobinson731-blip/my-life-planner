// Offline tests. No real user records or network requests.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const html=fs.readFileSync('index.html','utf8'), js=html.split('<script>')[1].split('</script>')[0];
assert.ok(html.includes(crypto.createHash('sha256').update(js).digest('base64')));
const local=new Map(),dom={}, el=q=>dom[q]??={append(){},addEventListener(){},showModal(){this.open=true},close(){this.open=false},classList:{remove(){},toggle(){}},matches(){return false}};
const ctx={assert,console,crypto,setTimeout(){},clearTimeout(){},document:{querySelector:el,body:el('body'),addEventListener(){},activeElement:el('active')},window:{scrollTo(){}},sessionStorage:{setItem(k,v){local.set(k,v)},getItem(k){return local.get(k)}}};
const init=js.split("let clicked=false;")[0];
vm.runInNewContext(init+ `
(async()=>{
let count=0;let db=new Map(),seq=0;
api=async(path,body)=>{
 assert.equal(path,'/rest/v1/rpc/planner_sync');
 if(body.strict_restore&&body.since_rev!==seq)throw Error('conflict');
 for(const op of body.edits)if((db.get(op.id)?.rev||0)!==op.base)throw Error('conflict');
 for(let op of body.edits)db.set(op.id,{id:op.id,value:op.value,rev:++seq});
 return {rev:seq,rows:[...db.values()].filter(x=>x.rev>body.since_rev)}
};
keep({access_token:'stub',expires_in:3600});
await sync();
let ok=(a,b)=>{assert.deepEqual(a,b);count++};
day='2026-12-31'; today=day;
ok(add(day,1),'2027-01-01');ok(monday('2027-01-03'),'2026-12-28');ok(stepM(day,1),'2027-01-01');ok(range('2024-02-18','month')[1],'2024-02-29');ok(add('2026-03-01',-1),'2026-02-28');ok(duration({from:'23:55',to:'00:15'}),20);
const renderAll=()=>{for(const k in pages){page=k;focus='';render();ok($('#shell').innerHTML.includes('undefined'),false);ok($('#shell').innerHTML.includes('data-act='),true)}};
renderAll();
const examples=[
 ['area',{rank:1}],['vision',{scale:'5 年',area:'area'}],['project',{area:'area',end:'2027-01-02',status:'进行中'}],
 ['goal',{date:'2026-12',status:'进行中',area:'area'}],['task',{type:'项目推进',project:'project'}],['event',{type:'实际',from:'08:00',to:'08:45',project:'project'}],
 ['habit',{scope:'项目打卡',project:'project',cycle:'每周',target:3,enabled:'启用',unit:'次'}],['action',{habit:'habit',valid:'符合',amount:1,minutes:25}],
 ['note',{state:'inbox',color:'2'}],['board',{}],['log',{board:'board'}],['money',{type:'支出',amount:10.41,category:'test'}],['month',{}],['week',{}],['journal',{text:'memo'}]];
const make=([kind,extra])=>({id:kind,kind,date:day,title:'<img src=q onerror=x>',...extra});
for(const def of examples){let x=normalize(make(def));await save([x]);ok(get(x.id).kind,x.kind);if(!['week','month','journal'].includes(x.kind))ok(fields(x).length>10,true)}
renderAll();
for(let k of ['area','project','habit']){page=focus=k;render();ok($('#shell').innerHTML.includes('<img src=q'),false)}
focus='';page='daily';ok(worked(work()),70);ok(area(get('action')),'area');
await act('toggle:task');ok(progress(get('project')),100);ok(work().length,3);ok(eventsOn('2027-01-02').length,1);
await act('toggle:task');ok(progress(get('project')),0);await act('postpone:task');ok(get('task').date,'2027-01-01');
await act('state:project:已暂停');ok(get('project').status,'已暂停');await act('state:project:进行中');ok(get('project').status,'进行中');
ok(hot(get('habit')).length,1);ok(passes({amount:1,minimum:2}),false);
await act('park:note:park');ok(get('note').date,'2026-12-31');ok(get('note').state,'park');
await act('park:note:archive');ok(get('note').state,'archive');
ok(cents(get('money')),1041);
await save([{...get('note'),state:'converted',dest:'task',previous:'park'}, {...get('task'),source:'note',origin:day}]);ok(get('task').origin,day);
let unlinked=erase(get('task')).find(x=>x.id==='note');ok(unlinked.state,'park');
ok(range('2027-01-01','week')[0],'2026-12-28');ok(range('2027-01-01','week')[1],'2027-01-03');
ok(range('2026-12-31','year')[0],'2026-01-01');ok(range('2026-12-31','year')[1],'2026-12-31');
ok(get('goal').date,month(day));ok(goals().length,1);
ok(uniq([1,1,2]).length,2);ok(pct(1,4),25);

let data=JSON.parse(JSON.stringify({format:'my-life-planner/1',records:all()}));ok(parseBackup(data).length,15);
let fail=false;try{parseBackup({format:data.format,records:[{id:'bad'}]})}catch{fail=true}ok(fail,true);
for(let x of all()){await save([{...x,detail:'changed'}]);ok(get(x.id).detail,'changed')}
for(let x of all()){await save(erase(x));ok(!get(x.id),true)}ok(rows.size,0);
await sync(parseBackup(data),true);ok(rows.size,15);
rows=new Map();versions=new Map();rev=0;await sync();ok(rows.size,15);ok(worked(work()),70);
let timed=normalize({...get('action'),from:'11:30',to:'12:15'});await save([timed]);
ok(eventsOn(day).filter(actual).length,2);ok(worked(work()),90);ok(worked(eventsOn(day).filter(actual)),90);
await save(erase(get('action')));ok(worked(work()),45);ok(hot(get('habit')).length,0);
await save(erase(get('project')));ok(get('task').project,'');ok(get('event').area,'area');
autosave({dataset:{write:'d_'+day,kind:'journal',date:day},name:'text',value:'draft'});await flush();ok(get('d_'+day).text,'draft');
console.log(count+' assertions passed');
})()`,ctx).catch(err=>{console.error(err);process.exitCode=1})

