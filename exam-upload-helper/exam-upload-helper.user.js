// ==UserScript==
// @name         Georgia Tech AIM Exam Upload Helper
// @namespace    local.gatech.exam-helper
// @version      3.1.3
// @description  Course/date cards for AIM exam uploads and completed-file downloads, with sections, review, and the original view available.
// @match        https://bear.accessiblelearning.com/GATech/*
// @run-at       document-idle
// @grant        none
// ==/UserScript==

(() => {
  'use strict';
  if (document.getElementById('aim-exam-helper')) return;
  const table = document.querySelector('table[id$="_GV"]');
  const upload = document.querySelector('[id$="_GFormUpload_BtnUpload"]');
  const nativeFile = document.querySelector('input[type="file"][id*="GFormUpload"]');
  const nativeTitle = document.querySelector('input[id$="_GFormUpload_TxtBoxUploadTitle_TxtBoxInput"]');
  if (!table || !upload || !nativeFile || !nativeTitle) return;
  const drafts = new Map(); // Files and notes stay in memory until this page reloads.
  let cardApproval = null;

  const text = el => (el?.textContent || '').replace(/\s+/g, ' ').trim();
  // AIM's floating header can live in a separate table. Its original table
  // retains accessible column names on spans in the placeholder header.
  const headerRow = table.tHead?.rows[0] || table.closest('.table_wrap')?.querySelector('.floatThead-table thead tr');
  const headers = [...(headerRow?.cells || [])].map(cell =>
    text(cell) || cell.querySelector('[aria-label]')?.getAttribute('aria-label')?.trim());
  const column = name => headers.indexOf(name);
  const required = ['CRN', 'Subject', 'Course', 'Section', 'Full Name', 'Type', 'Exam Date', 'Time Range', 'Status'];
  if (required.some(name => column(name) < 0)) return; // Leave unknown layouts untouched.
  const records = [...table.querySelectorAll('tbody tr')].flatMap(row => {
    const box = row.querySelector('input[type="checkbox"][id$="_ChkBox"]');
    if (!box) return [];
    const get = name => text(row.cells[column(name)]);
    const files = [...row.querySelectorAll('ul.files > li')].map(item => ({
      title: text(item.querySelector('strong')),
      uploaded: [...item.querySelectorAll('p')].map(text).find(value => /^Uploaded:/i.test(value)) || ''
    }));
    return [{ box, files, course: `${get('Subject')} ${get('Course')}`, section: get('Section'),
      crn: get('CRN'), name: get('Full Name'), type: get('Type'), date: get('Exam Date'),
      time: get('Time Range'), status: text(row.cells[column('Status')].querySelector('strong')) || get('Status') }];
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
    .filters input[type=search]{font:inherit;padding:9px 12px;border:1px solid #8194a4;border-radius:6px;width:260px;max-width:100%;background:white;color:#172b3a}
    button{cursor:pointer}button:hover{background:#e8f1f8}button:focus-visible,select:focus-visible,input:focus-visible{outline:3px solid #1672bf;outline-offset:3px}
    button.primary{background:#125784;color:white;border-color:#125784}button:disabled{opacity:.5;cursor:default}
    label{display:flex;gap:6px;align-items:center} .filters label{align-items:start;flex-direction:column}
    .filters{margin:18px 0}.summary{background:#fff;border-left:4px solid #125784;padding:12px;margin:16px 0;overflow-wrap:anywhere}
    .uploaded{color:#17613b;font-weight:650;margin:9px 0}.missing{color:#854b09;font-weight:650;margin:9px 0}.notice{background:#eaf7ee;border:1px solid #91bda1;border-radius:8px;padding:12px;margin:12px 0;white-space:pre-line}
    .muted{color:#445c6d;font-size:13px}.groups{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,370px),1fr));gap:14px}
    article{border:1px solid #bccbd7;border-radius:8px;padding:16px;background:white}article.selected{border:2px solid #125784;padding:15px}
    .card-heading{display:flex;justify-content:space-between;align-items:flex-start;gap:14px;flex-wrap:wrap;margin-bottom:8px}
    .attachment-count{margin-left:auto;flex-shrink:0;text-align:center;padding:8px 14px;border-radius:10px;background:#eaf7ee;color:#17613b;border:1px solid #badbc5;min-width:112px}
    .attachment-count.incomplete{background:#fff5e5;color:#854b09;border-color:#e7cd9e}
    .attachment-number{display:block;font-size:40px;line-height:1.05;font-weight:850;letter-spacing:-1.5px;font-variant-numeric:tabular-nums}
    .attachment-label{display:block;font-size:12px;font-weight:700;margin-top:5px}.attachment-missing{display:block;font-size:12px;margin-top:2px}
    .date{font-size:18px;font-weight:650;margin:4px 0}.badge{font-size:13px;border-radius:20px;background:#e7f0f7;padding:3px 9px;display:inline-block}
    details{margin-top:12px}summary{cursor:pointer}ul{padding:0;list-style:none}li{border-top:1px solid #e3e9ef;padding:9px 0}
    li label{align-items:flex-start}input[type=checkbox]{width:18px;height:18px;flex-shrink:0;margin-top:3px}
    .section-options{border:1px solid #c5d3df;border-radius:6px;margin:12px 0;padding:10px}.section-options legend{font-weight:650}.section-options label{padding:6px 0}.section-options small{color:#445c6d}
    .card-uploader{border-top:1px solid #c5d3df;margin-top:16px;padding-top:14px;display:grid;gap:10px}
    .card-uploader label{display:grid;gap:5px;font-weight:600}.card-uploader input{font:inherit;min-width:0;width:100%;max-width:100%}
    .card-uploader input[type=text]{border:1px solid #8194a4;border-radius:6px;padding:9px;background:white;color:#172b3a}
    .card-upload-status{font-size:13px;color:#854b09;overflow-wrap:anywhere}.card-uploader button{width:100%}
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
  const siteMessage = document.querySelector('#SystemMessage');
  if (siteMessage) {
    const notice = el('div', `Site message: ${text(siteMessage)}`, 'notice');
    notice.setAttribute('role', 'status'); shell.append(notice);
  }
  const summary = el('div', undefined, 'summary'); summary.setAttribute('aria-live', 'polite'); shell.append(summary);
  const actions = el('div', undefined, 'actions');
  actions.append(button('Clear selection', () => selectOnly([]))); shell.append(actions);
  const enhancedPanel = el('div'); shell.append(enhancedPanel);
  const filters = el('div', undefined, 'filters'); enhancedPanel.append(filters);
  const normalizeSearch = value => value.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
  let searchTerms = [];
  const searchLabel = el('label', 'Search course or student');
  const searchInput = el('input'); searchInput.type = 'search'; searchInput.placeholder = 'CS2050 or student name';
  searchInput.addEventListener('input', () => {
    searchTerms = searchInput.value.trim().split(/\s+/).map(normalizeSearch).filter(Boolean);
    renderGroups();
  });
  searchLabel.append(searchInput); filters.append(searchLabel);
  const selects = {};
  const dateKey = date => { const [m,d,y] = date.split('/'); return `${y}-${m.padStart(2,'0')}-${d.padStart(2,'0')}`; };
  for (const [key,label] of [['course','Course'],['date','Exam date'],['type','Exam type'],['section','Section']]) {
    const wrap = el('label', label); const select = el('select');
    select.append(new Option(`All ${label.toLowerCase()}s`, ''));
    const values = [...new Set(records.map(r => r[key]))].sort((a,b) => key === 'date' ? dateKey(a).localeCompare(dateKey(b)) : a.localeCompare(b, undefined, { numeric: true }));
    values.forEach(value => select.append(new Option(value, value)));
    select.addEventListener('change', renderGroups); selects[key] = select; wrap.append(select); filters.append(wrap);
  }
  const missingLabel = el('label');
  const onlyMissing = el('input'); onlyMissing.type = 'checkbox';
  onlyMissing.addEventListener('change', renderGroups);
  missingLabel.append(onlyMissing, el('span', 'Show only exams missing files'));
  enhancedPanel.append(missingLabel);
  function matchesBaseFilters(r) {
    const searchable = normalizeSearch(`${r.course} ${r.name}`);
    return searchTerms.every(term => searchable.includes(term)) && Object.entries(selects).every(([key, select]) => !select.value || r[key] === select.value);
  }
  function matchesFilters(r) {
    return matchesBaseFilters(r) && (!onlyMissing.checked || !r.files.length);
  }
  enhancedPanel.append(el('p', '“Select only” replaces every current selection on this page. Filters alone do not change selections. Counts are exam rows; one student may have multiple requests.', 'muted'));
  const count = el('p', '', 'muted'); enhancedPanel.append(count);
  const groupsNode = el('div', undefined, 'groups'); enhancedPanel.append(groupsNode);
  let enhanced = true;
  const nativeUploadArea = upload.closest('[id$="_GFormUpload"]');
  const stepTwoHeading = [...document.querySelectorAll('h3')].find(node => /^Step 2:\s*Select Available Options/i.test(text(node)));
  const stepTwoArea = nativeUploadArea?.parentElement?.classList.contains('standard') ? nativeUploadArea.parentElement : nativeUploadArea;
  const pageHeadings = [...document.querySelectorAll('h2, h3')];
  const importantMessage = pageHeadings.find(node => text(node) === 'Important Message')?.closest('.panel.notice');
  const overviewPanels = document.getElementById('usc');
  const stepOneHeading = pageHeadings.find(node => /^Step 1:\s*Select Exams/i.test(text(node)));
  const scheduledHeading = pageHeadings.find(node => text(node) === 'Upcoming Exams Scheduled');
  const hiddenBefore = [...new Set([wrapper, scroll, stepTwoHeading, document.getElementById('requirednotice'), stepTwoArea,
    importantMessage, overviewPanels, stepOneHeading, scheduledHeading].filter(Boolean))].map(node => [node, node.style.getPropertyValue('display'), node.style.getPropertyPriority('display')]);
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
    if (rows.some(r => !matchesFilters(r))) {
      summary.append(el('strong', 'Some selected exams are outside the current filters. “Select only” or “Clear selection” removes them.'));
    }
    root.querySelectorAll('input[data-source]').forEach(box => {
      const source = records.find(r => r.box.id === box.dataset.source); box.checked = !!source?.box.checked; box.disabled = !!source?.box.disabled;
    });
    groupsNode.querySelectorAll('article').forEach(card => {
      const group = records.filter(r => card.dataset.group === groupKey(r) && matchesFilters(r));
      const n = group.filter(r => r.box.checked).length;
      card.classList.toggle('selected', n > 0);
      card.querySelector('.badge').textContent = `${n} / ${group.length} selected`;
      const cardUpload = card.querySelector('.card-upload-button');
      if (cardUpload) {
        cardUpload.textContent = `Upload to ${n} selected exam${n === 1 ? '' : 's'}`;
        cardUpload.disabled = n === 0;
      }
      card.querySelectorAll('input[data-section]').forEach(box => {
        const members = group.filter(r => JSON.stringify([r.section, r.crn]) === box.dataset.section);
        const checked = members.filter(r => r.box.checked).length;
        box.checked = members.length > 0 && checked === members.length;
        box.indeterminate = checked > 0 && checked < members.length;
        box.disabled = members.every(r => r.box.disabled);
        box.closest('label').querySelector('small').textContent = `${checked} / ${members.length} selected`;
      });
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
    const visible = records.filter(matchesFilters);
    count.textContent = `${visible.length} exam rows match the filters.`;
    for (const group of groupRows(visible)) {
      const first = group[0]; const card = el('article'); card.dataset.group = groupKey(first);
      const attachmentGroup = records.filter(r => groupKey(r) === groupKey(first) && matchesBaseFilters(r));
      const withFiles = attachmentGroup.filter(r => r.files.length).length;
      const total = attachmentGroup.length;
      const heading = el('div', undefined, 'card-heading');
      const headingText = el('div');
      headingText.append(el('h3', first.course), el('div', `${first.date} · ${first.type}`, 'date'), el('span', '', 'badge'));
      const attachmentCount = el('div', undefined, `attachment-count${withFiles === total ? '' : ' incomplete'}`);
      attachmentCount.setAttribute('aria-label', `${withFiles} of ${total} exam rows have files attached`);
      attachmentCount.append(el('strong', `${withFiles}/${total}`, 'attachment-number'), el('span', `files attached${withFiles === total ? ' ✓' : ''}`, 'attachment-label'));
      if (withFiles < total) attachmentCount.append(el('span', `${total - withFiles} missing`, 'attachment-missing'));
      heading.append(headingText, attachmentCount); card.append(heading);
      const sections = [...new Set(group.map(r => `${r.section} (CRN ${r.crn})`))].sort();
      card.append(el('div', `Sections: ${sections.join(', ')}`, 'section'));
      const fileDescriptions = [...new Set(group.flatMap(r => r.files.map(file => `${file.title || 'Untitled file'}${file.uploaded ? ` — ${file.uploaded}` : ''}`)))];
      fileDescriptions.forEach(description => card.append(el('div', description, 'muted')));
      const choose = button(`Select only these ${group.length}${onlyMissing.checked ? ' missing-file' : ''} exams`, () => selectOnly(group), 'primary');
      choose.disabled = group.every(r => r.box.disabled); card.append(choose);
      const sectionOptions = el('fieldset', undefined, 'section-options');
      sectionOptions.append(el('legend', 'Select / unselect sections'));
      const sectionGroups = new Map();
      for (const r of group) {
        const key = JSON.stringify([r.section, r.crn]);
        if (!sectionGroups.has(key)) sectionGroups.set(key, []);
        sectionGroups.get(key).push(r);
      }
      for (const [key, members] of [...sectionGroups].sort((a,b) => a[1][0].section.localeCompare(b[1][0].section, undefined, { numeric: true }))) {
        const label = el('label'); const check = el('input'); check.type = 'checkbox'; check.dataset.section = key;
        const firstMember = members[0];
        const caption = el('span', `Section ${firstMember.section} · CRN ${firstMember.crn} `);
        caption.append(el('small'));
        const sectionAttachments = attachmentGroup.filter(r => r.section === firstMember.section && r.crn === firstMember.crn);
        const sectionWithFiles = sectionAttachments.filter(r => r.files.length).length;
        caption.append(el('div', `${sectionWithFiles}/${sectionAttachments.length} files attached`, sectionWithFiles === sectionAttachments.length ? 'uploaded' : 'missing'));
        check.addEventListener('change', () => {
          const wanted = check.checked;
          members.forEach(r => setChecked(r, wanted));
          refresh();
        });
        label.append(check, caption); sectionOptions.append(label);
      }
      card.append(sectionOptions);

      const details = el('details'); details.append(el('summary', `Review / adjust ${group.length} exam rows`));
      const list = el('ul');
      for (const r of group) {
        const item = el('li'); const label = el('label'); const check = el('input'); check.type = 'checkbox'; check.dataset.source = r.box.id;
        check.addEventListener('change', () => { setChecked(r, check.checked); refresh(); });
        const description = el('span'); description.append(el('strong', r.name), el('div', `Section ${r.section} · ${r.time}`, 'muted'), el('div', `${r.status} · CRN ${r.crn}`, 'muted'));
        if (r.files.length) r.files.forEach(file => description.append(el('div', `Attached: ${file.title || 'Untitled file'}${file.uploaded ? ` · ${file.uploaded}` : ''}`, 'uploaded')));
        else description.append(el('div', 'No file listed', 'missing'));
        label.append(check, description); item.append(label); list.append(item);
      }
      details.append(list); card.append(details);
      const key = groupKey(first);
      if (!drafts.has(key)) drafts.set(key, { title: '', file: null });
      const draft = drafts.get(key);
      const uploader = el('div', undefined, 'card-uploader');
      const titleLabel = el('label', 'Title or exam file note');
      const titleInput = el('input'); titleInput.type = 'text'; titleInput.maxLength = nativeTitle.maxLength > 0 ? nativeTitle.maxLength : 100;
      titleInput.value = draft.title;
      titleInput.addEventListener('input', () => { draft.title = titleInput.value; });
      titleLabel.append(titleInput);
      const fileLabel = el('label', 'Exam file');
      const fileInput = el('input'); fileInput.type = 'file';
      if (nativeFile.accept) fileInput.accept = nativeFile.accept;
      if (draft.file) {
        try { const transfer = new DataTransfer(); transfer.items.add(draft.file); fileInput.files = transfer.files; } catch { /* Draft filename below stays available. */ }
      }
      const status = el('div', draft.file ? `Chosen: ${draft.file.name}` : '', 'card-upload-status'); status.setAttribute('role', 'status');
      fileInput.addEventListener('change', () => {
        draft.file = fileInput.files[0] || null;
        status.textContent = draft.file ? `Chosen: ${draft.file.name}` : '';
      });
      fileLabel.append(fileInput);
      const cardUpload = button('Upload to selected exams', () => {
        const targets = group.filter(r => r.box.checked);
        if (!targets.length) { status.textContent = 'Select sections or students in this card first.'; return; }
        if (!draft.file) { status.textContent = 'Choose an exam file first.'; fileInput.focus(); return; }
        if (draft.file.size > 30000000) { status.textContent = 'This file exceeds the site’s 30 MB limit.'; return; }
        if (records.some(r => r.box.disabled && r.box.checked && !targets.includes(r))) {
          status.textContent = 'A selected exam outside this card is locked. Use the original table to resolve it before uploading.'; return;
        }
        if (!reviewUpload(targets, draft.file, true)) return;
        try {
          const transfer = new DataTransfer(); transfer.items.add(draft.file); nativeFile.files = transfer.files;
          nativeFile.dispatchEvent(new Event('change', { bubbles: true }));
          if (nativeFile.files?.[0] !== draft.file) {
            // Some browsers wrap File objects; compare metadata as well.
            const actual = nativeFile.files?.[0];
            if (!actual || actual.name !== draft.file.name || actual.size !== draft.file.size || actual.lastModified !== draft.file.lastModified) {
              status.textContent = 'The site did not accept this file. Check its file requirements or use the original upload form.'; return;
            }
          }
        } catch {
          status.textContent = 'This browser could not pass the file to the site. Use the original upload form below.'; return;
        }
        nativeTitle.value = draft.title;
        nativeTitle.dispatchEvent(new Event('input', { bubbles: true }));
        nativeTitle.dispatchEvent(new Event('change', { bubbles: true }));
        selectOnly(targets);
        cardApproval = { targets, file: draft.file };
        status.textContent = 'Upload requested. Check the site’s response after refresh.';
        try { upload.click(); } finally { cardApproval = null; }
      }, 'primary card-upload-button');
      uploader.append(titleLabel, fileLabel, el('div', 'Maximum 30 MB · uploads only this card’s selected sections and students.', 'muted'), status, cardUpload);
      card.append(uploader); groupsNode.append(card);
    }
    if (!visible.length) groupsNode.append(el('p', 'No exams match these filters.'));
    refresh();
  }
  function reviewUpload(rows, file, cardOnly = false) {
    const alreadyAttached = rows.filter(r => r.files.length);
    const warning = alreadyAttached.length ? [
      `WARNING: ${alreadyAttached.length} selected exam row(s) already have files attached.`,
      'Continuing may add another file to those exams. Review the existing attachments before proceeding.',
      ...alreadyAttached.map(r => `${r.name} — ${r.course} / ${r.section} — ${r.date}: ${r.files.map(f => f.title || 'Untitled file').join(', ')}`), ''
    ] : [];
    const lines = [...(cardOnly ? ['Only the selected exams in this card will receive this file.', ''] : []), ...warning, `Upload “${file.name}” to ${rows.length} exam row(s)?`, '', ...describe(rows), '', 'Recipients:',
      ...rows.map(r => `${r.name} — ${r.course} / ${r.section} — ${r.date} — ${r.type} — ${r.time}`), '', 'Continue with the site’s upload?'];
    return window.confirm(lines.join('\n'));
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
    const approved = cardApproval && rows.length === cardApproval.targets.length && rows.every(r => cardApproval.targets.includes(r)) && file.name === cardApproval.file.name && file.size === cardApproval.file.size && file.lastModified === cardApproval.file.lastModified;
    cardApproval = null;
    if (!approved && !reviewUpload(rows, file)) stop();
    // When confirmed, the site's original button and postback handle the upload.
  }, true);
  renderGroups();
  let preferred = 'grouped';
  try { preferred = localStorage.getItem('aim-exam-helper-view') || preferred; } catch { /* no storage needed */ }
  setView(preferred !== 'original');
})();

// Completed Files uses its own grid and native download actions.
(() => {
  'use strict';
  let observer;
  let retryTimer;
  let queued = false;
  function initializeCompleted() {
  if (document.getElementById('aim-completed-helper')) return;
  const text = node => (node?.textContent || '').replace(/\s+/g, ' ').trim();
  const requiredColumns = ['CRN','Subject','Course','Section','Full Name','Type','Exam Date','Time Range','Uploaded On','Download'];
  const normalizeHeader = value => value.replace(/\s+/g, ' ').trim().toLowerCase();
  let table, headers;
  const candidates = [...document.querySelectorAll('table:not(.floatThead-table)')].filter(node =>
    node.id.endsWith('_GVC') || node.querySelector('tbody input[type="checkbox"][id$="_ChkBox"], tbody [aria-label="Authenticate before Downloading"]'));
  // floatThead may move the real header out of the data table while rebuilding it.
  // Inspect all candidate header rows, not just its first (possibly empty) row.
  for (const candidate of candidates) {
    const scope = candidate.closest('.table_wrap') || candidate.parentElement;
    const rows = [...new Set([
      ...candidate.querySelectorAll('thead tr'),
      ...scope.querySelectorAll('.floatThead-table tr'),
      ...document.querySelectorAll('.floatThead-table thead tr')
    ])];
    for (const row of rows) {
      const names = [...row.cells].map(cell => {
        const accessible = cell.querySelector('[aria-label]')?.getAttribute('aria-label');
        return normalizeHeader(text(cell) || accessible || cell.getAttribute('aria-label') || '');
      });
      if (requiredColumns.every(name => names.includes(normalizeHeader(name)))) {
        table = candidate; headers = names; break;
      }
    }
    if (table) break;
  }
  if (!table) return;
  const bulkDownload = document.querySelector('[id$="_PnlDownload_BtnDownload"]') ||
    [...document.querySelectorAll('button,input[type="button"],input[type="submit"]')].find(node =>
      /^(download selected exams)$/i.test(text(node) || node.value || ''));
  const column = name => headers.indexOf(normalizeHeader(name));
  const records = [...table.querySelectorAll('tbody tr')].flatMap((row, index) => {
    if (row.cells.length !== headers.length) return [];
    const nativeBox = row.querySelector('input[type="checkbox"][id$="_ChkBox"]');
    // Before verification AIM omits all checkbox controls. Keep selection local
    // so cards can render, without adding fields to AIM's authenticated form.
    const box = nativeBox || Object.assign(document.createElement('input'), {
      type: 'checkbox', id: `aim-completed-local-${index}`
    });
    const get = name => text(row.cells[column(name)]);
    const download = row.cells[column('Download')]?.querySelector('a,button');
    return [{ box, nativeBox, download, course: `${get('Subject')} ${get('Course')}`, section: get('Section'), crn: get('CRN'),
      name: get('Full Name'), type: get('Type'), date: get('Exam Date'), time: get('Time Range'), uploaded: get('Uploaded On') }];
  });
  if (!records.length || records.some(r => !/^\d{1,2}\/\d{1,2}\/\d{4}$/.test(r.date))) return;
  observer?.disconnect(); clearTimeout(retryTimer);
  document.getElementById('aim-completed-startup-status')?.remove();
  const groupKey = r => JSON.stringify([r.course,r.date,r.type]);
  const sectionKey = r => JSON.stringify([r.section,r.crn]);
  const dateKey = value => { const [m,d,y] = value.split('/'); return `${y}-${m.padStart(2,'0')}-${d.padStart(2,'0')}`; };
  const headings = [...document.querySelectorAll('h2,h3')];
  const authHeading = headings.find(node => /Authenticate to Download Exams/i.test(text(node)));
  const authPanel = authHeading?.closest('.panel');
  const authPending = !!authPanel || records.some(r => !r.nativeBox || /authenticate/i.test(text(r.download)));
  const host = document.createElement('div'); host.id = 'aim-completed-helper';
  const wrapper = table.closest('.table_wrap') || table;
  wrapper.before(host);
  const root = host.attachShadow({mode:'open'});
  const el = (tag,value,cls) => { const node = document.createElement(tag); if (value !== undefined) node.textContent = value; if (cls) node.className = cls; return node; };
  const button = (caption,action,cls) => { const node = el('button',caption,cls); node.type='button'; node.addEventListener('click',action); return node; };
  const style = el('style'); style.textContent = `
    :host{display:block;margin:20px 0;color:#172b3a;font:15px/1.5 system-ui,sans-serif}*{box-sizing:border-box}
    .shell{background:#f5f8fb;border:1px solid #c5d3df;border-radius:12px;padding:20px}h2{font-size:23px;margin:0}h3{font-size:19px;margin:0}
    .bar,.filters,.actions,.student{display:flex;gap:12px;align-items:center;flex-wrap:wrap}.bar{justify-content:space-between}.filters{margin:16px 0}
    button,select{font:inherit;border:1px solid #8194a4;border-radius:6px;padding:9px 12px;background:white;color:#172b3a}button{cursor:pointer}button:hover{background:#e8f1f8}
    button.primary{background:#125784;color:white;border-color:#125784}button:disabled{opacity:.5;cursor:default}button:focus-visible,select:focus-visible,input:focus-visible{outline:3px solid #1672bf;outline-offset:3px}
    .filters input[type=search]{font:inherit;padding:9px 12px;border:1px solid #8194a4;border-radius:6px;width:260px;max-width:100%;background:white;color:#172b3a}
    label{display:flex;gap:8px;align-items:flex-start}.filters label{flex-direction:column;gap:4px}input[type=checkbox]{width:18px;height:18px;flex-shrink:0;margin-top:3px}
    .groups{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,390px),1fr));gap:14px;margin-top:16px}
    article{background:white;border:1px solid #bccbd7;border-radius:8px;padding:16px}article.selected{border:2px solid #125784;padding:15px}
    .card-heading{display:flex;justify-content:space-between;gap:14px;align-items:flex-start}.date{font-size:18px;font-weight:650;margin:4px 0}
    .total{text-align:center;background:#e7f0f7;color:#125784;border-radius:10px;padding:8px 14px}.number{display:block;font-size:40px;line-height:1.05;font-weight:850}.total small{display:block;font-size:12px;font-weight:650;margin-top:5px}
    .badge{font-size:13px;border-radius:20px;background:#e7f0f7;padding:3px 9px;display:inline-block}.muted,small{color:#445c6d;font-size:13px}
    fieldset{border:1px solid #c5d3df;border-radius:6px;margin:12px 0;padding:10px}legend{font-weight:650}fieldset label{padding:6px 0}
    details{margin:14px 0}summary{cursor:pointer}ul{padding:0;list-style:none}li{padding:10px 0;border-top:1px solid #e3e9ef}.student{justify-content:space-between}.student label{flex:1;min-width:180px}
    .download-group{width:100%;margin-top:10px}.status{margin-top:10px;font-size:13px;color:#854b09}.auth{margin:12px 0}.auth.verified{color:#17613b;font-weight:650}[hidden]{display:none!important}
  `; root.append(style);
  const shell = el('section',undefined,'shell'); shell.setAttribute('aria-label','Completed exam downloads');root.append(shell);
  let enhanced = true;
  const top = el('div',undefined,'bar'); const toggle=button('Show original table',()=>setView(!enhanced));
  top.append(el('h2','Completed exam downloads'),toggle);shell.append(top);
  if (authPanel) {
    shell.append(button('Verify email to download',()=>{
      authPanel.scrollIntoView({behavior:'smooth',block:'center'});
      authPanel.querySelector('input:not([type=hidden]),button,a')?.focus({preventScroll:true});
    }));
  } else if (headings.some(node=>text(node)==='Two Factor Successfully Authenticated')) {
    shell.append(el('div','Email verification confirmed by the site ✓','auth verified'));
  }
  const content=el('div');shell.append(content);
  const filters=el('div',undefined,'filters');content.append(filters);
  const normalizeSearch=value=>value.normalize('NFKD').replace(/\p{M}/gu,'').toLowerCase().replace(/[^\p{L}\p{N}]/gu,'');
  let searchTerms=[];
  const searchLabel=el('label','Search course or student');const searchInput=el('input');searchInput.type='search';searchInput.placeholder='CS2050 or student name';
  searchInput.addEventListener('input',()=>{searchTerms=searchInput.value.trim().split(/\s+/).map(normalizeSearch).filter(Boolean);render();});
  searchLabel.append(searchInput);filters.append(searchLabel);
  const selects={};
  for (const [key,label] of [['course','Course'],['date','Exam date'],['type','Exam type'],['section','Section']]) {
    const wrap=el('label',label);const select=el('select');select.append(new Option(`All ${label.toLowerCase()}s`,''));
    [...new Set(records.map(r=>r[key]))].sort((a,b)=>key==='date'?dateKey(b).localeCompare(dateKey(a)):a.localeCompare(b,undefined,{numeric:true})).forEach(value=>select.append(new Option(value,value)));
    selects[key]=select;select.addEventListener('change',render);wrap.append(select);filters.append(wrap);
  }
  const matches=r=>searchTerms.every(term=>normalizeSearch(`${r.course} ${r.name}`).includes(term))&&Object.entries(selects).every(([key,select])=>!select.value||r[key]===select.value);
  const status=el('div','','status');status.setAttribute('role','status');
  content.append(button('Clear selection',()=>{records.forEach(r=>setChecked(r,false));refresh();}),status);
  const groupsNode=el('div',undefined,'groups');content.append(groupsNode);
  const scroll=host.previousElementSibling?.matches('.doubleScroll-scroll-wrapper')?host.previousElementSibling:null;
  const notice=headings.find(node=>text(node)==='Important Message')?.closest('.panel.notice');
  const nativeTools=bulkDownload?.closest('.panel.tools');
  const hiddenBefore=[...new Set([wrapper,scroll,notice,nativeTools].filter(Boolean))].map(node=>[node,node.style.getPropertyValue('display'),node.style.getPropertyPriority('display')]);
  function setView(value) {
    enhanced=value;content.hidden=!value;
    hiddenBefore.forEach(([node,display,priority])=>{if(value)node.style.setProperty('display','none','important');else if(display)node.style.setProperty('display',display,priority);else node.style.removeProperty('display');});
    toggle.textContent=value?'Show original table':'Show grouped view';
    try{localStorage.setItem('aim-completed-helper-view',value?'grouped':'original');}catch{}
    refresh();if(!value)window.dispatchEvent(new Event('resize'));
  }
  function setChecked(r,value){if(r.box.checked!==value&&!r.box.disabled)r.box.click();}
  function visibleGroup(card){return records.filter(r=>groupKey(r)===card.dataset.group&&matches(r));}
  function refresh(){
    const hidden=records.filter(r=>r.box.checked&&!matches(r)).length;
    status.textContent=hidden?`${hidden} selected exam(s) are outside the filters. Each card downloads only its own visible selections.`:'';
    root.querySelectorAll('input[data-source]').forEach(box=>{const r=records.find(r=>r.box.id===box.dataset.source);box.checked=r.box.checked;box.disabled=r.box.disabled;});
    groupsNode.querySelectorAll('article').forEach(card=>{
      const group=visibleGroup(card);const n=group.filter(r=>r.box.checked).length;
      card.classList.toggle('selected',n>0);card.querySelector('.badge').textContent=`${n} / ${group.length} selected`;
      const download=card.querySelector('.download-group');
      download.textContent=authPending?'Complete email verification above':n>10?'Select up to 10 exams':`Download ${n} selected exam${n===1?'':'s'}`;
      download.disabled=authPending||!bulkDownload||n===0||n>10;
      card.querySelectorAll('input[data-section]').forEach(box=>{
        const members=group.filter(r=>sectionKey(r)===box.dataset.section);const n=members.filter(r=>r.box.checked).length;
        box.checked=!!members.length&&n===members.length;box.indeterminate=n>0&&n<members.length;box.disabled=members.every(r=>r.box.disabled);
        box.closest('label').querySelector('small').textContent=`${n}/${members.length} selected`;
      });
    });
  }
  function downloadRows(rows,cardStatus){
    if(authPending){cardStatus.textContent='Complete the site’s email verification above, then return to this page.';return;}
    if(!rows.length||rows.length>10||!bulkDownload)return;
    if(records.some(r=>r.box.disabled&&r.box.checked&&!rows.includes(r))){cardStatus.textContent='A selected exam outside this card is locked. Resolve it in the original table first.';return;}
    records.forEach(r=>setChecked(r,rows.includes(r)));refresh();
    cardStatus.textContent='Download requested. Complete email verification if the site prompts you.';
    bulkDownload.click(); // AIM handles authentication, authorization, and the actual download.
  }
  function render(){
    groupsNode.replaceChildren();const groups=new Map();
    records.filter(matches).forEach(r=>{const key=groupKey(r);if(!groups.has(key))groups.set(key,[]);groups.get(key).push(r);});
    for(const [key,group] of [...groups].sort((a,b)=>dateKey(b[1][0].date).localeCompare(dateKey(a[1][0].date))||a[1][0].course.localeCompare(b[1][0].course))){
      const first=group[0];const card=el('article');card.dataset.group=key;
      const heading=el('div',undefined,'card-heading');const title=el('div');title.append(el('h3',first.course),el('div',`${first.date} · ${first.type}`,'date'),el('span','','badge'));
      const total=el('div',undefined,'total');total.append(el('strong',String(group.length),'number'),el('small','completed exams'));heading.append(title,total);card.append(heading);
      card.append(button('Select all in this card',()=>{records.forEach(r=>setChecked(r,group.includes(r)));refresh();}));
      const sections=el('fieldset');sections.append(el('legend','Select / unselect sections'));
      const sectionGroups=new Map();group.forEach(r=>{const key=sectionKey(r);if(!sectionGroups.has(key))sectionGroups.set(key,[]);sectionGroups.get(key).push(r);});
      for(const [section,members] of [...sectionGroups].sort((a,b)=>a[1][0].section.localeCompare(b[1][0].section))){
        const label=el('label');const check=el('input');check.type='checkbox';check.dataset.section=section;
        check.addEventListener('change',()=>{const wanted=check.checked;members.forEach(r=>setChecked(r,wanted));refresh();});
        const caption=el('span',`Section ${members[0].section} · CRN ${members[0].crn} `);caption.append(el('small'));label.append(check,caption);sections.append(label);
      }
      card.append(sections);
      const details=el('details');details.append(el('summary',`Students and individual downloads (${group.length})`));const list=el('ul');
      const cardStatus=el('div','','status');cardStatus.setAttribute('role','status');
      for(const r of group){
        const item=el('li',undefined,'student');const label=el('label');const check=el('input');check.type='checkbox';check.dataset.source=r.box.id;
        check.addEventListener('change',()=>{setChecked(r,check.checked);refresh();});
        const caption=el('span');caption.append(el('strong',r.name),el('div',`Section ${r.section} · ${r.time}`,'muted'),el('div',`Uploaded: ${r.uploaded}`,'muted'));label.append(check,caption);
        const download=button('Download',()=>{if(authPending)return;cardStatus.textContent=`Download requested for ${r.name}.`;r.download?.click();});
        download.setAttribute('aria-label',`Download exam for ${r.name}`);download.disabled=authPending||!r.download;
        item.append(label,download);list.append(item);
      }
      details.append(list);card.append(details,el('div','Up to 10 exams per bulk download.','muted'),button('Download selected exams',()=>downloadRows(group.filter(r=>r.box.checked),cardStatus),'primary download-group'),cardStatus);groupsNode.append(card);
    }
    if(!groups.size)groupsNode.append(el('p','No completed exams match these filters.'));
    refresh();
  }
  document.addEventListener('change',event=>{if(event.target.matches?.('input[type=checkbox]'))refresh();});
  document.addEventListener('click',event=>{if(event.target.closest?.('.gv_cbl_sa'))setTimeout(refresh,0);});
  render();let preference='grouped';try{preference=localStorage.getItem('aim-completed-helper-view')||preference;}catch{}
  setView(preference!=='original');
  }
  function attempt() {
    if (document.getElementById('aim-completed-helper')) { observer?.disconnect(); return; }
    initializeCompleted();
  }
  attempt();
  if (!document.getElementById('aim-completed-helper')) {
    observer = new MutationObserver(() => {
      if (queued) return;
      queued = true;
      setTimeout(() => { queued = false; attempt(); }, 50);
    });
    observer.observe(document.documentElement, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['aria-label'] });
    retryTimer = setTimeout(() => {
      attempt();
      const completedPage = /completed files/i.test(document.title) ||
        /[?&]Step=Completed(?:&|$)/i.test(document.querySelector('form')?.getAttribute('action') || '');
      const dataTable = document.querySelector('table[id$="_GVC"]');
      if (completedPage && dataTable?.querySelector('tbody tr td') && !document.getElementById('aim-completed-helper')) {
        const message = document.createElement('div'); message.id = 'aim-completed-startup-status';
        message.setAttribute('role', 'status');
        message.style.cssText = 'padding:14px;margin:16px 0;border:1px solid #8194a4;background:#fff5e5;color:#172b3a;font:15px/1.5 system-ui';
        message.textContent = 'Exam helper 3.1.2 is running, but could not read the Completed Files columns. The original table is still available. Please copy the refreshed page HTML so the layout can be checked.';
        (dataTable.closest('.table_wrap') || dataTable).before(message);
      }
    }, 4000);
  }
})();

// AIM's confirmation button is type="button", so Enter needs an explicit bridge.
(() => {
  'use strict';
  if (document.documentElement.hasAttribute('data-aim-code-enter-ready')) return;
  document.documentElement.setAttribute('data-aim-code-enter-ready', 'true');
  document.addEventListener('keydown', event => {
    if (event.key !== 'Enter' || event.isComposing || event.ctrlKey || event.altKey || event.metaKey) return;
    const input = event.target;
    if (!input.matches?.('input[id$="_GForm_TxtBoxConfirm_TxtBoxInput"]')) return;
    const scope = input.closest('[id$="_GForm"]') || input.form;
    const confirm = scope?.querySelector('button[id$="_GForm_BtnConfirm"]');
    if (!confirm) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    if (!event.repeat && !confirm.disabled && confirm.getAttribute('aria-disabled') !== 'true') confirm.click();
  }, true);
})();
