// ==UserScript==
// @name         Georgia Tech AIM Exam Upload Helper
// @namespace    local.gatech.exam-helper
// @version      1.0.0
// @description  Group exam selections by course, date and type; review recipients before uploading; switch to the original table anytime.
// @match        https://bear.accessiblelearning.com/GATech/*
// @run-at       document-idle
// @grant        none
// ==/UserScript==

(() => {
  'use strict';
  if (document.getElementById('aim-exam-helper')) return;
  const table = document.querySelector('table[id$="_GV"]');
  const upload = document.querySelector('[id$="_GFormUpload_BtnUpload"]');
  if (!table || !upload) return;

  const text = el => (el?.textContent || '').replace(/\s+/g, ' ').trim();
  // AIM's floating header can live in a separate table. Its original table
  // retains accessible column names on spans in the placeholder header.
  const headers = [...(table.tHead?.rows[0]?.cells || [])].map(cell =>
    text(cell) || cell.querySelector('[aria-label]')?.getAttribute('aria-label')?.trim());
  const column = name => headers.indexOf(name);
  const required = ['CRN', 'Subject', 'Course', 'Section', 'Full Name', 'Type', 'Exam Date', 'Time Range', 'Status'];
  if (required.some(name => column(name) < 0)) return; // Leave unknown layouts untouched.
  const records = [...table.querySelectorAll('tbody tr')].flatMap(row => {
    const box = row.querySelector('input[type="checkbox"][id$="_ChkBox"]');
    if (!box) return [];
    const get = name => text(row.cells[column(name)]);
    return [{ box, course: `${get('Subject')} ${get('Course')}`, section: get('Section'),
      crn: get('CRN'), name: get('Full Name'), type: get('Type'), date: get('Exam Date'),
      time: get('Time Range'), status: get('Status') }];
  });
  if (!records.length || records.some(r => !r.course.trim() || !/^\d{1,2}\/\d{1,2}\/\d{4}$/.test(r.date))) return;

  const host = document.createElement('div');
  host.id = 'aim-exam-helper';
  const root = host.attachShadow({ mode: 'open' });
  const wrapper = table.closest('.table_wrap') || table;
  const scroll = wrapper.previousElementSibling?.matches('.doubleScroll-scroll-wrapper') ? wrapper.previousElementSibling : null;
  wrapper.before(host);
  const style = document.createElement('style');
  style.textContent = `
    :host{display:block;margin:20px 0;color:#172b3a;font:15px/1.5 system-ui,sans-serif}
    *{box-sizing:border-box} .shell{background:#f5f8fb;border:1px solid #c5d3df;border-radius:12px;padding:20px}
    h2{font-size:23px;margin:0}h3{font-size:19px;margin:0}p{margin:6px 0 12px}
    .bar,.filters,.actions{display:flex;gap:12px;align-items:center;flex-wrap:wrap}.bar{justify-content:space-between}
    button,select{font:inherit;border:1px solid #8194a4;border-radius:6px;padding:9px 12px;background:white;color:#172b3a}
    button{cursor:pointer}button:hover{background:#e8f1f8}button:focus-visible,select:focus-visible,input:focus-visible{outline:3px solid #1672bf;outline-offset:3px}
    button.primary{background:#125784;color:white;border-color:#125784}button:disabled{opacity:.5;cursor:default}
    label{display:flex;gap:6px;align-items:center} .filters label{align-items:start;flex-direction:column}
    .filters{margin:18px 0}.summary{background:#fff;border-left:4px solid #125784;padding:12px;margin:16px 0;overflow-wrap:anywhere}
    .muted{color:#445c6d;font-size:13px}.groups{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,370px),1fr));gap:14px}
    article{border:1px solid #bccbd7;border-radius:8px;padding:16px;background:white}article.selected{border:2px solid #125784;padding:15px}
    .date{font-size:18px;font-weight:650;margin:4px 0}.badge{font-size:13px;border-radius:20px;background:#e7f0f7;padding:3px 9px;display:inline-block}
    details{margin-top:12px}summary{cursor:pointer}ul{padding:0;list-style:none}li{border-top:1px solid #e3e9ef;padding:9px 0}
    li label{align-items:flex-start}input[type=checkbox]{width:18px;height:18px;flex-shrink:0;margin-top:3px}
    .section{margin:8px 0;color:#445c6d} [hidden]{display:none!important}
  `;
  root.append(style);
  const el = (tag, value, cls) => {
    const node = document.createElement(tag);
    if (value !== undefined) node.textContent = value;
    if (cls) node.className = cls;
    return node;
  };
  const button = (label, action, cls) => {
    const node = el('button', label, cls); node.type = 'button'; node.addEventListener('click', action); return node;
  };
  const shell = el('section', undefined, 'shell'); shell.setAttribute('aria-label', 'Exam upload helper'); root.append(shell);
  const bar = el('div', undefined, 'bar');
  const toggle = button('Show original table', () => setView(!enhanced));
  bar.append(el('h2', 'Exam upload helper'), toggle); shell.append(bar);
  shell.append(el('p', 'Choose a course and date, review the students, then select the exams for your file.'));
  shell.append(el('p', `Loaded ${records.length} exam rows on this page. Other pages are not included. Use “Show per Page” above to load more before selecting.`, 'muted'));
  const summary = el('div', undefined, 'summary'); summary.setAttribute('aria-live', 'polite'); shell.append(summary);
  const actions = el('div', undefined, 'actions');
  actions.append(button('Clear selection', () => selectOnly([])), button('Go to file upload ↓', () => {
    upload.closest('fieldset')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    document.querySelector('input[type="file"][id*="GFormUpload"]')?.focus({ preventScroll: true });
  })); shell.append(actions);
  const enhancedPanel = el('div'); shell.append(enhancedPanel);
  const filters = el('div', undefined, 'filters'); enhancedPanel.append(filters);
  const selects = {};
  const dateKey = date => { const [m,d,y] = date.split('/'); return `${y}-${m.padStart(2,'0')}-${d.padStart(2,'0')}`; };
  for (const [key,label] of [['course','Course'],['date','Exam date'],['type','Exam type'],['section','Section']]) {
    const wrap = el('label', label); const select = el('select');
    select.append(new Option(`All ${label.toLowerCase()}s`, ''));
    const values = [...new Set(records.map(r => r[key]))].sort((a,b) => key === 'date' ? dateKey(a).localeCompare(dateKey(b)) : a.localeCompare(b, undefined, { numeric: true }));
    values.forEach(value => select.append(new Option(value, value)));
    select.addEventListener('change', renderGroups); selects[key] = select; wrap.append(select); filters.append(wrap);
  }
  enhancedPanel.append(el('p', '“Select only” replaces every current selection on this page. Filters alone do not change selections. Counts are exam rows; one student may have multiple requests.', 'muted'));
  const count = el('p', '', 'muted'); enhancedPanel.append(count);
  const groupsNode = el('div', undefined, 'groups'); enhancedPanel.append(groupsNode);
  let enhanced = true;
  const hiddenBefore = [wrapper, scroll].filter(Boolean).map(node => [node, node.style.getPropertyValue('display'), node.style.getPropertyPriority('display')]);
  function setView(value) {
    enhanced = value;
    enhancedPanel.hidden = !value;
    for (const [node, display, priority] of hiddenBefore) {
      if (value) node.style.setProperty('display', 'none', 'important');
      else if (display) node.style.setProperty('display', display, priority);
      else node.style.removeProperty('display');
    }
    toggle.textContent = value ? 'Show original table' : 'Show grouped view';
    try { localStorage.setItem('aim-exam-helper-view', value ? 'grouped' : 'original'); } catch { /* optional preference */ }
    refresh();
    if (!value) window.dispatchEvent(new Event('resize'));
  }
  const selected = () => records.filter(r => r.box.checked);
  const groupKey = r => JSON.stringify([r.course, r.date, r.type]);
  function groupRows(rows) {
    const groups = new Map();
    rows.forEach(r => { const key = groupKey(r); if (!groups.has(key)) groups.set(key, []); groups.get(key).push(r); });
    return [...groups.values()].sort((a,b) => dateKey(a[0].date).localeCompare(dateKey(b[0].date)) || a[0].course.localeCompare(b[0].course) || a[0].type.localeCompare(b[0].type));
  }
  function describe(rows) {
    return groupRows(rows).map(group => {
      const r = group[0]; const sections = [...new Set(group.map(x => x.section))].sort().join(', ');
      return `${r.course} • ${r.date} • ${r.type} • Sections ${sections}: ${group.length} exam row(s)`;
    });
  }
  function refresh() {
    const rows = selected(); summary.replaceChildren(el('strong', `${rows.length} of ${records.length} loaded exam rows selected`));
    describe(rows).forEach(line => summary.append(el('div', line)));
    if (rows.some(r => Object.entries(selects).some(([key, s]) => s.value && r[key] !== s.value))) {
      summary.append(el('strong', 'Some selected exams are outside the current filters. “Select only” or “Clear selection” removes them.'));
    }
    root.querySelectorAll('input[data-source]').forEach(box => {
      const source = records.find(r => r.box.id === box.dataset.source); box.checked = !!source?.box.checked; box.disabled = !!source?.box.disabled;
    });
    groupsNode.querySelectorAll('article').forEach(card => {
      const group = records.filter(r => card.dataset.group === groupKey(r) && !Object.entries(selects).some(([k,s]) => s.value && r[k] !== s.value));
      const n = group.filter(r => r.box.checked).length;
      card.classList.toggle('selected', n > 0);
      card.querySelector('.badge').textContent = `${n} / ${group.length} selected`;
    });
  }
  function setChecked(record, checked) {
    // Use real clicks so AIM's existing change/click listeners stay in sync.
    if (record.box.checked !== checked && !record.box.disabled) record.box.click();
  }
  function selectOnly(rows) {
    const targets = new Set(rows);
    records.forEach(r => setChecked(r, targets.has(r)));
    refresh();
  }
  function renderGroups() {
    groupsNode.replaceChildren();
    const visible = records.filter(r => Object.entries(selects).every(([key,s]) => !s.value || r[key] === s.value));
    count.textContent = `${visible.length} exam rows match the filters.`;
    for (const group of groupRows(visible)) {
      const first = group[0]; const card = el('article'); card.dataset.group = groupKey(first);
      card.append(el('h3', first.course), el('div', `${first.date} · ${first.type}`, 'date'), el('span', '', 'badge'));
      const sections = [...new Set(group.map(r => `${r.section} (CRN ${r.crn})`))].sort();
      card.append(el('div', `Sections: ${sections.join(', ')}`, 'section'));
      const choose = button(`Select only these ${group.length} exams`, () => selectOnly(group), 'primary');
      choose.disabled = group.every(r => r.box.disabled); card.append(choose);
      const details = el('details'); details.append(el('summary', `Review / adjust ${group.length} exam rows`));
      const list = el('ul');
      for (const r of group) {
        const item = el('li'); const label = el('label'); const check = el('input'); check.type = 'checkbox'; check.dataset.source = r.box.id;
        check.addEventListener('change', () => { setChecked(r, check.checked); refresh(); });
        const description = el('span'); description.append(el('strong', r.name), el('div', `Section ${r.section} · ${r.time}`, 'muted'), el('div', `${r.status} · CRN ${r.crn}`, 'muted'));
        label.append(check, description); item.append(label); list.append(item);
      }
      details.append(list); card.append(details); groupsNode.append(card);
    }
    if (!visible.length) groupsNode.append(el('p', 'No exams match these filters.'));
    refresh();
  }
  document.addEventListener('change', event => {
    if (event.target.matches?.('input[type="checkbox"]')) refresh();
  });
  document.addEventListener('click', event => {
    if (event.target.closest?.('.gv_cbl_sa')) setTimeout(refresh, 0);
    if (!event.target.closest || event.target.closest('[id$="_GFormUpload_BtnUpload"]') !== upload) return;
    const rows = selected();
    const stop = () => { event.preventDefault(); event.stopImmediatePropagation(); };
    if (!rows.length) { stop(); window.alert('Select at least one exam before uploading.'); return; }
    const file = document.querySelector('input[type="file"][id*="GFormUpload"]')?.files?.[0];
    if (!file) { stop(); window.alert('Choose the exam file in the existing upload form first.'); return; }
    const lines = [`Upload “${file.name}” to ${rows.length} exam row(s)?`, '', ...describe(rows), '', 'Recipients:',
      ...rows.map(r => `${r.name} — ${r.course} / ${r.section} — ${r.date} — ${r.type} — ${r.time}`), '', 'Continue with the site’s upload?'];
    if (!window.confirm(lines.join('\n'))) stop();
    // When confirmed, the site's original button and postback handle the upload.
  }, true);
  renderGroups();
  let preferred = 'grouped';
  try { preferred = localStorage.getItem('aim-exam-helper-view') || preferred; } catch { /* no storage needed */ }
  setView(preferred !== 'original');
})();
