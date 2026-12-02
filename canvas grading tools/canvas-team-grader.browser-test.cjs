// Optional browser integration test. Uses fake Canvas data; never connects to Canvas.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const chrome = process.env.CHROME_BIN || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
if (!fs.existsSync(chrome)) throw new Error('Set CHROME_BIN to a Chrome/Chromium executable.');
const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'canvas-team-grader-'));
const source = fs.readFileSync(path.join(__dirname, 'canvas-team-grader.user.js'), 'utf8')
  .replace(/\blocation\b/g, '__canvasLocation')
  .replace(/^      const cookie = .*;$/m, "const cookie = '_csrf_token=mock';");
const setup = `
const __canvasLocation = new URL('https://gatech.instructure.com/courses/10/assignments/20');
const assignment = {id:20, name:'Capstone review', points_possible:100, group_category_id:7, grade_group_students_individually:true, grading_type:'points'};
const people = [{id:1,display_name:'Alice'}, {id:2,display_name:'Bob'}, {id:3,display_name:'Carol (excused)'}];
const dave={id:4,display_name:'Dave'};
const subs = Object.fromEntries([...people,dave].map(u => [u.id,{user_id:u.id, score:60, grade:'60', excused:u.id===3, assignment_visible:true, attempt:1, workflow_state:'graded', submission_comments:[]}]));
subs[1].body='<p>Submitted project proposal</p>';subs[1].attachments=[{id:123,display_name:'Proposal.pdf',url:'https://gatech.instructure.com/files/123/download','content-type':'application/pdf'}];subs[1].url='https://example.com/proposal';
subs[1].submission_comments=[{id:100,author_id:1,author_name:'Alice',comment:'Student question'},{id:101,author_id:42,author_name:'Instructor',comment:'Earlier instructor feedback'}];
// Intercept iframe navigation so previews never contact a real Canvas or external site.
const realFrameSrc=Object.getOwnPropertyDescriptor(HTMLIFrameElement.prototype,'src');
Object.defineProperty(HTMLIFrameElement.prototype,'src',{...realFrameSrc,set(value){this.setAttribute('data-preview-request',value);realFrameSrc.set.call(this,'about:blank');}});
const writes = [], commentEdits=[]; let failUser = null, commentId=1, failCommentEdit=false;
const backgroundKeys=[];
for(const type of ['keydown','keypress','keyup']) {
 document.addEventListener(type,event=>{backgroundKeys.push('document:'+event.type+':'+event.key);if(event.key==='r')event.preventDefault();});
 window.addEventListener(type,event=>backgroundKeys.push('window:'+event.type+':'+event.key));
}
window.fetch = async (input, options={}) => {
 const url = new URL(input), p=url.pathname; let data;
 if(options.method==='PUT'&&p.includes('/comments/')) {
   const parts=p.split('/'), id=parts.at(-1), userId=parts.at(-3), body=options.body;
   commentEdits.push({id,userId,values:Object.fromEntries(body)});
   if(failCommentEdit) throw new Error('Simulated comment edit disconnect');
   const comment=subs[userId].submission_comments.find(c=>String(c.id)===id);
   if(!comment||comment.author_id!==42) return new Response('{}',{status:403,headers:{'Content-Type':'application/json'}});
   comment.comment=body.get('comment');comment.edited_at=new Date().toISOString();data=comment;
 } else if(options.method==='PUT') {
   const id=p.split('/').pop(), body=options.body;
   writes.push({id, values:Object.fromEntries(body)});
   if(id===failUser) throw new Error('Simulated disconnected save');
   if(body.has('submission[posted_grade]')) { subs[id].score=Number(body.get('submission[posted_grade]')); subs[id].grade=String(subs[id].score); }
   if(body.has('comment[text_comment]')) subs[id].submission_comments.push({id:commentId++,comment:body.get('comment[text_comment]'),author_name:'Instructor',author_id:42});
   data=subs[id];
 } else if(p.endsWith('/users/self/profile')) data={id:42,name:'Instructor'};
 else if(p.endsWith('/assignments/20')) data=assignment;
 else if(p.endsWith('/group_categories/7/groups')) data=[{id:8,name:'Team 1'},{id:9,name:'Team 2'}];
 else if(p.endsWith('/gradeable_students')) data=[...people,dave];
 else if(p.endsWith('/groups/8/users')) data=people;
 else if(p.endsWith('/groups/9/users')) data=[dave];
 else if(/\\/submissions\\/\\d+$/.test(p)) data=subs[p.split('/').pop()];
 else throw new Error('Unexpected API: '+input);
 return new Response(JSON.stringify(data),{status:200,headers:{'Content-Type':'application/json'}});
};
`;
const exercise = `
const check = (condition, message) => { if(!condition) throw new Error(message); };
const until = async fn => { for(let i=0;i<100;i++){if(fn())return;await new Promise(r=>setTimeout(r,10));}throw new Error('Timed out'); };
(async()=>{
 document.querySelector('#ctig-launch').click();
 let root = [...document.body.children].find(el=>el.shadowRoot).shadowRoot;
 const q = s=>root.querySelector(s);
 await until(()=>q('#groups')&&!q('#groups').disabled);
 q('#groups').value='8';q('#groups').dispatchEvent(new Event('change',{bubbles:true}));
 await until(()=>q('#team')&&!q('#team').disabled);
 const type=(s,value)=>{q(s).value=value;q(s).dispatchEvent(new Event('input',{bubbles:true}));};
 const prepare=()=>{type('#teamMax','80');type('#team','70');type('#shared','Shared assessment');type('[data-user="1"] [data-field="points"]','20');type('[data-user="1"] [data-field="comment"]','Alice only');type('[data-user="2"] [data-field="points"]','15');type('[data-user="2"] [data-field="comment"]','Bob only');q('#review').click();};
 const checkKeyboardIsolation=element=>{
   let received=0;const observe=()=>received++;element.addEventListener('keydown',observe);
   for(const eventType of ['keydown','keypress','keyup']) for(const properties of [{key:'r',code:'KeyR'},{key:'R',shiftKey:true},{key:'Enter'},{key:'Backspace'},{key:'ArrowLeft'},{key:'a',ctrlKey:true},{key:'c',metaKey:true},{key:'v',ctrlKey:true},{key:'z',metaKey:true},{key:'r',isComposing:true}]) {
     const event=new KeyboardEvent(eventType,{...properties,bubbles:true,composed:true,cancelable:true});
     element.dispatchEvent(event);check(!event.defaultPrevented,'Overlay cancelled native editing: '+properties.key);
   }
   element.removeEventListener('keydown',observe);
   check(received===10,'Key events did not reach the input');check(backgroundKeys.length===0,'Canvas received overlay keyboard shortcuts');
 };
 checkKeyboardIsolation(q('#shared'));checkKeyboardIsolation(q('[data-user="1"] [data-field="comment"]'));checkKeyboardIsolation(q('#team'));checkKeyboardIsolation(q('#snippet-text'));
 // Tab stays inside the dialog; Escape closes it without triggering background shortcuts.
 q('#review').focus();const tab=new KeyboardEvent('keydown',{key:'Tab',bubbles:true,composed:true,cancelable:true});q('#review').dispatchEvent(tab);
 check(tab.defaultPrevented&&root.activeElement===q('header'),'Dialog tab loop failed');
 q('#shared').dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true,composed:true,cancelable:true}));
 check(root.host.style.display==='none'&&backgroundKeys.length===0,'Escape leaked to Canvas');
 // Once the modal is closed, the page's own shortcuts still work.
 const pageKey=new KeyboardEvent('keydown',{key:'r',bubbles:true,cancelable:true});document.body.dispatchEvent(pageKey);
 check(backgroundKeys.length===2&&pageKey.defaultPrevented,'Background shortcuts were disabled outside overlay');backgroundKeys.length=0;
 document.querySelector('#ctig-launch').click();
 // Edit existing instructor comments in place; keep student comments and new drafts intact.
 check(!q('[data-edit-comment="100"]'),'Student comment was editable');
 check(!!q('[data-edit-comment="101"]'),'Instructor comment had no edit action');
 type('#shared','Unsent team feedback');q('[data-edit-comment="101"]').click();
 checkKeyboardIsolation(q('#comment-edit-text'));
 type('#comment-edit-text','Revised instructor feedback');q('#comment-cancel').click();
 q('[data-edit-comment="101"]').click();
 check(q('#comment-edit-text').value==='Revised instructor feedback','Comment edit draft was lost');
 const countBefore=subs[1].submission_comments.length;q('#comment-update').click();
 await until(()=>q('#status').textContent.includes('Existing comment updated'));
 check(subs[1].submission_comments.length===countBefore,'Editing appended a duplicate comment');
 check(subs[1].submission_comments.find(c=>c.id===101).comment==='Revised instructor feedback','Existing comment not updated');
 check(subs[1].submission_comments.find(c=>c.id===100).comment==='Student question','Student comment changed');
 check(writes.length===0&&subs[1].score===60,'Comment edit wrote a grade');
 check(Object.keys(commentEdits[0].values).join(',')==='comment','Wrong comment update payload');
 check(q('#shared').value==='Unsent team feedback','New feedback draft was overwritten');
 // Concurrent changes require a reload and preserve the proposed revision.
 q('[data-edit-comment="101"]').click();type('#comment-edit-text','Revision after conflict');
 subs[1].submission_comments.find(c=>c.id===101).comment='Changed elsewhere';
 q('#comment-update').click();await until(()=>q('#comment-edit-status').textContent.includes('changed in Canvas'));
 check(commentEdits.length===1&&q('#comment-update').disabled,'Overwrote a concurrent comment change');
 q('#comment-reload').click();await until(()=>q('#comment-edit-status').textContent.includes('Latest Canvas comment loaded'));
 check(q('#comment-edit-text').value==='Revision after conflict','Reload discarded proposed revision');
 q('#comment-update').click();await until(()=>q('#comment-editor').hidden);
 // A disconnected update is never automatically retried.
 q('[data-edit-comment="101"]').click();type('#comment-edit-text','Draft after disconnect');failCommentEdit=true;
 q('#comment-update').click();await until(()=>q('#comment-edit-status').textContent.includes('request may have saved'));
 check(commentEdits.length===3&&q('#comment-update').disabled,'Uncertain edit was retried');
 failCommentEdit=false;q('#comment-reload').click();await until(()=>!q('#comment-update').disabled);q('#comment-cancel').click();
 // Bulk points preserve deselected and protected students, with editable exceptions.
 prepare();
 check(q('#groups').options[1].textContent.includes('Ready'),'Reviewed team not marked ready');
 const bob=q('[data-user="2"] [data-field="selected"]');bob.checked=false;bob.dispatchEvent(new Event('input',{bubbles:true}));
 type('#default-points','18');q('#apply-points').click();
 check(q('[data-user="1"] [data-field="points"]').value==='18','Starting points not applied');
 check(q('[data-user="2"] [data-field="points"]').value==='15','Deselected student changed');
 check(q('[data-user="3"] [data-field="points"]').value==='','Excused student changed');
 bob.checked=true;bob.dispatchEvent(new Event('input',{bubbles:true}));
 type('#default-points','21');q('#apply-points').click();
 check(q('[data-user="1"] [data-field="points"]').value==='18','Out-of-range bulk score applied');
 // Snippets can be created, updated, and inserted in either scope.
 type('#snippet-title','Presentation');type('#snippet-text','Explain your design decisions.');q('#snippet-save').click();
 const libraryKey='ctig:snippets:v1:gatech.instructure.com';
 check(JSON.parse(localStorage.getItem(libraryKey)).length===1,'Snippet not saved');
 type('#snippet-text','Clear design explanation.');q('#snippet-save').click();
 check(JSON.parse(localStorage.getItem(libraryKey)).length===1,'Updating snippet created a duplicate');
 q('#snippet-insert').click();check(q('#shared').value.includes('Clear design explanation.'),'Shared snippet missing');
 q('#snippet-target').value='1';q('#snippet-insert').click();
 check(q('[data-user="1"] [data-field="comment"]').value.includes('Clear design explanation.'),'Individual snippet missing');
 check(!q('[data-user="2"] [data-field="comment"]').value.includes('Clear design explanation.'),'Snippet leaked to another student');
 // Preview text, files, and external links inside the overlay.
 check(q('#submission-text iframe').getAttribute('sandbox')==='','Submitted text is not sandboxed');
 check(q('#submission-text iframe').srcdoc.includes('Submitted project proposal'),'Submitted text missing');
 q('[data-preview-kind="file"]').click();
 check(q('#file-preview iframe').dataset.previewRequest.endsWith('/courses/10/files/123/preview'),'Wrong file preview');
 q('[data-preview-kind="website"]').click();
 check(q('#file-preview iframe').getAttribute('sandbox')==='allow-scripts','External website got same-origin access');
 // Recover overwritten feedback and scores through a history snapshot.
 prepare();q('#save-draft').click();
 const historyKey='ctig:v2:gatech.instructure.com:10:20:history';
 type('#shared','Recover this unsaved edit');
 q('#shared').setSelectionRange(0,q('#shared').value.length);
 q('#shared').dispatchEvent(new InputEvent('beforeinput',{inputType:'deleteContentBackward',bubbles:true}));
 type('#shared','');
 check(JSON.parse(localStorage.getItem(historyKey))['8'].some(e=>e.draft.shared==='Recover this unsaved edit'),'Selected-text deletion lost unsaved feedback history');
 type('#shared','Shared assessment');
 const earlier=JSON.parse(localStorage.getItem(historyKey))['8'].findLast(e=>e.draft.shared==='Shared assessment'&&e.draft.rows['1'].comment==='Alice only');
 check(!!earlier,'No recoverable history snapshot');
 type('#shared','Accidentally overwritten');type('[data-user="1"] [data-field="comment"]','Lost comment');q('#save-draft').click();
 q('#history-select').value=earlier.id;q('#history-select').dispatchEvent(new Event('change',{bubbles:true}));
 check(q('#history-preview').textContent.includes('Alice only'),'History preview missing student feedback');
 q('#history-restore').click();
 check(q('#shared').value==='Shared assessment'&&q('[data-user="1"] [data-field="comment"]').value==='Alice only','History did not restore feedback');
 check(writes.length===0,'Draft tools wrote to Canvas');
 // Draft saving is local and does not post grades or comments.
 prepare();q('#save-draft').click();
 const draftKey='ctig:v2:gatech.instructure.com:10:20';
 check(writes.length===0,'Saving a draft posted to Canvas');
 check(JSON.parse(localStorage.getItem(draftKey))['8'].shared==='Shared assessment','Shared draft missing');
 check(JSON.parse(localStorage.getItem(draftKey))['8'].rows['1'].comment==='Alice only','Individual draft missing');
 // Simulate a fresh page script, with session storage empty, to prove persistent restoration.
 q('#close').click();document.querySelector('#ctig-launch').remove();root.host.remove();sessionStorage.clear();
 window.installOverlay();document.querySelector('#ctig-launch').click();
 root=[...document.body.children].find(el=>el.shadowRoot).shadowRoot;
 await until(()=>q('#groups')&&!q('#groups').disabled);
 q('#groups').value='8';q('#groups').dispatchEvent(new Event('change',{bubbles:true}));
 await until(()=>q('#team')&&!q('#team').disabled);
 check(q('#shared').value==='Shared assessment','Shared draft not restored');
 check(q('[data-user="1"] [data-field="comment"]').value==='Alice only','Individual draft not restored');
 check(q('#teamMax').value==='80'&&q('#team').value==='70','Score draft not restored');
 // Header supports pointer movement and keyboard movement, bounded by the viewport.
 const panel=q('.panel'), header=q('header');
 const initial=panel.getBoundingClientRect();
 header.dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowRight',bubbles:true}));
 const shifted=panel.getBoundingClientRect();
 check(shifted.left>initial.left,'Keyboard did not move modal');
 let captured=false;header.setPointerCapture=()=>{captured=true;};
 header.dispatchEvent(new PointerEvent('pointerdown',{pointerId:42,button:0,clientX:300,clientY:100,bubbles:true}));
 header.dispatchEvent(new PointerEvent('pointermove',{pointerId:42,clientX:340,clientY:120,bubbles:true}));
 check(captured&&panel.getBoundingClientRect().left>shifted.left,'Pointer did not move modal');
 header.dispatchEvent(new PointerEvent('pointermove',{pointerId:42,clientX:99999,clientY:99999,bubbles:true}));
 const bounded=panel.getBoundingClientRect();
 check(bounded.left>=0&&bounded.top>=0&&bounded.right<=innerWidth+1&&bounded.bottom<=innerHeight+1,'Modal moved offscreen');
 header.dispatchEvent(new PointerEvent('pointerup',{pointerId:42,bubbles:true}));
 q('#review').click();check(!!q('#save'),'Missing save preview');q('#save').click();
 await until(()=>q('#status').textContent.startsWith('Saved 2'));
 check(writes.length===2,'Must skip excused student');
 check(subs[1].score===90&&subs[2].score===85,'Wrong final scores');
 check(!!q('[data-edit-comment="1"]')&&!q('[data-edit-comment="1"]').disabled,'Newly saved feedback cannot be edited');
 check(writes[0].values['comment[text_comment]'].includes('Team: 70/80 · Individual: 20/20 · Total: 90/100'),'Score breakdown not sent');
 check(q('#groups').options[1].textContent.includes('Saved to Canvas'),'Save progress not recorded');
 check(writes[0].values['comment[group_comment]']==='false','Wrong comment scope');
 check(!writes[0].values['comment[text_comment]'].includes('Bob only'),'Individual feedback leaked');
 check(!writes[1].values['comment[text_comment]'].includes('Alice only'),'Individual feedback leaked');
 check(!q('#save')||q('#save').disabled,'Duplicate save enabled');
 // A new draft must not reuse shared feedback from a completed save.
 q('#next-unfinished').click();await until(()=>q('[data-user="4"]')&&!q('#team').disabled);
 check(q('#groups').value==='9','Next unfinished did not skip saved team');
 q('[data-group-id="8"]').click();await until(()=>q('[data-user="1"]')&&!q('#team').disabled);
 check(q('#snippet-select').options.length===2,'Snippet library not retained across teams');
 q('#snippet-select').selectedIndex=1;q('#snippet-select').dispatchEvent(new Event('change',{bubbles:true}));q('#snippet-delete').click();
 check(JSON.parse(localStorage.getItem(libraryKey)).length===0,'Snippet not deleted');
 await until(()=>q('#team')&&!q('#team').disabled);
 check(q('#shared').value==='','Sent shared feedback was restored');
 // Concurrent edits prevent all writes.
 prepare();subs[1].score=91;const before=writes.length;q('#save').click();
 await until(()=>q('#status').textContent.includes('changed. Select'));
 check(writes.length===before,'Wrote after concurrent grade change');
 // Reload through the team picker, then fail the second write.
 q('#groups').dispatchEvent(new Event('change',{bubbles:true}));
 await until(()=>q('#team')&&!q('#team').disabled);prepare();failUser='2';q('#save').click();
 await until(()=>q('#status').textContent.includes('1 students confirmed saved'));
 check(q('#review').disabled&&q('#save').disabled,'Uncertain save can be retried');
 check(q('#groups').options[1].textContent.includes('Needs review'),'Failed save was not marked for review');
 check(writes.length===4,'Unexpected write retry');
 check(!localStorage.getItem('ctig:v2:gatech.instructure.com:10:20').includes('Alice only'),'Uncertain draft retained for replay');
 q('#groups').dispatchEvent(new Event('change',{bubbles:true}));
 await until(()=>q('#team')&&!q('#team').disabled);
 check(!q('[data-edit-comment="101"]').disabled,'Comment editing stayed blocked after reloading failed team');
 document.body.setAttribute('data-test-result','PASS: isolated overlay typing/shortcuts, native editing preserved, Tab/Escape, background shortcuts restored, in-place comment edits, author restrictions, comment edit drafts/conflicts/disconnects, progress/next unfinished, score breakdowns, snippets, bulk scores, submission previews, history restore, persistent drafts, pointer/keyboard dragging, viewport bounds, excused skip, private comments, concurrent edits, partial failure, no retries');
})().catch(error=>document.body.setAttribute('data-test-result','FAIL: '+error.stack));
`;
try {
  fs.writeFileSync(path.join(folder, 'fixture.html'), `<!doctype html><html><head><title>Mock Canvas grading test</title></head><body><script>${setup}</script><script>window.installOverlay=()=>{${source}};window.installOverlay();</script><script>${exercise}</script></body></html>`);
  const args = ['--headless', '--window-size=1440,1100', '--disable-gpu', '--no-first-run', '--no-default-browser-check', `--user-data-dir=${path.join(folder, 'profile')}`, '--virtual-time-budget=15000', '--dump-dom', `file://${path.join(folder, 'fixture.html')}`];
  if (process.env.CANVAS_TEST_SCREENSHOT) args.unshift(`--screenshot=${process.env.CANVAS_TEST_SCREENSHOT}`, '--window-size=1440,1100');
  const result = spawnSync(chrome, args, { encoding: 'utf8', timeout: 30000, maxBuffer: 5e6 });
  const report = result.stdout?.match(/data-test-result="([^"]+)"/)?.[1];
  if (!report?.startsWith('PASS:')) throw new Error(report || result.error?.message || result.stderr?.slice(-1500) || 'No browser test report');
  console.log(report);
} finally { fs.rmSync(folder, { recursive:true, force:true }); }
