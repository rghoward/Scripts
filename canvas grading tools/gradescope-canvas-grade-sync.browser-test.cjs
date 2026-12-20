// Offline browser checks for the grade sync workspace; never contacts Canvas or Gradescope.
const fs=require('fs'),{spawnSync}=require('child_process'),path=require('path'),os=require('os');
const folder=fs.mkdtempSync(path.join(os.tmpdir(),'grade-sync-test-'));
const fixture=path.join(folder,'fixture.html');
let src=fs.readFileSync(path.join(__dirname,'gradescope-canvas-grade-sync.user.js'),'utf8').replace(/\blocation\b/g,'mockLocation');
src=src.replace('  renderActionHistory();discoverAssignments().catch(error=>setMessage(error.message,\'bad\'));resumeNativeRosterSync();',`
state.gsAssignments=[{id:'1',name:'Homework 1',is_published:true},{id:'2',name:'Homework 2',is_published:true}];
state.canvasAssignments=[{id:11,name:'Homework 1'},{id:12,name:'Homework 2'}];
state.assignmentFilter='attention';render();openTool();
queueMicrotask(async()=>{
try {
 const assert=(v,m)=>{if(!v)throw Error(m)};
 assert(panel.getBoundingClientRect().width===innerWidth,'full width');
 const toolbar=document.querySelector('#toolbar');
 const sidebar=document.querySelector('.sidebar--content'),roster=document.querySelector('.js-sidebarRoster');
 const rubricImport=document.querySelector('#gs-rubric-json-import'),rubricDelete=document.querySelector('#rubric-delete');
 assert(launcherRow.parentElement===sidebar&&launcherRow.previousElementSibling===roster,'tools below instructors');
 assert(launcherRow.contains(launch)&&launcherRow.contains(rubricImport)&&launcherRow.contains(rubricDelete),'all tools in sidebar');
 assert(toolbar.getBoundingClientRect().height===54&&!toolbar.getAttribute('style'),'native footer untouched');
 assert(rubricImport.getBoundingClientRect().bottom<=rubricDelete.getBoundingClientRect().top,'rubric buttons stack');
 assert(rubricDelete.getBoundingClientRect().bottom<=launch.getBoundingClientRect().top,'sync stacks below rubric buttons');
 assert(launch.getBoundingClientRect().right<=sidebar.getBoundingClientRect().right,'buttons fit sidebar');
 document.body.append(rubricImport);placeLauncher();
 assert(rubricImport.parentElement===launcherRow,'recovers older helper repositioning');
 assert(rows.textContent.includes('No assignments match'),'filtered empty state');
 syncAll.click();
 assert(!publishPlan.hidden,'preview opens');
 assert(publishPlan.querySelectorAll('.gcsi-plan-row').length===2,'sync all ignores filter');
 assert(!document.querySelector('#gcsi-post-preview-apply').disabled,'confirmation available');
 document.querySelector('#gcsi-post-preview-cancel').click();
 assert(publishPlan.hidden,'cancel preview');
 document.querySelector('.gcsi-advanced-toggle input').click();
 assert(panel.classList.contains('gcsi-advanced'),'advanced toggle');
 setBusy(true);setMessage('Checking 1 of 2 assignments…');
 assert(activity.classList.contains('gcsi-working'),'working indicator');
 assert(document.querySelector('#gcsi-activity-message').textContent.includes('Checking 1 of 2'),'visible progress');
 setBusy(false);setMessage('Done','ok');
 assert(document.querySelector('#gcsi-activity-state').textContent==='Finished','completion feedback');
 assert(activityLog.children.length===2,'recent activity');
 setMessage('Could not connect','bad');
 assert(activity.classList.contains('gcsi-activity-error'),'error feedback');
 const assignmentTable=document.createElement('div');
 assignmentTable.setAttribute('data-react-class','AssignmentsTable');
 assignmentTable.setAttribute('data-react-props',JSON.stringify({table_data:[
   {type:'assignment',url:'/courses/10/assignments/1',title:'Homework 1'},
   {type:'assignment',url:'/courses/10/assignments/2',title:'Homework 2'},
   {type:'assignment_container',id:3,url:'/courses/10/assignment_containers/3',title:'Exam'},
   {is_versioned_assignment:true,container_id:3,url:'/courses/10/assignments/4',title:'Exam A'}
 ]}));
 let requested='';
 window.fetch=async url=>{requested=url;return {ok:true,text:async()=>assignmentTable.outerHTML}};
 const all=await courseAssignmentList();
 assert(requested==='/courses/10/assignments','dashboard fetches full assignment page');
 assert(all.length===3,'full authoritative list includes exam container');
 assert(all.find(a=>a.id==='container_3').versions.length===1,'exam versions retained');
 mockLocation.pathname='/courses/10/assignments/99';
 assert((await courseAssignmentList()).length===3,'assignment page uses full list without synthetic entry');
 window.fetch=async()=>({ok:false,status:403});
 let failed=false;try{await courseAssignmentList()}catch(e){failed=e.message.includes('full assignment list')}
 assert(failed,'failed full-list fetch cannot silently use subset');
 window.fetch=async()=>({ok:true,text:async()=>'<h1>Sign in</h1>'});
 failed=false;try{await courseAssignmentList()}catch(e){failed=e.message.includes('assignment table')}
 assert(failed,'login page cannot silently become empty list');
 mockLocation.pathname='/courses/10/assignments/';document.body.append(assignmentTable);
 window.fetch=async()=>{throw Error('Assignments page should use its own table')};
 assert((await courseAssignmentList()).length===3,'assignments page uses full native table');
 toolbar.remove();placeLauncher();
 assert(launcherRow.parentElement===sidebar,'same sidebar position without native footer');
 assert(!document.querySelector('#gcsi-dashboard-toolbar'),'no extra bottom toolbar');
 placeLauncher();assert(document.querySelectorAll('#gcsi-launcher-row').length===1,'one tools group');
 const result=document.createElement('pre');result.id='test-result';result.textContent='PASS';document.body.append(result);
} catch(e){document.body.insertAdjacentHTML('beforeend','<pre id="test-result">FAIL '+e.message+'</pre>')}
});`);
const html=`<html><head><style>#toolbar{position:absolute;bottom:0;left:0;right:0;height:54px;display:flex;align-items:center;justify-content:flex-end;padding:8px;box-sizing:border-box}#download{height:36px}.actionBar--actionList{position:absolute;bottom:0;right:0;display:flex;list-style:none;margin:0;height:54px}.actionBar--actionList li{display:flex;align-items:center}</style></head><body><nav class="l-sidebar" style="width:230px"><div class="sidebar--content" style="width:230px"><h2>Instructors</h2><ul class="js-sidebarRoster"><li>Instructor</li></ul></div></nav><button id="gs-rubric-json-import" style="position:fixed;left:-100px">Import rubric JSON</button><button id="rubric-delete" style="position:fixed;left:-100px">Bulk delete rubric items</button><section id="toolbar" class="l-actionBar" role="toolbar"><ul class="actionBar--actionList"><li><button id="download">Download Grades</button></li><li><button id="organize">Organize Exam Versions</button></li><li><button>Create Assignment</button></li></ul></section><script>const mockLocation=new URL('https://www.gradescope.com/courses/10');const GM_getValue=(k,d)=>d;const GM_setValue=()=>{};window.fetch=()=>Promise.reject(Error('Offline fixture'));${src}</script></body></html>`;
fs.writeFileSync(fixture,html);
const r=spawnSync('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',['--headless','--no-sandbox','--disable-gpu','--user-data-dir='+path.join(folder,'chrome'),'--window-size=1440,1000','--dump-dom','--timeout=5000','file://'+fixture],{encoding:'utf8',timeout:20000});
const result=[...r.stdout.matchAll(/<pre id="test-result">(.*?)<\/pre>/g)].at(-1)?.[1];
fs.rmSync(folder,{recursive:true,force:true});
if(result!=='PASS')throw Error(result||r.stderr?.slice(-1500)||'No browser result');
console.log('Grade sync workspace browser checks passed.');
