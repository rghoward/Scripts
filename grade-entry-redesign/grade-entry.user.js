// ==UserScript==
// @name         Georgia Tech — Better Faculty Grade Entry
// @namespace    local.grade-entry
// @version      1.9.0
// @description  Current-term course dashboard, search, and prominent grading status filters.
// @match        https://*.gatech.edu/FacultySelfService/*
// @homepageURL  https://github.com/rghoward/Scripts/tree/main/grade-entry-redesign
// @downloadURL  https://raw.githubusercontent.com/rghoward/Scripts/main/grade-entry-redesign/grade-entry.user.js
// @updateURL    https://raw.githubusercontent.com/rghoward/Scripts/main/grade-entry-redesign/grade-entry.user.js
// @run-at       document-idle
// @grant        none
// ==/UserScript==

(() => {
  'use strict';
  const selector = 'xe-data-table[table-id="finalCourseDetailGrid"],xe-data-table[table-id="midtermCourseDetailGrid"]';
  const normalize = s => String(s || '').replace(/\s+/g, ' ').trim();
  // Georgia Tech's term codes visible in Banner use the starting month.
  function currentTerm(date = new Date()) {
    const month = date.getMonth() + 1;
    return `${date.getFullYear()}${month >= 8 ? '08' : month >= 5 ? '05' : '02'}`;
  }
  const termName = code => ({'02':'Spring','05':'Summer','08':'Fall'}[code.slice(4)] || code.slice(4)) + ' ' + code.slice(0,4);
  const style = document.createElement('style');
  style.textContent = `
    .ge-dashboard {font:15px/1.5 system-ui,-apple-system,sans-serif;color:#172c3b;background:#f7f9fc;border:1px solid #d9e1e9;border-radius:16px;padding:24px;margin:12px 0 20px;box-shadow:0 4px 18px #10293b0a}
    .ge-dashboard * {box-sizing:border-box}
    .ge-topline {display:flex;align-items:center;justify-content:space-between;gap:16px;flex-wrap:wrap}
    .ge-dashboard h2 {font:700 26px/1.2 system-ui;margin:0 0 6px;color:#142f43}
    .ge-dashboard p {margin:0;color:#506578}
    .ge-controls {display:flex;gap:16px;flex-wrap:wrap;margin:22px 0 16px}
    .ge-controls label {display:flex;flex-direction:column;gap:6px;font-weight:650;flex:1;min-width:180px}
    .ge-controls label:first-child {flex:2;min-width:240px}
    .ge-dashboard input,.ge-dashboard select {width:100%;height:44px;border:1px solid #aabac8;background:white;border-radius:8px;padding:8px 12px;color:#142f43;font:400 15px system-ui}
    .ge-dashboard button {font:600 14px system-ui;cursor:pointer;background:white;color:#173f59;border:1px solid #aabac8;border-radius:8px;padding:10px 14px}
    .ge-dashboard :is(button,input,select):focus-visible {outline:3px solid #2676c3;outline-offset:3px}
    .ge-chips {display:flex;gap:8px;flex-wrap:wrap;margin-bottom:14px}
    .ge-chips button[aria-pressed=true] {background:#173f59;border-color:#173f59;color:white}
    .ge-dashboard .ge-summary {font-weight:650;color:#173f59}
    .ge-dashboard .ge-warning {color:#82510a;margin-top:8px}
    .ge-hidden {display:none!important}
    .ge-grid .table-head {display:none!important}
    .ge-grid td[data-name=gradedStatus] > * {display:inline-block!important;border-radius:7px;padding:7px 10px;font-weight:750}
    .ge-grid td[data-name=gradedStatus][data-ge-status="not started"] > * {background:#fff0d6!important;color:#7a4400!important;border-left:4px solid #d98b00}
    .ge-grid td[data-name=gradedStatus][data-ge-status="in progress"] > * {background:#e7f0ff!important;color:#174e91!important}
    .ge-grid td[data-name=gradedStatus][data-ge-status="completed"] > * {background:#e0f3e9!important;color:#18613b!important}
    .ge-grid table td {padding-top:14px!important;padding-bottom:14px!important}
    .ge-grid table tr:hover td {background-color:#f1f6fb}
    .ge-grid .table-main {overflow:auto!important}
    .ge-enhanced.component-top {height:auto!important;min-height:380px}
    @media(max-width:650px){.ge-dashboard{padding:16px}.ge-controls{gap:10px}}
  `;
  document.head.append(style);
  function cardFieldText(row,key){
    const cell=row.querySelector(`[data-name="${key}"]`);
    if(!cell)return '';
    const copy=cell.cloneNode(true);copy.querySelectorAll('[data-ge-ui]').forEach(el=>el.remove());
    return normalize(copy.textContent);
  }
  const courseKeyboardRows=new WeakSet();
  function decorateCards(grid,kind,enabled=true){
    grid.classList.toggle('ge-card-grid',enabled);
    grid.classList.toggle('ge-student-cards',kind==='students'&&enabled);
    grid.classList.toggle('ge-course-cards',kind==='courses'&&enabled);
    if(!enabled){if(kind==='courses')grid.querySelectorAll('tbody tr').forEach(row=>{row.removeAttribute('role');row.removeAttribute('tabindex');row.removeAttribute('aria-label');});return;}
    const labels=new Map([...grid.querySelectorAll('thead th')].map(th=>[th.dataset.col||th.getAttribute('xe-field'),normalize(th.querySelector('.title')?.textContent||th.textContent).replace(/Sortable$/,'').trim()]));
    grid.querySelectorAll('tbody tr').forEach(row=>{
      [...row.children].filter(cell=>cell.matches('td[data-name]')).forEach(cell=>{
        const key=cell.dataset.name;
        const fallback={personFullName:'Student',bannerId:'Student ID',grade:'Final grade',gradeMidTerm:'Midterm grade',rolled:'Rolled',lastAttendance:'Last attendance',gradedStatus:'Grading status',rolledStatus:'Rolled',subject:'Subject',courseDisplayValue:'Course',sequenceNumber:'Section',courseTitle:'Course title',term:'Term',courseReferenceNumber:'CRN'};
        cell.dataset.geLabel=labels.get(key)||normalize(cell.dataset.title).replace(/\s*:\s*$/,'')||fallback[key]||key;
        // Banner renders rolled status as an icon with an accessible label.
        const icon=cell.querySelector('[aria-label]');
        cell.dataset.geEmptyValue=!normalize(cell.textContent)&&!cell.querySelector('input,select')?(icon?.getAttribute('aria-label')||'—'):'';
      });
      if(kind==='courses'){
        row.querySelectorAll('.ge-open-course').forEach(button=>button.remove());
        row.tabIndex=0;row.setAttribute('role','button');
        row.setAttribute('aria-label',`Grade ${cardFieldText(row,'courseTitle')}, CRN ${cardFieldText(row,'courseReferenceNumber')}`);
        if(!courseKeyboardRows.has(row)){
          courseKeyboardRows.add(row);
          row.addEventListener('keydown',event=>{
            if(!grid.classList.contains('ge-course-cards')||event.target!==row)return;
            event.stopImmediatePropagation();
            if(event.key==='Enter'||event.key===' '){event.preventDefault();row.click();}
          },true);
        }
      }
    });
  }

  const states = new WeakMap();
  function mount(grid) {
    const panel = document.createElement('section');
    panel.className = 'ge-dashboard';
    panel.setAttribute('aria-label', 'Course finder');
    panel.innerHTML = `<div class="ge-topline"><div><h2>Your grading workspace</h2><p>Find your course. See what needs attention.</p></div><button type="button" data-action="original">Use original view</button></div>
      <div class="ge-controls"><label>Search courses<input type="search" placeholder="Course, title, section, or CRN…"></label><label>Term<select aria-label="Term"></select></label></div>
      <div class="ge-chips" role="group" aria-label="Grading status"><button type="button" data-status="all" aria-pressed="true">All statuses</button><button type="button" data-status="not started" aria-pressed="false">Not started</button><button type="button" data-status="in progress" aria-pressed="false">In progress</button><button type="button" data-status="completed" aria-pressed="false">Completed</button></div>
      <p class="ge-summary" role="status" aria-live="polite"></p><p class="ge-warning"></p><p class="ge-empty ge-hidden">No matches. Try another term, clear your search, or choose All statuses.</p>`;
    grid.before(panel);
    const state = {panel, term:currentTerm(), status:'all', query:'', original:false, pageAttempted:false};
    states.set(grid,state);
    panel.querySelector('input').addEventListener('input', e => {state.query=e.target.value; refresh(grid,state);});
    panel.querySelector('select').addEventListener('change', e => {state.term=e.target.value;refresh(grid,state);});
    panel.querySelectorAll('[data-status]').forEach(b => b.addEventListener('click', () => {state.status=b.dataset.status;refresh(grid,state);}));
    panel.querySelector('[data-action=original]').addEventListener('click', e => {
      state.original=!state.original;
      e.target.textContent=state.original?'Use redesigned view':'Use original view';
      panel.querySelectorAll('.ge-controls,.ge-chips,.ge-summary,.ge-warning,.ge-empty').forEach(el => el.hidden=state.original);
      refresh(grid,state);
    });
    return state;
  }
  function refresh(grid,state) {
    const {panel} = state;
    setupWorkflow(grid);
    decorateCards(grid,'courses',!state.original);
    grid.classList.toggle('ge-grid',!state.original);
    grid.closest('.component-top')?.classList.toggle('ge-enhanced',!state.original);
    // Use Banner's own page-size control; no private APIs or grade data are changed.
    const perPage=grid.querySelector('select[ng-model="offset"]');
    if (!state.original && perPage && !perPage.disabled && !state.pageAttempted) {
      state.pageAttempted=true;
      const options=[...perPage.options].filter(o=>Number(o.textContent)>0).sort((a,b)=>Number(b.textContent)-Number(a.textContent));
      if(options[0] && perPage.value!==options[0].value) {
        perPage.value=options[0].value;
        perPage.dispatchEvent(new Event('change',{bubbles:true}));
      }
    }
    const rows=[...grid.querySelectorAll('tbody tr')].filter(r=>r.querySelector('td[data-name="term"]'));
    const cell=(row,key)=>normalize(row.querySelector(`td[data-name="${key}"]`)?.textContent);
    const terms=new Map([[currentTerm(),termName(currentTerm())]]);
    const data=rows.map(row=>{
      const text=cell(row,'term'), code=text.match(/\b\d{6}\b/)?.[0] || text;
      if(code) terms.set(code,text.replace(/^\d{6}\s*-?\s*/, '') || code);
      return {row,code,status:cell(row,'gradedStatus').toLowerCase(),text:normalize(row.textContent).toLowerCase()};
    });
    // Keep a manual choice available even while Banner refreshes the page.
    if(state.term!=='all'&&!terms.has(state.term)) terms.set(state.term,termName(state.term));
    const select=panel.querySelector('select');
    const signature=JSON.stringify([...terms].sort().reverse());
    if(select.dataset.terms!==signature) {
      select.replaceChildren(new Option('All terms','all'),...[...terms].sort().reverse().map(([code,name])=>new Option(`${name} · ${code}${code===currentTerm()?' (current)':''}`,code)));
      select.dataset.terms=signature;
    }
    select.value=state.term;
    const termRows=data.filter(d=>state.term==='all'||d.code===state.term);
    panel.querySelectorAll('[data-status]').forEach(b=>{
      const status=b.dataset.status, count=termRows.filter(d=>status==='all'||d.status===status).length;
      const label={'all':'All statuses','not started':'Not started','in progress':'In progress','completed':'Completed'}[status];
      b.textContent=`${label} (${count})`;
      b.setAttribute('aria-pressed',String(state.status===status));
    });
    const words=state.query.toLowerCase().trim().split(/\s+/).filter(Boolean);
    let shown=0;
    for(const d of data) {
      const match=(state.term==='all'||d.code===state.term)&&(state.status==='all'||d.status===state.status)&&words.every(w=>d.text.includes(w));
      d.row.classList.toggle('ge-hidden',!state.original&&!match);
      d.row.querySelector('[data-name="gradedStatus"]').dataset.geStatus=d.status;
      if(match) shown++;
    }
    const totalText=grid.querySelector('.results-container')?.textContent || '';
    const total=Number(totalText.match(/[\d,]+/)?.[0]?.replaceAll(',','')) || rows.length;
    panel.querySelector('.ge-summary').textContent=`${shown} matching course${shown===1?'':'s'} · ${state.term==='all'?'All terms':terms.get(state.term)} · Select a course below to enter grades.`;
    panel.querySelector('.ge-warning').textContent=total>rows.length
      ? `Search and counts cover ${rows.length} loaded courses of ${total}. Use Banner’s page controls below to search other pages.`
      : 'Calendar default: Spring Jan–Apr · Summer May–Jul · Fall Aug–Dec. Change Term for another grading period.';
    panel.querySelector('.ge-empty').classList.toggle('ge-hidden',shown>0||state.original);
  }
  const rosterSelector='xe-data-table[table-id="finalGradeCourseRosterDetail"],xe-data-table[table-id="midtermGradeCourseRosterDetail"]';
  const rosterStates=new WeakMap();
  const workflows=new WeakMap();
  function setupWorkflow(courseGrid){
    const top=courseGrid.closest('.component-top');
    if(!top)return;
    const root=top.parentElement;
    let workflow=workflows.get(root);
    if(!workflow){
      const nav=document.createElement('nav');nav.className='ge-workflow-nav';nav.setAttribute('aria-label','Grading workflow');
      const prefix=`ge-${courseGrid.getAttribute('table-id')}`;
      nav.innerHTML=`<div role="tablist" aria-label="Grading workspace"><button type="button" role="tab" data-view="classes" id="${prefix}-classes-tab">1 · Classes</button><button type="button" role="tab" data-view="grader" id="${prefix}-grader-tab" disabled>2 · Grader</button></div><span class="ge-workflow-context"></span>`;
      const header=top.querySelector('.app-header');if(header)header.after(nav);else top.prepend(nav);
      workflow={root,top,nav,view:'classes',coursePane:courseGrid.closest('.component-content')||courseGrid,graderPane:null};
      root.classList.add('ge-workflow');workflows.set(root,workflow);
      nav.querySelectorAll('[data-view]').forEach(button=>{
        button.addEventListener('click',()=>setWorkflowView(workflow,button.dataset.view,true));
        button.addEventListener('keydown',event=>{
          if(!['ArrowLeft','ArrowRight','Home','End'].includes(event.key))return;
          event.preventDefault();
          const buttons=[...nav.querySelectorAll('[data-view]')].filter(b=>!b.disabled);
          const index=buttons.indexOf(button),next=event.key==='Home'?0:event.key==='End'?buttons.length-1:(index+(event.key==='ArrowLeft'?-1:1)+buttons.length)%buttons.length;
          buttons[next].click();buttons[next].focus();
        });
      });
    }
    root.style.setProperty('--ge-window-height',`${Math.max(380,window.innerHeight-Math.max(90,root.getBoundingClientRect().top)-76)}px`);
    const roster=root.querySelector(rosterSelector);
    workflow.graderPane=roster?.closest('.component-bottom')||null;
    workflow.nav.querySelector('[data-view="grader"]').disabled=!workflow.graderPane;
    if(!workflow.graderPane)workflow.view='classes';
    setWorkflowView(workflow,workflow.view);
  }
  function setWorkflowView(workflow,view,scroll=false){
    if(view==='grader'&&!workflow.graderPane)return;
    workflow.view=view;
    for(const name of ['classes','grader']){
      const pane=name==='classes'?workflow.coursePane:workflow.graderPane;
      const button=workflow.nav.querySelector(`[data-view="${name}"]`);
      button.setAttribute('aria-selected',String(name===view));button.tabIndex=name===view?0:-1;
      if(pane){
        pane.id=pane.id||`${button.id}-panel`;pane.setAttribute('role','tabpanel');pane.setAttribute('aria-labelledby',button.id);button.setAttribute('aria-controls',pane.id);
        pane.classList.add(name==='classes'?'ge-classes-pane':'ge-grader-pane');pane.classList.toggle('ge-workflow-hidden',name!==view);
      }
    }
    workflow.root.dataset.geView=view;
    if(scroll)workflow.nav.scrollIntoView({behavior:window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches?'auto':'smooth',block:'start'});
  }

  let pendingRoster=null;
  document.addEventListener('click',event=>{
    const row=event.target.closest?.('tr');
    if(!row?.closest(selector))return;
    const term=normalize(row.querySelector('[data-name="term"]')?.textContent).match(/\b\d{6}\b/)?.[0];
    const crn=normalize(row.querySelector('[data-name="courseReferenceNumber"]')?.textContent);
    if(term&&crn){pendingRoster=`${term}/${crn}`;schedule();}
  },true);
  function loadFullRoster(grid,state,total){
    const size=grid.querySelector('select[ng-model="offset"]');
    if(!size||size.disabled||!Number.isInteger(total)||total<1)return;
    const key=`${state.identity}/${total}`;
    if(state.loadKey===key)return;
    state.loadKey=key;
    const options=[...size.options].filter(o=>Number(o.textContent)>0);
    const scope=window.angular?.element(size).scope?.();
    if(scope&&typeof scope.offsetChanged==='function'&&typeof scope.$evalAsync==='function'){
      state.message=`Loading all ${total} students…`;
      scope.$evalAsync(()=>{
        // Invoke the same page-size handler as Banner's dropdown, using the class total.
        // Never fetch or save grades through a separate endpoint.
        if(!grid.isConnected||state.loadKey!==key)return;
        if(Array.isArray(scope.pageOffsets)&&!scope.pageOffsets.includes(total))scope.pageOffsets.push(total);
        scope.offset=total;
        scope.offsetChanged(true);
      });
    }else{
      const option=options.sort((a,b)=>Number(b.textContent)-Number(a.textContent))[0];
      if(option&&size.value!==option.value){size.value=option.value;size.dispatchEvent(new Event('change',{bubbles:true}));}
      state.message='Loading the largest available roster page. If Banner limits the response, full-class filling stays disabled.';
    }
    setTimeout(()=>{if(grid.isConnected&&state.loadKey===key){state.loadExpired=true;schedule();}},12000);
  }
  const rosterRows=grid=>[...grid.querySelectorAll('tbody tr')].filter(r=>r.querySelector('[data-name="bannerId"]'));
  const gradeControl=row=>row.querySelector('grade[gradetype="final"] select[ng-model="row.grade"],grade[gradetype="midterm"] select[ng-model="row.gradeMidTerm"],grade[gradetype="midterm"] select[ng-model="row.gradeMidterm"],grade[gradetype="midterm"] select[ng-model="row.grade"]');
  const studentKey=row=>normalize(row.querySelector('[data-name="bannerId"]')?.textContent);
  function studentName(row){
    const cell=row.querySelector('[data-name="personFullName"]');
    // Banner includes both a hidden name and a visible profile link in this cell.
    const name=cell?.querySelector('a.personNameLink')||cell?.querySelector('[ng-bind-html="row.personFullName"]')||cell?.querySelector('.personNameLink');
    return normalize((name||cell)?.textContent);
  }
  function nativeSave(grid){
    return (grid.closest('.component-content')||grid.closest('form')||grid.parentElement)?.querySelector('[id="saveButton"]')||null;
  }
  function mountRoster(grid){
    const panel=document.createElement('section');panel.className='ge-dashboard ge-roster';panel.setAttribute('aria-label','Roster grade helpers');
    panel.innerHTML=`<div class="ge-topline ge-roster-heading"><div><span class="ge-eyebrow">GRADING WORKSPACE</span><h2 data-role="class-title">Grade this class</h2><p data-role="class-context"></p></div><button type="button" data-action="upload">Import grades</button></div>
      <div class="ge-roster-meta"><p data-role="coverage"></p><button type="button" data-action="load">Retry loading</button></div>
      <div class="ge-task-layout"><section class="ge-task ge-default"><div class="ge-task-heading"><span class="ge-step">1</span><div><h3>Set a class default</h3><p>Start everyone with the same grade.</p></div></div>
      <div class="ge-controls"><label>Default grade<select data-role="grade" aria-label="Default grade"></select></label><label>Apply to<select data-role="scope" aria-label="Which grades to fill"><option value="blank">Blank grades only</option><option value="all">Replace all editable grades</option></select></label></div>
      <p data-role="preview"></p><button type="button" data-action="fill">Apply default grade</button><p class="ge-footnote">Applies across the full class, regardless of your student search.</p></section>
      <section class="ge-task ge-group"><div class="ge-task-heading"><span class="ge-step">2</span><div><h3>Adjust a group</h3><p>Add exceptions, then give them a shared grade.</p></div></div>
      <label class="ge-group-search">Add students<input type="search" placeholder="Search a name or ID…" aria-label="Add students to group" role="combobox" aria-autocomplete="list" aria-expanded="false" autocomplete="off"></label><p class="ge-search-hint">↑ ↓ to choose · Enter to add · × to remove</p><div class="ge-results-anchor"><div data-role="suggestions" role="listbox" aria-label="Matching students"></div></div>
      <div data-role="members" class="ge-members" aria-label="Students in group"></div><p class="ge-group-empty">Your group is empty. Search above or check students in the roster.</p>
      <div class="ge-chips ge-group-tools"><button type="button" data-action="clear">Clear search</button><button type="button" data-action="clear-selection">Clear group</button></div>
      <div class="ge-controls"><label>Group grade<select data-role="group-grade" aria-label="Grade for selected students"></select></label><button type="button" data-action="group-fill">Apply to group</button></div><p data-role="group-preview" aria-live="polite"></p><p class="ge-footnote">Replaces existing grades for everyone in this group.</p></section></div>
      <p data-role="message" class="ge-feedback" role="status" aria-live="polite"></p>
      <div class="ge-review"><div><span class="ge-step">3</span><div><strong>Review &amp; save</strong><p>Review your changes. Save when ready; Banner checks required fields.</p></div></div><div class="ge-review-actions"><span data-role="save-state"></span><button type="button" data-action="review" disabled>Save grades</button></div></div>`;
    grid.before(panel);
    panel.querySelector('[data-action="review"]').addEventListener('click',()=>{
      const save=nativeSave(grid);
      if(save&&!save.disabled)save.click();
    });
    const toolbar=document.createElement('div');toolbar.className='ge-student-tools';
    toolbar.innerHTML='<div><strong>Students</strong><span data-role="student-count"></span></div><button type="button" aria-pressed="false">Missing grades only</button>';
    grid.before(toolbar);
    const state={panel,toolbar,onlyUngraded:false,query:'',identity:'',signature:'',message:'',selected:new Set(),active:0};rosterStates.set(grid,state);
    toolbar.querySelector('button').addEventListener('click',()=>{state.onlyUngraded=!state.onlyUngraded;refreshRoster(grid,state);});
    panel.querySelector('input').addEventListener('input',e=>{state.query=e.target.value;state.active=0;refreshRoster(grid,state);});
    panel.querySelectorAll('select').forEach(s=>s.addEventListener('change',()=>refreshRoster(grid,state)));
    panel.querySelector('[data-action="clear"]').addEventListener('click',()=>{state.query='';panel.querySelector('input').value='';refreshRoster(grid,state);});
    panel.querySelector('[data-action="upload"]').addEventListener('click',()=>{
      const item=document.getElementById('import-tool-item');
      if(item&&!item.classList.contains('menuDisable')&&!item.disabled){document.getElementById('tools')?.click();item.click();}
      else {state.message='Banner’s import option is unavailable for this class. Check Tools → Import.';refreshRoster(grid,state);}
    });
    panel.querySelector('[data-action="load"]').addEventListener('click',()=>{
      state.loadKey='';state.loadExpired=false;
      refreshRoster(grid,state);
    });
    panel.querySelector('[data-action="fill"]').addEventListener('click',()=>{
      // Recheck coverage and choices at the instant of the click.
      refreshRoster(grid,state);
      if(panel.querySelector('[data-action="fill"]').disabled)return;
      const value=panel.querySelector('[data-role="grade"]').value;
      const replace=panel.querySelector('[data-role="scope"]').value==='all';
      let count=0;
      for(const row of rosterRows(grid)){
        const control=gradeControl(row);
        if(!control||control.disabled||(!replace&&control.value)||control.value===value)continue;
        if(![...control.options].some(o=>o.value===value&&!o.disabled))continue;
        control.value=value;
        // Angular's native select listener updates its model and runs Banner validation.
        control.dispatchEvent(new Event('change',{bubbles:true}));count++;
      }
      state.message=`Default ${value} entered for ${count} student${count===1?'':'s'}. Changes are not saved. Search for exceptions, edit their grade dropdowns, then review and Save.`;
      refreshRoster(grid,state);
    });
    const search=panel.querySelector('input');
    state.addStudent=row=>{
      state.selected.add(studentKey(row));state.query='';state.active=0;search.value='';
      refreshRoster(grid,state);search.focus();
    };
    search.addEventListener('keydown',event=>{
      if(event.isComposing)return;
      if(event.key==='Enter'){
        event.preventDefault();event.stopPropagation();
        const row=state.suggestions?.[state.active];if(row)state.addStudent(row);
      }else if(event.key==='ArrowDown'||event.key==='ArrowUp'){
        event.preventDefault();event.stopPropagation();
        const count=state.suggestions?.length||0;
        if(count){state.active=(state.active+(event.key==='ArrowDown'?1:-1)+count)%count;refreshRoster(grid,state);}
      }else if(event.key==='Escape'){
        event.preventDefault();event.stopPropagation();state.query='';search.value='';refreshRoster(grid,state);
      }
    });
    panel.querySelector('[data-action="clear-selection"]').addEventListener('click',()=>{state.selected.clear();refreshRoster(grid,state);});
    panel.querySelector('[data-action="group-fill"]').addEventListener('click',()=>{
      refreshRoster(grid,state);
      if(panel.querySelector('[data-action="group-fill"]').disabled)return;
      const value=panel.querySelector('[data-role="group-grade"]').value;let changed=0,skipped=0;
      rosterRows(grid).filter(r=>state.selected.has(studentKey(r))).forEach(row=>{
        const control=gradeControl(row);
        if(!control||control.disabled||![...control.options].some(o=>o.value===value&&!o.disabled)){skipped++;return;}
        if(control.value!==value){control.value=value;control.dispatchEvent(new Event('change',{bubbles:true}));changed++;}
      });
      state.message=`Group grade ${value} entered for ${changed} students. ${skipped} unavailable or incompatible grades skipped. Changes are not saved; review and use Banner’s Save button.`;
      refreshRoster(grid,state);
    });
    grid.addEventListener('change',()=>schedule());
    return state;
  }
  function refreshRoster(grid,state){
    const {panel}=state, rows=rosterRows(grid);
    const link=rows[0]?.querySelector('[data-crn]');
    const identity=link ? `${link.dataset.term}/${link.dataset.crn}` : '';
    if(identity&&identity!==state.identity){
      state.onlyUngraded=false;state.selected.clear();state.identity=identity;state.query='';state.message='';state.signature='';state.loadKey='';state.loadExpired=false;
      panel.querySelector('input').value='';panel.querySelector('[data-role="scope"]').value='blank';panel.querySelectorAll('[data-role="grade"],[data-role="group-grade"]').forEach(el=>el.value='');
    }
    const workflow=grid.closest('.component-bottom')&&workflows.get(grid.closest('.component-bottom').parentElement);
    if(workflow){
      const context=workflow.nav.querySelector('.ge-workflow-context');
      context.textContent=identity?`${termName(link.dataset.term)} · CRN ${link.dataset.crn}`:'';
      if(identity&&pendingRoster===identity){
        pendingRoster=null;setupWorkflow(workflow.root.querySelector(selector));
        setWorkflowView(workflow,'grader',true);
      }
    }else if(identity&&pendingRoster===identity){
      pendingRoster=null;panel.style.scrollMarginTop='110px';
      requestAnimationFrame(()=>panel.scrollIntoView({behavior:'smooth',block:'start'}));
    }
    const course=[...document.querySelectorAll(`${selector.split(',').map(q=>q+' tbody tr').join(',')}`)].find(row=>{
      return normalize(row.querySelector('[data-name="courseReferenceNumber"]')?.textContent)===link?.dataset.crn && normalize(row.querySelector('[data-name="term"]')?.textContent).includes(link?.dataset.term||'!');
    });
    const title=course?cardFieldText(course,'courseTitle'):'';
    panel.querySelector('[data-role="class-title"]').textContent=title||'Grade this class';
    panel.querySelector('[data-role="class-context"]').textContent=identity?`${termName(link.dataset.term)} · CRN ${link.dataset.crn} · ${grid.getAttribute('table-id').startsWith('midterm')?'Midterm':'Final'} grades`:'';
    grid.classList.add('ge-roster-table');
    decorateCards(grid,'students');
    const frame=grid.querySelector('.table-main');
    if(frame){frame.tabIndex=0;frame.setAttribute('role','region');frame.setAttribute('aria-label','Student roster, scroll to see more students');}
    const controls=rows.map(gradeControl).filter(c=>c&&!c.disabled);
    const available=new Map();controls.forEach(c=>[...c.options].forEach(o=>{if(o.value&&!o.disabled)available.set(o.value,normalize(o.textContent));}));
    const signature=JSON.stringify([...available]);const choice=panel.querySelector('[data-role="grade"]');
    if(signature!==state.signature){
      [choice,panel.querySelector('[data-role="group-grade"]')].forEach(select=>{const old=select.value;select.replaceChildren(new Option('Choose a grade…',''),...[...available].map(([v,t])=>new Option(t,v)));if(available.has(old))select.value=old;});state.signature=signature;
    }
    const totalText=grid.querySelector('.results-container')?.textContent||'';
    const total=Number(totalText.match(/[\d,]+/)?.[0]?.replaceAll(',',''));
    const nativeSearch=grid.querySelector('.search-container input');
    const complete=Number.isFinite(total)&&total>0&&rows.length===total&&!normalize(nativeSearch?.value);
    const studentHasGrade=row=>{
      const control=gradeControl(row);
      if(control)return !!control.value&&!control.value.startsWith('?');
      const key=grid.getAttribute('table-id').startsWith('midterm')?'gradeMidTerm':'grade';
      return !!cardFieldText(row,key);
    };
    const missingCount=rows.filter(row=>!studentHasGrade(row)).length;
    state.toolbar.querySelector('[data-role="student-count"]').textContent=`${rows.length-missingCount} entered · ${missingCount} missing`;
    state.toolbar.querySelector('button').setAttribute('aria-pressed',String(state.onlyUngraded));
    const searches=state.query.toLowerCase().split(/[;|]+/).map(t=>t.trim().split(/\s+/).filter(Boolean)).filter(t=>t.length);let shown=0;
    rows.forEach(row=>{
      const text=studentName(row)+' '+normalize(row.querySelector('[data-name="bannerId"]')?.textContent);
      const searchMatch=!searches.length||searches.some(words=>words.every(w=>text.toLowerCase().includes(w)));
      const hasGrade=studentHasGrade(row);row.dataset.geGradeState=hasGrade?'done':'missing';row.dataset.geSearchMatch=String(searchMatch);
      const match=searchMatch&&(!state.onlyUngraded||!hasGrade);row.classList.toggle('ge-student-hidden',!match);if(match)shown++;
      const nameCell=row.querySelector('[data-name="personFullName"]');
      let checkbox=nameCell?.querySelector('.ge-student-select');
      if(nameCell&&!checkbox){
        checkbox=document.createElement('input');checkbox.type='checkbox';checkbox.className='ge-student-select';
        checkbox.setAttribute('aria-label',`Select ${studentName(row)} for group grade`);
        checkbox.addEventListener('click',e=>e.stopPropagation());
        checkbox.addEventListener('keydown',e=>e.stopPropagation());
        checkbox.addEventListener('change',e=>{e.stopPropagation();if(checkbox.checked)state.selected.add(studentKey(row));else state.selected.delete(studentKey(row));refreshRoster(grid,state);});
        nameCell.prepend(checkbox);
      }
      if(checkbox){checkbox.disabled=!gradeControl(row)||gradeControl(row).disabled;checkbox.checked=state.selected.has(studentKey(row));}

    });
    const search=panel.querySelector('input');
    const suggestions=state.query.trim()?rows.filter(row=>row.dataset.geSearchMatch==='true'&&!state.selected.has(studentKey(row))&&gradeControl(row)&&!gradeControl(row).disabled).slice(0,10):[];
    state.suggestions=suggestions;state.active=Math.min(state.active,Math.max(0,suggestions.length-1));
    const results=panel.querySelector('[data-role="suggestions"]');results.replaceChildren();
    // Each roster has its own accessible suggestion IDs.
    results.id=`ge-results-${grid.getAttribute('table-id')}`;search.setAttribute('aria-controls',results.id);
    search.setAttribute('aria-expanded',String(suggestions.length>0));search.removeAttribute('aria-activedescendant');
    suggestions.forEach((row,index)=>{
      const button=document.createElement('button');button.type='button';button.role='option';button.id=`${results.id}-${index}`;
      button.setAttribute('aria-selected',String(index===state.active));
      button.textContent=studentName(row)+' · '+studentKey(row);
      button.addEventListener('click',()=>state.addStudent(row));results.append(button);
      if(index===state.active)search.setAttribute('aria-activedescendant',button.id);
    });
    if(state.query.trim()&&!suggestions.length)results.textContent='No unselected, editable students match this search.';
    const members=panel.querySelector('[data-role="members"]');members.replaceChildren();
    rows.filter(row=>state.selected.has(studentKey(row))).forEach(row=>{
      const name=studentName(row);
      const chip=document.createElement('button');chip.type='button';chip.className='ge-member';chip.textContent=name+' ×';chip.setAttribute('aria-label',`Remove ${name} from group`);
      chip.addEventListener('click',()=>{state.selected.delete(studentKey(row));refreshRoster(grid,state);search.focus();});members.append(chip);
    });
    const replace=panel.querySelector('[data-role="scope"]').value==='all',value=choice.value;
    const eligible=controls.filter(c=>(replace||!c.value)&&c.value!==value&&[...c.options].some(o=>o.value===value&&!o.disabled)).length;
    panel.querySelector('[data-role="coverage"]').textContent=`${rows.length} / ${Number.isFinite(total)?total:'—'} students loaded · ${controls.filter(c=>!c.value).length} editable blanks${state.query||state.onlyUngraded?' · '+shown+' shown':''}`;
    panel.querySelector('.ge-roster-meta').dataset.ready=String(complete);
    panel.querySelector('[data-role="preview"]').textContent=!complete?(state.loadExpired?'Banner has not returned the full roster. Retry loading or use Upload / import grades.':'Loading the full class automatically. Clear Banner’s own roster search if it is active.'):value?`${eligible} grades will change to ${value}. ${replace?'Existing grades will be replaced.':'Existing grades will be preserved.'}`:'Choose a default grade to preview the number of changes.';
    const apply=panel.querySelector('[data-action="fill"]');
    apply.disabled=!complete||!value||!eligible;
    apply.textContent=!complete?'Load full roster first':!value?'Choose a grade first':!eligible?'No grades to change':`Apply ${value} to ${eligible} students`;
    apply.title=panel.querySelector('[data-role="preview"]').textContent;
    const groupValue=panel.querySelector('[data-role="group-grade"]').value;
    const selectedRows=rows.filter(r=>state.selected.has(studentKey(r)));
    panel.querySelector('.ge-group-empty').hidden=selectedRows.length>0;
    panel.querySelector('[data-action="clear-selection"]').disabled=!selectedRows.length;
    panel.querySelector('[data-action="clear"]').hidden=!state.query;
    const groupEligible=selectedRows.filter(r=>{const c=gradeControl(r);return c&&!c.disabled&&c.value!==groupValue&&[...c.options].some(o=>o.value===groupValue&&!o.disabled);}).length;
    const groupApply=panel.querySelector('[data-action="group-fill"]');
    groupApply.disabled=!complete||!groupValue||!groupEligible;
    groupApply.textContent=groupValue?`Apply ${groupValue} to selected group`:'Choose a group grade first';
    panel.querySelector('[data-role="group-preview"]').textContent=`${selectedRows.length} in group${groupValue?' · '+groupEligible+' grades will change to '+groupValue:''}`;
    // Do not reload a roster with unsaved edits, since Banner may discard them.
    const save=nativeSave(grid);
    const dirty=!!(save&&!save.disabled)||!!grid.closest('form.ng-dirty');
    panel.querySelector('[data-action="review"]').disabled=!save||save.disabled;
    panel.querySelector('[data-role="save-state"]').textContent=dirty?'Unsaved edits':'No pending edits';
    panel.querySelector('[data-role="save-state"]').dataset.dirty=String(dirty);
    panel.querySelector('[data-action="load"]').hidden=complete||!state.loadExpired;
    panel.querySelector('[data-action="load"]').disabled=complete||dirty;
    if(!complete&&!dirty&&identity&&!normalize(nativeSearch?.value))loadFullRoster(grid,state,total);
    if(complete&&state.message.startsWith('Loading'))state.message='';
    panel.querySelector('[data-role="message"]').textContent=state.message;panel.querySelector('[data-role="message"]').hidden=!state.message;
  }
  style.textContent+=` .ge-group-search{display:block;font-weight:650;margin:12px 0 0}.ge-group-search input{display:block;margin-top:6px}.ge-members{display:flex;flex-wrap:wrap;gap:8px;margin:12px 0}.ge-roster .ge-member{border-radius:20px;background:#e7f0ff;color:#173f59}.ge-roster [data-role="suggestions"] button{display:block;width:100%;text-align:left;border-radius:0}.ge-roster [data-role="suggestions"] button[aria-selected="true"]{background:#173f59;color:white}.ge-group{border-top:1px solid #cad5e0;margin-top:18px;padding-top:16px}.ge-group .ge-controls{margin:12px 0}.ge-student-select{appearance:auto!important;position:static!important;opacity:1!important;width:20px!important;height:20px!important;margin-right:12px!important;vertical-align:middle}.ge-roster [data-action="group-fill"]{background:#173f59;color:white;min-height:44px} .ge-apply-control{display:flex;flex:1;min-width:210px;flex-direction:column;gap:6px;font-weight:650}.ge-roster button[data-action="fill"]{display:block!important;visibility:visible!important;min-height:44px;background:#173f59!important;color:#fff!important;border:2px solid #173f59!important}.ge-roster .ge-controls{align-items:end}.ge-roster{position:relative;overflow:visible!important}.ge-roster button[data-action="fill"]:disabled{opacity:.7}`;
  style.textContent+=' .ge-student-hidden{display:none!important}.ge-roster button:disabled{opacity:.45;cursor:default}.ge-roster [data-role="message"]{color:#174e91;font-weight:650}.ge-roster [data-role="preview"]{font-weight:650;margin:8px 0}';

  style.textContent+=`/* Presentation layer; Banner owns the form and Save action. */
.ge-dashboard {--ge-ink:#142e40;--ge-muted:#556a78;--ge-line:#dce4e9;--ge-gold:#b79a54;background:#f5f7f9;border-color:var(--ge-line);border-radius:14px;box-shadow:none;color:var(--ge-ink);font-size:14px}
.ge-dashboard [hidden]{display:none!important}
.ge-dashboard button{transition:background-color .12s,border-color .12s;white-space:normal;line-height:1.35}
.ge-dashboard button:hover:not(:disabled){background:#edf2f6;border-color:#748c9b}
.ge-dashboard button:disabled{opacity:.6;cursor:default}
.ge-dashboard input,.ge-dashboard select{font-size:14px;border-color:#b6c4ce;border-radius:7px;min-height:44px}
.ge-dashboard h2{font-size:25px;letter-spacing:-.5px;line-height:1.25}
.ge-dashboard h3{font:700 17px/1.35 system-ui;margin:0 0 3px;color:var(--ge-ink)}
.ge-dashboard p{font-size:13px;line-height:1.55}
.ge-dashboard .ge-eyebrow{display:block;font-size:10px;font-weight:750;letter-spacing:1.6px;color:#6e623f;margin-bottom:7px}
.ge-roster{padding:24px;background:#f4f6f8;border-top:3px solid var(--ge-gold)}
.ge-roster-heading{align-items:flex-start}
.ge-roster-heading>div{flex:1;min-width:200px}
.ge-roster [data-role="class-context"]{margin-top:5px}
.ge-roster-meta{display:flex;align-items:center;justify-content:space-between;gap:12px;margin:16px 0;color:var(--ge-muted)}
.ge-roster-meta p:before{content:'◌';margin-right:8px;color:#806523}
.ge-roster-meta[data-ready=true] p:before{content:'✓';color:#247552}
.ge-roster-meta button{font-size:12px;padding:5px 9px}
.ge-task-layout{display:grid;grid-template-columns:minmax(0,.85fr) minmax(0,1.15fr);gap:18px;align-items:start}
.ge-roster .ge-task{margin:0;padding:20px;border:1px solid var(--ge-line);border-radius:10px;background:#fff;min-width:0}
.ge-task-heading{display:flex;gap:10px;align-items:flex-start;margin-bottom:18px}
.ge-step{display:inline-flex;flex:none;align-items:center;justify-content:center;background:#eef2f5;border:1px solid #d8e1e7;border-radius:50%;width:27px;height:27px;color:#314c5f;font-size:12px;font-weight:750}
.ge-roster .ge-controls{gap:12px;align-items:end;margin:14px 0}
.ge-roster .ge-controls label,.ge-roster .ge-controls label:first-child{min-width:120px;flex:1;font-size:12px}
.ge-roster .ge-default .ge-controls{flex-direction:column;align-items:stretch}
.ge-roster [data-role="preview"]{font-size:12px;font-weight:500;min-height:40px;margin:12px 0;color:var(--ge-muted)}
.ge-roster button[data-action="fill"],.ge-roster button[data-action="group-fill"]{min-height:44px;background:#173f59!important;color:white!important;border:1px solid #173f59!important;font-size:13px;font-weight:650}
.ge-roster button[data-action="fill"]{width:100%}
.ge-roster button[data-action="fill"]:hover:not(:disabled),.ge-roster button[data-action="group-fill"]:hover:not(:disabled){background:#0b2d44!important}
.ge-roster .ge-group-search{font-size:12px;font-weight:650;margin:0}
.ge-roster .ge-search-hint{font-size:11px;color:#6c7c88;margin:6px 0 0}
.ge-results-anchor{position:relative;z-index:10}
.ge-roster [data-role="suggestions"]:not(:empty){position:absolute;top:6px;left:0;right:0;max-height:245px;overflow:auto;background:white;border:1px solid #b9c8d2;border-radius:8px;box-shadow:0 10px 25px #18394c20;padding:5px}
.ge-roster [data-role="suggestions"] button{border:0;border-radius:5px;padding:11px 10px;font-size:13px;font-weight:500}
.ge-roster [data-role="suggestions"] button[aria-selected=true]{background:#173f59;color:white}
.ge-roster .ge-members{gap:6px;margin:14px 0 6px;max-height:150px;overflow:auto}
.ge-roster .ge-member{padding:6px 10px;border-radius:6px;font-size:12px;font-weight:550;background:#eaf0f5;border-color:#d2dfe8;text-align:left;overflow-wrap:anywhere}
.ge-roster .ge-group-empty{border:1px dashed #cbd6de;border-radius:7px;padding:13px;color:#6b7e8c;margin-top:12px;font-size:12px}
.ge-group-tools{margin:6px 0 10px;justify-content:flex-end}
.ge-roster .ge-group-tools button{border:0;background:transparent;font-size:11px;padding:4px 6px;color:#526d80}
.ge-roster .ge-footnote{font-size:11px;line-height:1.5;color:#6c7c88;margin-top:9px}
.ge-roster [data-role="group-preview"]{font-size:12px;font-weight:600;color:#34546a}
.ge-roster .ge-feedback{margin:16px 0 0;background:#eaf2fb;border:1px solid #c8dcf0;border-radius:8px;padding:12px 14px;font-size:13px;font-weight:500}
.ge-review{border-top:1px solid var(--ge-line);margin-top:20px;padding-top:16px;display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:14px}
.ge-review>div:first-child{display:flex;gap:10px;align-items:center;flex:1;min-width:240px}
.ge-review strong{font-size:14px;color:var(--ge-ink)}
.ge-review p{font-size:12px;max-width:450px}
.ge-review-actions{display:flex;gap:12px;align-items:center;flex-wrap:wrap}
.ge-review-actions span{font-size:11px;color:#647b8b}
.ge-review-actions span[data-dirty=true]{background:#fff0d8;color:#7c4f05;padding:5px 9px;border-radius:20px}
.ge-roster-table .table-main{overflow:auto!important}
.ge-roster-table table{font:13px/1.5 system-ui}
.ge-roster-table table td{padding:11px 12px!important;border-bottom:1px solid #e5eaef}
.ge-roster-table table th{background:#edf2f6;color:#304c60;font-size:12px}
.ge-roster-table tr:has(.ge-student-select:checked) td{background:#edf5fc!important}
.ge-roster-table .ge-student-select{accent-color:#173f59}
.ge-roster-table select.select-dropdown{min-height:36px;border:1px solid #acbdc9;border-radius:5px;padding:6px 10px;font:600 14px system-ui;color:#173f59;background:white}
.ge-grid tbody tr.selected-row td{background:#edf5fc!important}
.ge-dashboard:not(.ge-roster) .ge-controls{margin:18px 0 14px}
.ge-dashboard:not(.ge-roster) .ge-warning{font-size:11px;color:#647888}
@media(max-width:900px){.ge-task-layout{grid-template-columns:1fr}.ge-roster .ge-default .ge-controls{flex-direction:row}.ge-roster{padding:18px}.ge-review-actions{width:100%;justify-content:space-between}}
@media(max-width:480px){.ge-roster{padding:14px}.ge-roster .ge-task{padding:15px}.ge-roster .ge-default .ge-controls{flex-direction:column}.ge-roster .ge-controls{flex-direction:column;align-items:stretch}.ge-roster .ge-controls label{width:100%}.ge-roster-heading button{width:100%}.ge-review-actions button{width:100%}}
@media(prefers-reduced-motion:reduce){.ge-dashboard button{transition:none}}
`;

  style.textContent+=`
.ge-roster-table .table-main{max-height:clamp(300px,54vh,620px)!important;overflow:auto!important;border:1px solid #d7e1e8;border-radius:9px;overscroll-behavior:contain;scrollbar-gutter:stable;background:white}
.ge-roster-table .table-main:focus-visible{outline:3px solid #2676c3;outline-offset:3px}
.ge-roster-table .table-main th{position:sticky;top:0;z-index:2;box-shadow:0 1px 0 #cbd7df}
.ge-workflow-nav{display:flex;align-items:center;justify-content:space-between;gap:16px;flex-wrap:wrap;padding:14px 0;margin:0 15px 14px;border-bottom:1px solid #d5dfe6;scroll-margin-top:110px;font:14px system-ui}
.ge-workflow-nav [role=tablist]{display:flex;gap:5px;padding:4px;background:#e8edf2;border-radius:9px}
.ge-workflow-nav button{font:650 14px system-ui;border:0;border-radius:6px;padding:12px 24px;background:transparent;color:#536d7d;cursor:pointer}
.ge-workflow-nav button[aria-selected=true]{background:#173f59;color:#fff;box-shadow:0 2px 5px #173f5920}
.ge-workflow-nav button:disabled{opacity:.45;cursor:default}
.ge-workflow-nav button:focus-visible{outline:3px solid #2676c3;outline-offset:3px}
.ge-workflow-context{font-size:12px;color:#536d7d}
.ge-workflow .ge-workflow-hidden{display:none!important}
.ge-workflow>.component-top{height:auto!important;min-height:0!important;overflow:visible!important}
.ge-workflow>.vertical-slider,.ge-workflow>.component-top>.component-footer{display:none!important}
.ge-workflow .ge-grader-pane:not(.ge-workflow-hidden){display:block!important;height:auto!important;min-height:0!important;position:relative!important;top:auto!important;padding-bottom:115px}
.ge-workflow .ge-grader-pane>.app-header{display:none!important}
.ge-roster .ge-review{position:fixed;bottom:0;left:0;right:0;z-index:1050;margin:0;padding:14px max(24px,calc((100vw - 1200px)/2));background:#fff;border-top:1px solid #cbd7df;box-shadow:0 -4px 20px #173f5912}
.ge-roster .ge-review-actions button{min-width:150px;background:#173f59;color:#fff;border-color:#173f59}
.ge-roster .ge-review-actions button:disabled{background:#dde5eb;color:#667d8c;border-color:#dde5eb}
.ge-roster .ge-review-actions button:hover:not(:disabled){background:#0b2d44;color:#fff}
@media(max-width:650px){.ge-roster .ge-review{padding:10px 16px;gap:8px}.ge-roster .ge-review p{display:none}.ge-roster .ge-review>div:first-child{min-width:0}.ge-roster .ge-review-actions{width:auto;flex:1;justify-content:flex-end}.ge-roster .ge-review-actions span{display:none}.ge-roster .ge-review-actions button{width:auto;min-width:120px}.ge-workflow-nav{margin:0 0 10px}.ge-workflow-context{display:none}}
`;

  style.textContent+=`/* Present Banner's existing rows and inputs as cards, preserving its bindings. */
.ge-card-grid .table-main{background:#f1f4f7!important;padding:14px!important;border-radius:12px}
.ge-card-grid .table-main>table{display:block!important;width:100%!important;min-width:0!important;max-width:100%!important;border:0!important;table-layout:auto!important;background:transparent!important}
.ge-card-grid .table-main>table>colgroup,.ge-card-grid .table-main>table>thead{display:none!important}
.ge-card-grid .table-main>table>tbody{display:grid!important;grid-template-columns:repeat(auto-fill,minmax(min(100%,290px),1fr));gap:14px!important;width:100%!important}
.ge-card-grid .table-main>table>tbody>tr{display:grid!important;grid-template-columns:minmax(0,1fr) minmax(0,1fr);align-content:start;gap:12px 16px!important;background:white!important;border:1px solid #d4dee6!important;border-radius:10px;box-shadow:0 2px 4px #18394c05;padding:18px!important;position:relative;min-width:0;max-width:100%;height:auto!important;overflow:visible!important;transition:border-color .12s,box-shadow .12s}
.ge-card-grid .table-main>table>tbody>tr.ge-hidden,.ge-card-grid .table-main>table>tbody>tr.ge-student-hidden{display:none!important}
.ge-card-grid .table-main>table>tbody>tr>td{display:flex!important;flex-direction:column;align-items:stretch;gap:4px;padding:0!important;border:0!important;background:transparent!important;position:static!important;float:none!important;width:auto!important;min-width:0!important;max-width:none!important;height:auto!important;white-space:normal!important;overflow:visible!important;text-overflow:clip!important;font:14px/1.5 system-ui!important;color:#18394c;order:4}
.ge-card-grid .table-main>table>tbody>tr>td:before{content:attr(data-ge-label)!important;display:block!important;position:static!important;float:none!important;width:auto!important;font:600 10px/1.4 system-ui!important;letter-spacing:.5px;text-transform:uppercase;color:#6a7f8e!important;white-space:normal!important;margin:0!important}
.ge-card-grid .table-main>table>tbody>tr>td[data-ge-empty-value]:not([data-ge-empty-value=""]):after{content:attr(data-ge-empty-value);font:13px system-ui;color:#536b7b}
.ge-card-grid td>*{white-space:normal!important;max-width:100%!important;overflow-wrap:anywhere}
.ge-card-grid td span{white-space:normal!important;overflow-wrap:anywhere}
.ge-card-grid .cellMarkup{display:block!important;width:auto!important;overflow:visible!important}
.ge-card-grid .table-main>table>tbody>tr>td[data-name=personFullName],.ge-card-grid .table-main>table>tbody>tr>td[data-name=courseTitle]{grid-column:1/-1;order:0!important;display:block!important;padding-bottom:10px!important;border-bottom:1px solid #e8edf1!important;font-weight:700!important}
.ge-card-grid .table-main>table>tbody>tr>td[data-name=personFullName]:before,.ge-card-grid .table-main>table>tbody>tr>td[data-name=courseTitle]:before{display:none!important}
.ge-card-grid .table-main>table>tbody>tr>td[data-name=personFullName] a,.ge-card-grid .table-main>table>tbody>tr>td[data-name=courseTitle] [ng-bind-html="row.courseTitle"]{font:700 16px/1.4 system-ui!important;color:#173f59!important;text-decoration:none}
.ge-card-grid .table-main>table>tbody>tr>td[data-name=personFullName] .personNameLink.ng-hide{display:none!important}
.ge-card-grid .table-main>table>tbody>tr>td[data-name=bannerId]{grid-column:1/-1;order:1!important}
.ge-card-grid .table-main>table>tbody>tr>td[data-name=gradedStatus]{grid-column:1/-1;order:1!important}
.ge-card-grid .table-main>table>tbody>tr>td[data-name=gradedStatus]:before{display:none!important}
.ge-card-grid .table-main>table>tbody>tr>td[data-name=term]{grid-column:1/-1;order:2!important}
.ge-card-grid .table-main>table>tbody>tr>td[data-name=subject]{grid-column:1/-1}
.ge-course-cards tbody>tr:hover{border-color:#6f93ab!important;box-shadow:0 4px 12px #173f5912!important;cursor:pointer}
.ge-course-cards tbody>tr.selected-row{border:2px solid #2d668c!important;padding:17px!important}
.ge-course-cards .ge-open-course{display:block;width:100%;margin-top:12px;padding:9px 12px;background:#edf3f8;border:1px solid #cddce7;border-radius:6px;color:#173f59;font:650 12px system-ui;text-align:left;cursor:pointer}
.ge-course-cards .ge-open-course:hover,.ge-course-cards .ge-open-course:focus-visible{background:#173f59;color:white}
.ge-student-cards tbody>tr:has(.ge-student-select:checked){border:2px solid #3073a0!important;padding:17px!important;box-shadow:0 0 0 2px #e0edf7}
.ge-student-cards select.select-dropdown{width:100%!important;min-height:40px!important;font:650 15px system-ui!important;background:#f7fafc}
.ge-student-cards td input:not([type=checkbox]){max-width:100%!important;width:100%!important;box-sizing:border-box;min-height:36px}
.ge-student-cards td[data-name=lastAttendance]{grid-column:1/-1}
.ge-student-cards .ge-student-select{float:left;margin:2px 9px 0 0!important;cursor:pointer}
.ge-student-cards td[data-name=rolled] [role=img]{display:none!important}
.ge-student-cards .table-main{scroll-padding:14px}
@media(max-width:480px){.ge-card-grid .table-main{padding:10px!important}.ge-card-grid .table-main>table>tbody{gap:10px!important}.ge-card-grid .table-main>table>tbody>tr{padding:14px!important}.ge-card-grid .table-main>table>tbody>tr:has(.ge-student-select:checked),.ge-course-cards tbody>tr.selected-row{padding:13px!important}}
`;

  style.textContent+=`/* Compact controls at every size; desktop panels share the available window. */
.ge-dashboard{padding:16px;margin:6px 0 12px;font-size:13px;border-radius:10px}
.ge-dashboard h2{font-size:20px}.ge-dashboard h3{font-size:14px}
.ge-dashboard input,.ge-dashboard select{height:34px;min-height:34px;font-size:13px;padding:5px 9px}
.ge-dashboard button{padding:7px 10px;font-size:12px}
.ge-dashboard p{font-size:12px;line-height:1.4}
.ge-dashboard .ge-controls,.ge-dashboard:not(.ge-roster) .ge-controls{gap:10px;margin:10px 0}
.ge-dashboard .ge-controls label,.ge-dashboard .ge-controls label:first-child{font-size:11px;gap:4px}
.ge-dashboard .ge-chips{gap:6px;margin-bottom:8px}
.ge-roster{padding:12px 14px;margin-bottom:10px}
.ge-roster .ge-eyebrow{font-size:9px;letter-spacing:1.1px;margin-bottom:3px}
.ge-roster [data-role="class-context"]{font-size:11px;margin-top:2px}
.ge-roster-heading>div{min-width:0}
.ge-roster-meta{margin:6px 0 10px}
.ge-roster-meta p{font-size:11px}
.ge-task-layout{gap:10px;grid-template-columns:minmax(0,.85fr) minmax(0,1.15fr)}
.ge-roster .ge-task{padding:12px;border-radius:8px}
.ge-task-heading{margin-bottom:8px;gap:7px}
.ge-task-heading p{font-size:11px}
.ge-step{height:22px;width:22px;font-size:10px}
.ge-roster .ge-default .ge-controls{flex-direction:row;gap:8px}
.ge-roster .ge-controls label,.ge-roster .ge-controls label:first-child{min-width:90px;font-size:10px}
.ge-roster .ge-controls{gap:8px;margin:8px 0}
.ge-roster [data-role="preview"]{min-height:0;margin:6px 0 8px;font-size:11px}
.ge-roster button[data-action="fill"],.ge-roster button[data-action="group-fill"]{min-height:34px;font-size:12px}
.ge-roster .ge-group-search{font-size:10px}.ge-group-search input{margin-top:3px}
.ge-roster .ge-search-hint{margin-top:3px;font-size:10px}
.ge-roster .ge-members{margin:7px 0 4px;gap:4px;max-height:48px}
.ge-roster .ge-member{padding:4px 7px;font-size:11px}
.ge-roster .ge-group-empty{margin-top:7px;padding:7px;font-size:11px}
.ge-group-tools{margin:0;min-height:15px}
.ge-roster .ge-group-tools button{padding:2px 4px;font-size:10px}
.ge-roster [data-role="group-preview"]{font-size:11px}
.ge-roster .ge-footnote{font-size:10px;margin-top:6px}
.ge-roster .ge-feedback{padding:7px 10px;margin-top:8px;font-size:11px}
.ge-workflow-nav{padding:7px 0;margin-bottom:8px;gap:10px}
.ge-workflow-nav button{padding:8px 16px;font-size:12px}
.ge-workflow-nav [role=tablist]{padding:3px}
.ge-roster .ge-review{padding:10px max(18px,calc((100vw - 1200px)/2));gap:10px;min-height:58px}
.ge-review strong{font-size:12px}.ge-review p{font-size:10px}
.ge-roster .ge-review-actions button{min-height:34px;padding:7px 16px;min-width:120px}
.ge-card-grid .table-main{padding:10px!important}
.ge-card-grid .table-main>table>tbody{grid-template-columns:repeat(auto-fill,minmax(min(100%,245px),1fr));gap:10px!important}
.ge-card-grid .table-main>table>tbody>tr{padding:12px!important;gap:8px 12px!important;border-radius:8px}
.ge-card-grid .table-main>table>tbody>tr>td{font-size:12px!important;gap:2px}
.ge-card-grid .table-main>table>tbody>tr>td:before{font-size:9px!important}
.ge-card-grid .table-main>table>tbody>tr>td[data-name=personFullName],.ge-card-grid .table-main>table>tbody>tr>td[data-name=courseTitle]{padding-bottom:7px!important}
.ge-card-grid td[data-name=personFullName] a,.ge-card-grid td[data-name=courseTitle] [ng-bind-html="row.courseTitle"]{font-size:14px!important}
.ge-student-cards select.select-dropdown{min-height:32px!important;padding:4px 7px!important;font-size:13px!important}
.ge-student-cards td input:not([type=checkbox]){min-height:30px;font-size:12px}
.ge-course-cards .ge-open-course{padding:6px 8px;margin-top:8px;font-size:11px}
.ge-student-cards .table-main>table>tbody>tr:has(.ge-student-select:checked),.ge-course-cards .table-main>table>tbody>tr.selected-row{padding:11px!important}
@media(min-width:1000px) and (min-height:700px){
 .ge-workflow{height:var(--ge-window-height,calc(100dvh - 230px));min-height:380px;display:flex!important;flex-direction:column;overflow:hidden!important}
 .ge-workflow>.component-top{flex:none;display:flex;flex-direction:column;min-height:0!important}
 .ge-workflow[data-ge-view=classes]>.component-top{flex:1;overflow:hidden!important}
 .ge-workflow .ge-classes-pane:not(.ge-workflow-hidden){display:flex!important;flex-direction:column;flex:1;min-height:0!important;overflow:hidden!important;float:none!important;padding-bottom:0}
 .ge-workflow .ge-classes-pane>.ge-dashboard{flex:none}
 .ge-workflow[data-ge-view=grader]>.ge-grader-pane:not(.ge-workflow-hidden){display:flex!important;flex-direction:column;flex:1;min-height:0!important;height:auto!important;padding-bottom:0;overflow:hidden!important}
 .ge-grader-pane>.component-content{flex:1;min-height:0!important;height:auto!important;overflow:hidden!important;float:none!important}
 .ge-grader-pane>.component-content:not([style*="display: none"]):not([style*="display:none"]){display:flex;flex-direction:column}
 .ge-grader-pane>.component-content>.ge-roster{flex:none}
 .ge-workflow .ge-card-grid{display:flex;flex-direction:column;flex:1;min-height:0!important;height:auto!important}
 .ge-workflow .ge-card-grid>.table-container{display:flex;flex-direction:column;flex:1;min-height:0!important;height:auto!important}
 .ge-workflow .ge-card-grid .table-main{flex:1;min-height:120px!important;max-height:none!important;height:auto!important;overflow:auto!important}
 .ge-workflow .ge-card-grid .table-head,.ge-workflow .ge-card-grid .table-footer{flex:none}
 .ge-workflow .ge-card-grid .table-head{padding-top:3px;padding-bottom:3px}
 .ge-workflow .ge-card-grid .table-head .caption{font-size:12px}
 .ge-workflow .ge-card-grid .table-head .search-container input{height:30px;min-height:30px;font-size:12px}
 .ge-workflow .ge-card-grid .table-footer{font-size:10px;line-height:1.3}
}
@media(max-width:999px){.ge-task-layout{grid-template-columns:1fr}.ge-roster .ge-default .ge-controls{flex-direction:row}}
@media(max-width:480px){.ge-roster .ge-default .ge-controls{flex-direction:column}.ge-roster .ge-controls label{min-width:0}.ge-task-layout{gap:8px}}
`;

  style.textContent+=`/* Keep Banner's nested dropdown wrappers inside each student card. */
.ge-student-cards .table-main>table>tbody>tr>td[data-name="grade"]{grid-column:1/-1!important}
.ge-student-cards td[data-name="grade"],.ge-student-cards td[data-name="gradeMidTerm"]{min-width:0!important;overflow:visible!important}
.ge-student-cards td grade,.ge-student-cards td dropdown,.ge-student-cards td .dropdown-container,.ge-student-cards td xe-cell-mark-injector,.ge-student-cards td grade>span{display:block!important;min-width:0!important;width:100%!important;max-width:100%!important;box-sizing:border-box!important}
.ge-student-cards td select.select-dropdown{display:block!important;min-width:0!important;width:100%!important;max-width:100%!important;box-sizing:border-box!important;margin:0!important}
@media(min-width:1000px) and (min-height:700px){
 .ge-roster .ge-group{display:grid;grid-template-columns:minmax(0,1fr) 165px;gap:4px 12px}
 .ge-group>.ge-task-heading{grid-column:1/-1;margin-bottom:4px}
 .ge-group>.ge-group-search{grid-column:1;grid-row:2}
 .ge-group>.ge-search-hint{grid-column:1;grid-row:3;margin:0}
 .ge-group>.ge-results-anchor{grid-column:1;grid-row:3;height:0}
 .ge-group>.ge-members,.ge-group>.ge-group-empty{grid-column:1;grid-row:4}
 .ge-group>.ge-group-tools{grid-column:1;grid-row:5}
 .ge-roster .ge-group>.ge-controls{grid-column:2;grid-row:2/6;display:flex;flex-direction:column;align-items:stretch;margin:0;justify-content:start;gap:7px}
 .ge-group>.ge-controls label{width:100%}
 .ge-group>.ge-controls button{width:100%;margin:0}
 .ge-group>[data-role="group-preview"]{grid-column:1/-1;grid-row:6}
 .ge-group>.ge-footnote{grid-column:1/-1;grid-row:7;margin-top:0}
 .ge-task-heading p{display:none}
 .ge-roster .ge-group-empty{padding:5px 7px;margin:0}
 .ge-roster .ge-members{margin:0;max-height:42px}
 .ge-roster .ge-group-tools{min-height:0;margin:0}
 .ge-roster .ge-default .ge-footnote{margin-top:5px}
 .ge-roster .ge-task{padding:10px}
 .ge-roster-heading .ge-eyebrow{display:none}
}
`;

  style.textContent+=`.ge-student-tools{display:flex;flex:none;align-items:center;justify-content:space-between;gap:10px;margin:0 0 7px;font:12px system-ui;color:#365264}
.ge-student-tools>div{display:flex;gap:12px;align-items:center;flex-wrap:wrap}
.ge-student-tools strong{font-size:13px;color:#173f59}
.ge-student-tools span{font-size:11px;color:#60798a}
.ge-student-tools button{font:600 11px system-ui;cursor:pointer;padding:7px 10px;border:1px solid #b9cad5;border-radius:6px;color:#365264;background:white}
.ge-student-tools button[aria-pressed=true]{background:#9c3030;color:white;border-color:#9c3030}
.ge-student-cards .table-main>table>tbody>tr[data-ge-grade-state=done]{background:#eff9f2!important;border-color:#9bc9ab!important;border-left:4px solid #27844c!important}
.ge-student-cards .table-main>table>tbody>tr[data-ge-grade-state=missing]{background:#fff4f2!important;border-color:#e7b4af!important;border-left:4px solid #c4483e!important}
.ge-student-cards .table-main>table>tbody>tr[data-ge-grade-state]>td{background:transparent!important}
.ge-student-cards .table-main>table>tbody>tr[data-ge-grade-state]:before{grid-column:1/-1;order:-1;font:650 10px/1.2 system-ui;letter-spacing:.2px}
.ge-student-cards .table-main>table>tbody>tr[data-ge-grade-state=done]:before{content:'✓ Grade entered';color:#216d3f}
.ge-student-cards .table-main>table>tbody>tr[data-ge-grade-state=missing]:before{content:'○ Missing grade';color:#a2352e}
.ge-student-cards .table-main>table>tbody>tr[data-ge-grade-state]:has(.ge-student-select:checked){outline:2px solid #286992;outline-offset:-2px;border-left-width:4px!important;box-shadow:none}
.ge-course-cards .table-main>table>tbody>tr[role=button]{cursor:pointer}
.ge-course-cards .table-main>table>tbody>tr[role=button]:focus-visible{outline:3px solid #2676c3;outline-offset:2px}
.ge-course-cards .table-main>table>tbody>tr[role=button]:hover{box-shadow:0 3px 12px #173f5918!important;border-color:#527d98!important}
`;

  // Observe only Banner changes. Disconnect while updating our own controls.
  const observer=new MutationObserver(schedule);
  let timer;
  function schedule(){clearTimeout(timer);timer=setTimeout(update,120);}
  function update(){
    observer.disconnect();
    try {document.querySelectorAll(selector).forEach(grid=>refresh(grid,states.get(grid)||mount(grid)));document.querySelectorAll(rosterSelector).forEach(grid=>refreshRoster(grid,rosterStates.get(grid)||mountRoster(grid)));}
    finally {observer.observe(document.body,{childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:['disabled']});}
  }
  window.addEventListener('hashchange',schedule);
  window.addEventListener('resize',schedule);
  update();
})();
