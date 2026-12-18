// Offline tests. No real user records or network requests.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const html=fs.readFileSync('index.html','utf8'), js=html.split('<script>')[1].split('</script>')[0];
assert.ok(html.includes(crypto.createHash('sha256').update(js).digest('base64')));
const local=new Map(),dom={}, el=q=>dom[q]??={append(){},addEventListener(){},showModal(){this.open=true},close(){this.open=false},classList:{items:new Set(),add(k){this.items.add(k)},remove(k){this.items.delete(k)},contains(k){return this.items.has(k)},toggle(){}},matches(){return false}};
const ctx={TextEncoder,FormData:class extends Map {constructor(f){super(Object.entries(f?.fields||{}))}getAll(k){return this.get(k)||[]}},URL,assert,console,crypto,setTimeout(){},clearTimeout(){},document:{querySelector:el,body:el('body'),addEventListener(){},activeElement:el('active')},window:{scrollTo(){}},sessionStorage:{setItem(k,v){local.set(k,v)},getItem(k){return local.get(k)}}};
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
const old=get('project');
let linked=normalize({...old,website:'https://example.org/study?part=2&lesson=3',progress:''});
ok(projectUrl(linked.website),'https://example.org/study?part=2&lesson=3');
ok(projectUrl('javascript:alert(1)'),'');ok(projectUrl('https://secret@example.org'),'');ok(projectUrl('file:///home'),'');
ok(projectLink({...old,website:'data:text/html,X'}),'');
ok(projectLink(linked).includes('noopener noreferrer'),true);
ok(projectLink(linked).includes('part=2&amp;lesson=3'),true);
ok(projectLink(linked).includes('<img'),false);
ok(externalProgress({...linked,id:'new'}),true);ok(externalProgress(linked),false);
await save([linked]);ok(projectCard().includes('打开网站'),true);ok(projectList([linked]).includes('打开网站'),true);
focus='project';ok(projectPage().includes('打开网站'),true);focus='';
ok(fields(linked).includes('name="website"'),true);await save([old]);
for(let k of ['area','project','habit']){page=focus=k;render();ok($('#shell').innerHTML.includes('<img src=q'),false)}
focus='';page='daily';ok(worked(work()),70);ok(area(get('action')),'area');
await act('toggle:task');ok(progress(get('project')),100);ok(work().length,3);ok(eventsOn('2027-01-02').length,1);
await act('toggle:task');ok(progress(get('project')),0);await act('postpone:task');ok(get('task').date,'2027-01-01');
$('#editor').elements={namedItem(){return null}};await act('state:project:已暂停');ok(formState.x.applyState,true);ok(get('project').status,'进行中');
await submitForm({fields:{detail:'time out'}});ok(get('project').status,'已暂停');await act('state:project:进行中');ok(get('project').status,'进行中');
ok(projectChanges(get('project')).length,2);await save(all('change').map(x=>({id:x.id,deleted:true})));
ok(hot(get('habit')).length,1);ok(passes({amount:1,minimum:2}),false);
// Both navigation entries open the inbox. Filtering never rewrites a note.
ok(shortcutBar().includes('data-act="nav:note"'),true);
ok(diary().includes('data-act="new:note"'),true);
await act('nav:note');ok(filter,'inbox');
ok(notePage().includes('data-act="filter:inbox" class="chosen"'),true);
ok(notePage().includes('edit:note'),true);
await act('filter:');ok(filter,'');ok(notePage().includes('edit:note'),true);
await act('nav:note');ok(filter,'inbox');
await act('park:note:park');
ok(notePage().includes('edit:note'),false);ok(notePage().includes('暂无待整理的便签'),true);
await act('filter:');ok(notePage().includes('edit:note'),true);
await act('nav:park');ok(filter,'');ok(notePage().includes('edit:note'),true);
await act('nav:note');ok(filter,'inbox');ok(notePage().includes('edit:note'),false);
await act('nav:daily');ok(filter,'');ok(get('note').date,'2026-12-31');ok(get('note').state,'park');
await act('park:note:archive');ok(get('note').state,'archive');
ok(cents(get('money')),1041);
await save([{...get('note'),state:'converted',dest:'task',previous:'park'}, {...get('task'),source:'note',origin:day}]);ok(get('task').origin,day);
await act('nav:note');ok(notePage().includes('edit:note'),false);
await act('filter:converted');ok(notePage().includes('edit:note'),true);
await act('nav:daily');await act('nav:note');ok(filter,'inbox');await act('nav:daily');
let unlinked=erase(get('task')).find(x=>x.id==='note');ok(unlinked.state,'park');
ok(range('2027-01-01','week')[0],'2026-12-28');ok(range('2027-01-01','week')[1],'2027-01-03');
ok(range('2026-12-31','year')[0],'2026-01-01');ok(range('2026-12-31','year')[1],'2026-12-31');
ok(get('goal').date,month(day));ok(goals().length,1);
ok(uniq([1,1,2]).length,2);ok(pct(1,4),25);

page='daily';focus='';await save([{...get('goal'),vision:'vision'}, {...prefs(),cinema:'area',links:'series,cinema,note'}]);
ok(leisureId(),'area');
ok(shortcutBar().includes('my-watchlist/#movies'),true);ok(shortcutBar().includes('随手记账'),false);
ok(shortcutBar().includes('我的剧集'),true);ok(shortcutBar().includes('我的电影'),true);
await save(bindGoals('project',['goal']));ok(linkedGoals(old).length,1);ok(linkedProjects(get('goal'))[0].id,'project');
ok(erase(old).find(x=>x.id==='goal').projectIds,'');
ok(erase(get('vision')).find(x=>x.id==='goal').vision,'');
await act('goal:goal');ok(focus,'goal');ok($('#shell').innerHTML.includes('project:project'),true);
await act('project:project');ok($('#shell').innerHTML.includes('goal:goal'),true);
await act('backpage');ok(page,'goal');ok(focus,'goal');
await act('vision:vision');ok($('#shell').innerHTML.includes('goal:goal'),true);
await act('area:area');ok($('#shell').innerHTML.includes('观剧观影'),true);
await act('cinema');ok(filter,'@screen');ok(page,'log');ok($('#shell').innerHTML.includes('我的电影'),true);
const w={date:day,id:'view',title:'Sample',kind:'log',media:'剧集',area:'area',number:3,minutes:120};await save([w]);
ok(review('week').includes('3 集'),true);ok(review('month').includes('2 小时'),true);ok(viewReview(range('2027-01-10','week')),'');
ok(fields(w).includes('观看日期'),true);ok(watchStats(range(day,'month')).includes('3 集'),true);
let pack={format:'my-life-planner/1',records:all()};ok(parseBackup(pack).length,17);
await save(erase(w));await save(erase(prefs()));await save(bindGoals('project',[]));
ok(linkedGoals(old).length,0);page='daily';filter='';focus='';
const trial={id:'linked',kind:'action',date:day,project:'project',forTask:'task',from:'14:00',to:'16:00',title:'test',amount:1,valid:'符合'};
const prepare=()=>{formState={x:trial,source:''}};
prepare();await submitForm({});ok(get('task').done,true);ok(progress(old),100);ok(worked(work()),190);ok(worked(eventsOn(day).filter(actual)),165);ok(on(work()).filter(x=>x.kind==='action').length,2);
ok(linksFor(get('linked')).includes('edit:task'),true);ok(taskRow(get('task')).includes('edit:linked'),true);
await save(erase(get('linked')));ok(get('task').done,false);ok(worked(work()),70);ok(progress(old),0);
await act('toggle:task');prepare();await submitForm({});await save(erase(get('linked')));ok(get('task').done,true);await act('toggle:task');
ok(get('task').done,false);
await act('guide');ok($('dialog').innerHTML.includes('周末'),true);close();
await act('customize');ok($('dialog').innerHTML.includes('随手记账'),true);close();
for(const k in pages){page=k;focus='';ok(!helpLine().includes('undefined'),true)}
page='daily';

const writeLog=async (id,values)=>{
 formState={x:get(id)||{id,kind:'log',date:day},source:''};
 await submitForm({fields:values,elements:{namedItem(){return {required:false}}}});
};
const noCategory={title:'',detail:'   一句话手记   ',area:'',board:''};
await writeLog('plainLog',noCategory);
ok(get('plainLog').detail,'一句话手记');ok(get('plainLog').title,'');
ok(get('plainLog').area,'');ok(get('plainLog').board,'');
ok(dayLog().split('一句话手记').length,2);
ok(review('month').includes('一句话手记'),true);
const basicFields=fields(get('plainLog'));
ok(basicFields.includes('＋ 新建分类'),true);ok(basicFields.includes('标题（选填）'),true);
ok(basicFields.includes('关联生活方向（选填）'),true);
page='log';filter='@none';ok(logPage().includes('一句话手记'),true);
const addCategory={...noCategory,board:'@new',newBoard:'   阅读    '};
let baseBoards=all('board').length;
await writeLog('plainLog',addCategory);
const category=get(get('plainLog').board);
ok(category.title,'阅读');ok(category.kind,'board');ok('newBoard' in get('plainLog'),false);
ok(all('board').length,baseBoards+1);
filter=category.id;ok(logPage().includes('一句话手记'),true);
ok(fields(get('plainLog')).includes('selected>阅读'),true);
await writeLog('similarLog',{...addCategory,area:'area',detail:'另一次记录'});
ok(all('board').length,baseBoards+1);ok(get('similarLog').board,category.id);
ok(area(get('similarLog')),'area');ok(area(get('plainLog')),'');
ok(areaDetail(get('area')).includes('另一次记录'),true);
await assert.rejects(writeLog('invalidLog',{...noCategory,detail:'  '}),/内容/);
await assert.rejects(writeLog('noName',{...addCategory,newBoard:' '}),/分类名称/);
ok(get('invalidLog'),undefined);ok(get('noName'),undefined);
await save(erase(category));
ok(get('plainLog').board,'');ok(get('similarLog').area,'area');
ok(get('plainLog').detail,'一句话手记');
await save(erase(get('plainLog')));await save(erase(get('similarLog')));
page='daily';filter='';

let data=JSON.parse(JSON.stringify({format:'my-life-planner/1',records:all()}));ok(parseBackup(data).length,15);
let fail=false;try{parseBackup({format:data.format,records:[{id:'bad'}]})}catch{fail=true}ok(fail,true);
for(let x of all()){await save([{...x,detail:'changed'}]);ok(get(x.id).detail,'changed')}
for(let x of all()){await save(erase(x));ok(!get(x.id),true)}ok(rows.size,0);
await sync(parseBackup(data),true);ok(rows.size,15);
rows=new Map();versions=new Map();rev=0;await sync();ok(rows.size,15);ok(worked(work()),70);
let timed=normalize({...get('action'),from:'11:30',to:'12:15'});await save([timed]);
ok(eventsOn(day).filter(actual).length,2);ok(worked(work()),90);ok(worked(eventsOn(day).filter(actual)),90);
// Dragging reshuffles display slots, not dates, projects or completion states.
const bounds=[{top:20,bottom:80},{top:80,bottom:215},{top:215,bottom:313},{top:313,bottom:375}];
ok(dropIndex(bounds,0,105),1);ok(dropIndex(bounds,0,235),2);ok(dropIndex(bounds,2,110),1);
ok(dropIndex(bounds,2,-8),0);ok(dropIndex(bounds,2,900),3);ok(dropIndex(bounds,1,190),1);
const orderIDs=()=>tasks().sort(taskOrder).map(x=>x.id);
const reorderItems=['one','two','three','four'].map((id,i)=>({kind:'task',id,title:id,date:day,created:100+i,done:i===3,project:i===1?'project':''}));
await save(reorderItems);
ok(orderIDs().join(','),'task,one,two,three,four');
ok((taskCard().match(/data-grip=/g)||[]).length,4);
ok(taskChanges(['one'],0,0).length,0);ok(taskChanges(['one'],0,-1).length,0);
const firstEdits=taskChanges(['one','two','three','four'],2,0);
ok(firstEdits.length,3);
await sync(firstEdits);
ok(orderIDs().join(','),'task,three,one,two,four');
ok(get('two').project,'project');
ok(get('four').done,true);ok(get('three').date,day);
ok(taskCard().indexOf('edit:three')<taskCard().indexOf('edit:one'),true);
ok(listPage().indexOf('edit:three')<listPage().indexOf('edit:one'),true);
const hiddenToken=taskSlot(get('one'));
await sync(taskChanges(['three','two'],0,1));
ok(orderIDs().join(','),'task,two,one,three,four');
ok(taskSlot(get('one')),hiddenToken);
await sync(taskChanges(orderIDs(),0,3));
ok(orderIDs().join(','),'two,one,three,task,four');
ok(get('task').date,'2027-01-01');ok(get('two').date,day);
rows=new Map();versions=new Map();rev=0;await sync();
ok(orderIDs().join(','),'two,one,three,task,four');
ok(parseBackup({format:'my-life-planner/1',records:all()}).find(r=>r.id==='two').listSlot,get('two').listSlot);
await save([{...get('two'),title:'retitled'}]);
ok(orderIDs()[0],'two');ok(get('two').project,'project');
await act('postpone:three');ok(get('three').date,'2027-01-01');
ok(taskSlot(get('three')).slice(0,10),get('three').date);
for(const item of reorderItems)await save(erase(get(item.id)));
ok(taskCard().includes('data-grip='),false);
await save(erase(get('action')));ok(worked(work()),45);ok(hot(get('habit')).length,0);
await save(erase(get('project')));ok(get('task').project,'');ok(get('event').area,'area');
autosave({dataset:{write:'d_'+day,kind:'journal',date:day},name:'text',value:'draft'});await flush();ok(get('d_'+day).text,'draft');

// Past entries can be searched without creating summaries or changing the originals.
await act('nav:daily');
const dec30='2026-12-30',jan1='2027-01-01',oct31='2026-10-31';
const diaryItems=[{id:'d_'+dec30,date:dec30,text:'· evening [tea] <b>evening</b>'},{id:'d_'+oct31,date:oct31,text:'Evening'},{id:'d_'+jan1,date:jan1,text:'January'}].map(j=>({...j,kind:'journal'}));
await save(diaryItems);
ok(memoryMatches(journalDates(),'',' evening ').join(','),dec30+','+oct31);
ok(memoryMatches(journalDates(),'2026-10','evening').join(','),oct31);
ok(matchText('[<b>','['),'<mark>[</mark>&lt;b&gt;');
ok(matchText('. .','.'),'<mark>.</mark> <mark>.</mark>');
await act('nav:memories');ok(period,'all');
query='eVening';render();
ok(memories().includes('<b>evening</b>'),false);
ok(memories().includes('<mark>Evening</mark>'),true);
ok(memories().includes('找到 2 篇日记'),true);
ok(memories().includes('data-act="reading:all" class="chosen"'),true);
await act('readDay:'+oct31);ok(day,oct31);ok(page,'daily');
ok(journalCard().includes('返回日记'),true);
await act('backpage');ok(query,'eVening');ok(page,'memories');
await act('reading:year');ok(query,'');ok((memories().match(/data-act="readMonth:/g)||[]).length,12);
await act('readMonth:2026-10');ok(period,'month');ok(memories().includes('Evening'),true);ok(memories().includes('draft'),false);
await act('readStep:1');ok(day,'2026-11-01');ok(memories().includes('Evening'),false);
await act('nav:daily');ok(day,today);
await act('readWeek:'+today);
ok(memories().includes('January'),true);ok(memories().includes('Evening'),false);ok(memories().includes('[tea]'),true);
await act('readStep:1');ok(memories().includes('January'),false);
await act('backpage');ok(day,today);
ok(calendar().includes('data-act="readDay:'+today+'"'),true);
// Picture storage, independent edits, strict backup, reload and removal.
const photoData='data:image/jpeg;base64,/9j/2Q==';
const pic={id:picId(dec30),kind:'photo',date:dec30,image:photoData};
ok(validPicture(pic.image),true);ok(validPicture('data:image/svg+xml;base64,/9j/2Q=='),false);
ok(validPicture('data:image/jpeg;base64,/9j/'+'a'.repeat(85000)),false);
await act('picture:'+dec30);ok($('dialog').innerHTML.includes('选择照片'),true);photoDraft=pic;
await act('savePhoto');ok(photoOn(dec30),pic.image);ok(photoDraft,null);
const shotBackup=JSON.parse(JSON.stringify({format:'my-life-planner/1',records:all()}));
ok(parseBackup(shotBackup).find(x=>x.id===pic.id).image,photoData);
for(const bad of [{...pic,date:jan1},{...pic,image:'https://example.invalid/'}]){
 let rejected=false;try{parseBackup({format:'my-life-planner/1',records:[bad]})}catch{rejected=true}ok(rejected,true)
}
await save(erase(pic));ok(photoOn(dec30),'');ok(wordsOn(dec30),diaryItems[0].text);
await sync(parseBackup(shotBackup),true);
rows=new Map();versions=new Map();rev=0;await sync();
ok(photoOn(dec30),photoData);ok(wordsOn(dec30),diaryItems[0].text);ok(yearSpread(journalDates()).includes('1 张照片'),true);
await save([{kind:'photo',id:picId('2026-12-15'),date:'2026-12-15',image:photoData}]);
ok(hasEntry('2026-12-15'),true);ok(journalDates().includes('2026-12-15'),true);
// Resumption moves only the chosen task, skipping completed or paused work.
const homeProject={id:'pR',kind:'project',date:oct31,status:'进行中',title:'test project',area:'area'};
const ongoing={id:'selected',title:'read',date:dec30,kind:'task',project:'pR',done:false,type:'必须完成'};
await save([homeProject,{...homeProject,id:'pPause',status:'已暂停'},ongoing,{...ongoing,id:'other',project:'',title:'other'},{...ongoing,id:'paused',project:'pPause'},{...ongoing,id:'past',done:true}]);
ok(oldTasks().some(x=>x.id==='selected'),true);
ok(oldTasks().some(x=>x.id==='paused'||x.id==='past'),false);
await act('resume');ok($('dialog').innerHTML.includes('恢复项目'),true);
await act('bring:selected');ok(get('selected').date,today);ok(get('selected').previousDate,dec30);
ok(get('other').date,dec30);ok(get('pPause').status,'已暂停');ok(focusStrip().includes('必须完成 read'),true);
ok(pendingChoices({project:'pR'}).includes('selected'),true);
let attempt={id:'recordR',kind:'action',project:'pR',date:dec30,amount:1,created:1000};
formState={x:attempt,source:''};
const totalBefore=worked(work());
await submitForm({fields:{completeTask:'selected',title:'read for a while',from:'11:05',to:'11:50'},elements:{namedItem(){return {required:false}}}});
ok(get('selected').completedVia,attempt.id);ok(get('selected').completed,dec30);
ok(get('recordR').forTask,'selected');ok(get('recordR').completeTask,undefined);
ok(get('recordR').minutes,45);ok(worked(work())-totalBefore,45);ok(pendingChoices({project:'pR'}),'');
ok(eventsOn(dec30).filter(x=>actual(x)&&x.id===attempt.id).length,1);
ok($('#toast').innerHTML.includes('待办已完成'),true);ok($('#toast').innerHTML.includes('dated:event:'+dec30),true);
ok($('#toast').innerHTML.includes('related:pR:'+dec30),true);
ok($('#toast').innerHTML.includes('related:area:'+dec30),true);
await act('related:pR:'+dec30);ok(page,'project');ok(focus,'pR');ok(day,dec30);ok($('#toast').hidden,true);
ok(projectTrail(homeProject).last.title,'read for a while');
await act('backpage');ok(day,today);
let duplicate=false;try{pairTask(attempt,{completeTask:'selected'})}catch{duplicate=true}ok(duplicate,true);
await save(erase(get('recordR')));ok(get('selected').done,false);ok(worked(work()),totalBefore);
// Switching to another site never produces a record. Durations require acceptance.
const startVisit=new Date(2026,11,31,23,50),endVisit=new Date(2027,0,1,0,15);
ok(visitDuration({at:+startVisit},endVisit).minutes,25);ok(visitDuration({at:+startVisit},endVisit).date,today);
ok(visitDuration({at:+startVisit},startVisit),null);ok(visitDuration({at:+startVisit},new Date(+startVisit+86400000)),null);
const initialCount=rows.size;
leavePlanner({dataset:{projectSite:'pR'}});ok($('#visit').hidden,false);ok($('#visit').innerHTML.includes('记推进'),true);
formState={x:attempt};visit.at-=25*60000;
ok(timeOffer(attempt).includes('带入'),true);ok(timeOffer({...attempt,project:'pPause'}),'');ok(rows.size,initialCount);
await act('skipSite');ok(visit,null);ok($('#visit').hidden,true);
leavePlanner({dataset:{watchSite:'电影'}});visit.at-=25*60000;
ok(timeOffer({kind:'log',media:'电影'}).includes('带入'),true);ok(timeOffer({kind:'log',media:'剧集'}),'');ok(rows.size,initialCount);
visit.at-=86400000;renderVisit();ok(visit,null);ok($('#visit').hidden,true);
renderAll();


// Test real page entry points and the steps between them, including data reloaded from the mock server.
await act('nav:daily');homeExpanded=false;shownProject='';
const beforeClose=diary();
ok(beforeClose.includes('今日重点'),true);
ok(beforeClose.includes('data-act="planTask:'),false);
ok(beforeClose.indexOf('class="openBook"')<beforeClose.indexOf('class="ribbon"'),true);
ok(beforeClose.includes('data-act="taskDetails"'),true);
ok(beforeClose.includes('name="must"'),true);
ok(beforeClose.includes('完成并记用时'),true);
ok(beforeClose.includes('data-paper="diary"'),true);
ok(beforeClose.includes('data-paper="diary" open'),false);
ok(beforeClose.includes('data-paper="schedule"'),true);
ok(beforeClose.includes('data-paper="notes"'),true);
ok(beforeClose.includes('data-paper="life"'),true);
ok(beforeClose.includes('data-paper="habits"'),true);
ok(beforeClose.includes('data-act="move:pR"'),true);
ok(beforeClose.includes('历史记录'),true);
await save([{...homeProject,id:'extraProject',title:'another',next:'next action'},
 {id:'appointmentX',kind:'event',type:'固定日程',date:day,from:'09:00',to:'09:45',title:'meeting',project:'pR'},
 {id:'limitX',kind:'event',type:'DDL',date:day,title:'submit'},
 {id:'plainX',kind:'task',date:day,title:'ordinary',type:'其他'}]);
ok(continued().includes('切换正在推进的项目'),true);ok(continued().includes('move:pR'),true);
ok(pickedTaskProject(),'');shownProject='pPause';ok(pickedTaskProject(),'');shownProject='extraProject';ok(pickedTaskProject(),'extraProject');ok(continued().includes('move:extraProject'),true);ok(continued().includes('next action'),true);shownProject='';
ok(fixedRow().includes('09:00'),true);ok(fixedRow().includes('submit'),true);
ok(dailyTasks().includes('展开全部待办'),true);ok(dailyTasks().includes('edit:plainX'),false);
await act('expandTasks');ok(diary().includes('edit:plainX'),true);ok(homeExpanded,true);
await act('expandTasks');ok(homeExpanded,false);
await act('readDay:'+dec30);ok(openPapers.has('diary'),true);ok(journalCard().includes('返回日记'),false);
await act('nav:daily');ok(day,today);
await act('resume');ok($('dialog').innerHTML.includes('defer:other'),true);ok($('dialog').innerHTML.includes('setAside:other'),true);
await act('defer:other');ok($('dialog').innerHTML.includes('2027-01-01'),true);ok(get('other').date,dec30);
await bringTo(get('other'),jan1);ok(get('other').date,jan1);
await save([{...get('other'),date:dec30}]);await act('setAside:other');
ok(tasks().some(t=>t.id==='other'),false);ok(get('other').skipped,true);ok(get('other').done,false);
ok(oldTasks().some(t=>t.id==='other'),false);ok(review('week').includes('edit:other'),false);
rows=new Map();versions=new Map();rev=0;await sync();
await act('nav:task');ok(listPage().includes('已放下'),true);await act('filter:aside');ok(listPage().includes('bring:other'),true);
await act('bring:other');ok(day,today);ok(get('other').skipped,false);ok(get('other').done,false);ok(get('other').date,today);
ok(get('paused').date,dec30);
const originalAction={kind:'action',id:'fromPlan',planned:'appointmentX',project:'pR',date:today,amount:1};
ok(pendingChoices(originalAction).includes('selected'),true);
formState={x:originalAction,source:''};
await submitForm({fields:{completeTask:'selected',title:'actual action',from:'09:01',to:'09:46'},elements:{namedItem(){return {required:false}}}});
ok(get('selected').done,true);ok(get('fromPlan').planned,'appointmentX');
ok(impactRows(get('fromPlan')).includes('待办已完成'),true);
ok($('#toast').innerHTML.includes('累计 0 分钟 → 45 分钟'),true);
ok($('#toast').innerHTML.includes('有效打卡'),true);
ok($('#toast').innerHTML.includes('实际日程'),true);
ok(diary().includes('impact:fromPlan'),true);
ok(planCard(get('appointmentX'),false,[]).includes('实际记录'),true);
ok(worked(work().filter(t=>t.project==='pR')),45);
await act('impact:fromPlan');ok($('dialog').innerHTML.includes('这次记录的关联'),true);ok($('dialog').innerHTML.includes('累计 45 分钟'),true);
await save([{...get('fromPlan'),to:'09:27',minutes:26}]);ok(impactRows(get('fromPlan')).includes('累计 26 分钟'),true);
await save(erase(get('fromPlan')));ok(get('selected').done,false);ok(diary().includes('impact:fromPlan'),false);
const rawNote={date:oct31,kind:'note',title:'<capture>',id:'rawN',state:'inbox',color:'2'};
await save([rawNote]);await act('collect:rawN');ok(get('rawN').state,'park');ok(get('rawN').date,oct31);
ok($('#toast').innerHTML.includes('park:rawN:inbox'),true);await act('park:rawN:archive');
ok(sticky(get('rawN')).includes('放回停车场'),true);await act('parked:rawN');ok(filter,'archive');
await act('park:rawN:park');await act('park:rawN:inbox');
formState={source:'rawN',x:{kind:'task',date:jan1,id:'fromNote',title:'<capture>',type:'其他'}};
await submitForm({});
ok(get('fromNote').origin,oct31);ok(get('fromNote').date,jan1);
ok($('#toast').innerHTML.includes('dated:task:'+jan1),true);ok(sticky(get('rawN')).includes('待办 · '+jan1),true);
ok(sticky(get('rawN')).includes('<capture>'),false);
await act('dated:task:'+jan1);ok(listPage().includes('edit:fromNote'),true);ok(listPage().includes('原始便签'),true);
await save(erase(get('fromNote')));ok(get('rawN').state,'inbox');
ok(fields({kind:'log'}).includes('分类和生活方向（选填）'),true);
ok(fields({kind:'action',project:'pR'}).includes('打卡规则、数量和备注'),true);
await act('nav:daily');renderAll();


// Life review and project history use the original records; shared summaries stay live.
day=today='2026-12-31';
const fieldsForm=fields=>({fields,elements:{namedItem:()=>({required:false})}});
ok(isDay('2024-02-29'),true);ok(isDay('2025-02-29'),false);
ok(recallRange('recent')[0],'2026-09-30');ok(recallRange('half')[1],'2026-06-30');
await save([{id:'memP',title:'Course',kind:'project',date:'2025-12-10',status:'进行中',area:'',next:'Read another chapter'},
 {id:'mem1',title:'Reread',kind:'note',state:'archive',date:'2026-06-12'},
 {id:'mem2',title:'Reread two',kind:'note',state:'converted',dest:'memP',date:'2026-06-15'},
 {id:'d_2025-12-13',kind:'journal',date:'2025-12-13',text:'snow outside'},
 {id:'d_2026-10-13',kind:'journal',date:'2026-10-13',text:'<memx> a walk on the hill'},
 {id:'mem3',kind:'log',date:'2026-11-14',title:'Weekend',detail:'One hill'},
 {id:'mem4',kind:'log',date:'2026-01-12',title:'Cinema',media:'电影',number:1},
 {id:'mem5',kind:'log',date:'2026-09-30',title:'Episode',media:'剧集',number:1}]);
await act('nav:memories');ok(memories().includes('以前的想法'),true);
await act('readMonth:2025-12');ok(memories().includes('snow outside'),true);
await act('reading:all');await act('recall:ideas');ok(recallSpan,'half');
ok(recallData().filter(x=>x.heading?.includes('Reread')).length,2);
ok(memories().includes('project:memP'),true);ok(memories().includes('parked:mem1'),true);
await act('recall:joy');ok(recallData().length,0);
await act('happy:d_2026-10-13');await act('happy:mem3');ok(recallData().length,2);
ok(memories().includes('<memx>'),false);
submitRecall(fieldsForm({q:'hill',duration:'recent'}));ok(recallData().length,2);ok(memories().includes('<mark>hill</mark>'),true);
submitRecall(fieldsForm({q:'',duration:'custom',start:'2026-11-01',end:'2026-11-30'}));ok(recallData().length,1);
await act('open:2026-11-14');await act('backpage');ok(recallMode,'joy');ok(recallData().length,1);
await act('happy:mem3');ok(recallData().length,0);
await act('recall:shelf');ok(recallSpan,'year');ok(recallData().some(v=>v.group==='电影'),true);
ok(recallData().some(v=>v.group==='剧集'),true);
await act('readBook');ok(formState.x.book,true);
await submitForm(fieldsForm({title:'Book One',date:'2026-10-01'}));ok(recallData().some(v=>v.group==='阅读'),true);
const bookItem=all('log').find(x=>x.book);ok(title(bookItem.board),'阅读');
await save([{...bookItem,id:'reread',date:'2026-10-02'}]);
ok(mediaShelf(recallData('shelf','year','book one'),12).includes('2 条'),true);
const earlierWork=worked(work());
await act('state:memP:已暂停');close();ok(get('memP').status,'进行中');ok(projectChanges(get('memP')).length,0);
await act('state:memP:已暂停');await submitForm(fieldsForm({detail:'another deadline',next:'first section'}));ok(get('memP').next,'first section');
ok(whyStopped(get('memP')).includes('another deadline'),true);ok(get('memP').status,'已暂停');
await act('state:memP:进行中');ok(projectChanges(get('memP')).length,2);ok(whyStopped(get('memP')),'');
await act('retro:memP');await submitForm(fieldsForm({date:'2025-08-22',status:'已暂停',detail:'old pause'}));
ok(get('memP').status,'进行中');ok(recallData('changes','past','old pause').length,1);
await act('recall:changes');ok(memories().includes('another deadline'),true);
const pause=projectChanges(get('memP')).find(z=>z.detail==='another deadline');
await act('edit:'+pause.id);await submitForm(fieldsForm({detail:'new reason'}));ok(get('memP').status,'进行中');
ok(recallData('changes','year','another deadline').length,0);
ok(recallData('changes','year','new reason').length,1);ok(worked(work()),earlierWork);
ok(parseBackup({format:'my-life-planner/1',records:all()}).some(x=>x.kind==='change'),true);
day=today;ok(continued().includes('其他进行中的项目'),true);
const catalog={extras:{a:{id:'a',cn:'Film A',kind:'movie'},b:{id:'b',cn:'Film B',kind:'movie'},c:{id:'c',cn:'Cinema',kind:'movie'}},records:{
 a:{status:'已看完',viewed:'2026-03-04',updated:10000,notes:'never copy'},
 b:{status:'已看完',updated:20000},
 c:{status:'想重温',viewed:'2026-01-12'},
 3:{status:'在看',watched:18,updated:10001,viewed:'2026-04-04'}}};
watchItems=watchRows(catalog,[{id:3,cn:'Series'}]);
ok(watchItems.length,4);ok(linkedFilms().length,0);watchOn=true;
ok(JSON.stringify(watchItems).includes('never copy'),false);
ok(linkedFilms().length,1);ok(linkedFilms()[0].date,'2026-03-04');
ok(watchItems.find(x=>x.id==='3').date,'');ok(watchResults().includes('累计 18 集'),true);
ok(recallData('shelf','year','Film A').length,1);
ok(recallData('shelf','year','Film B').length,0);
watchPick(linkedFilms()[0].index,watchRevision);
ok(formState.x.watchId,'a');ok(formState.x.date,'2026-03-04');ok(formState.x.minutes,undefined);
await submitForm({});ok(linkedFilms().length,0);ok(recallData('shelf','year','Film A').length,1);
watchReset();ok(watchItems.length,0);ok(recallData('shelf','year','Film A').length,1);
const testTable=[{A:'活动名称',B:'开始时间',C:'总时长'},
 {A:'Notes',B:'2026/9/1 09:30',C:'1小时10分'},
 {A:'Notes',B:'2026/9/1 09:30',C:'1小时10分'},
 {A:'Reading 1',B:'2026-01-20',C:'00:20:00'},
 {A:'Reading 2',B:'2026-02-29',C:'00:20:00'},
 {A:'review',B:'2027-01-20',C:'00:20:00'},
 {A:'课后题',B:'46040',C:'0.125'}];
const sample=timerValues(testTable,get('memP'));ok(sample.repeated,1);ok(sample.skipped,2);
ok(sample.items.map(x=>x.minutes).join(','),'70,20,180');
ok(timerValues(testTable,get('memP')).items.length,3);
timerBatch={project:'memP',items:sample.items};
await commitTimer({dataset:{p:'memP'},fields:{entry:['0','2']}});
ok(worked(work())-earlierWork,250);ok(timerValues(testTable,get('memP')).items.length,1);
ok(recallData('all','year','Notes').some(x=>x.row.project==='memP'),true);
const archive=JSON.parse(JSON.stringify({format:'my-life-planner/1',records:all()}));
ok(parseBackup(archive).length,all().length);
rows=new Map();versions=new Map();rev=0;await sync();
ok(get('d_2026-10-13').happy,true);ok(get(pause.id).detail,'new reason');
ok(worked(work())-earlierWork,250);ok(timerValues(testTable,get('memP')).items.length,1);
await act('nav:daily');renderAll();

console.log(count+' assertions passed');
})()`,ctx).catch(err=>{console.error(err);process.exitCode=1})

