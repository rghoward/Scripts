// ==UserScript==
// @name         Canvas Team + Individual Grader
// @namespace    https://gatech.instructure.com/
// @version      1.3.1
// @description  Grade a team together with shared feedback, individual points, and individual comments.
// @match        https://gatech.instructure.com/courses/*/assignments/*
// @match        https://gatech.instructure.com/courses/*/gradebook/speed_grader*
// @run-at       document-idle
// @grant        none
// ==/UserScript==

(() => {
  'use strict';

  const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const round = value => Math.round((value + Number.EPSILON) * 10000) / 10000;
  function number(value, label) {
    if (!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(String(value).trim())) throw new Error(`${label}: enter a number in points.`);
    const result = Number(value);
    if (!Number.isFinite(result)) throw new Error(`${label}: enter a finite number.`);
    return result;
  }
  function eligible(assignment) {
    if (!assignment.group_category_id || assignment.grade_group_students_individually !== true) {
      throw new Error('This assignment must be a group assignment with “Assign grades to each student individually” enabled. Change that in Canvas assignment settings first.');
    }
    if (assignment.anonymous_grading || assignment.moderated_grading) throw new Error('Use Canvas’s native grading workflow for anonymous or moderated assignments.');
    if (!['points', 'percent', 'letter_grade', 'gpa_scale'].includes(assignment.grading_type)) throw new Error('This overlay requires an assignment that accepts numeric points.');
  }
  function fingerprint(submission) {
    return JSON.stringify([submission.user_id, submission.score, submission.grade, submission.excused,
      submission.attempt, submission.submitted_at, submission.graded_at, submission.workflow_state,
      submission.late_policy_status, submission.points_deducted, submission.assignment_visible,
      (submission.submission_comments || []).map(c => [c.id, c.edited_at, c.comment])]);
  }
  function makePlan(draft, members, submissions, pointsPossible) {
    const plan = [];
    for (const user of members) {
      const id = String(user.id), row = draft.rows[id], sub = submissions.get(id);
      if (!row?.selected || !sub || sub.excused || sub.assignment_visible === false) continue;
      const name = user.display_name || user.name || `Student ${id}`;
      let score = null;
      if (draft.team.trim()) {
        const teamMax = number(draft.teamMax, 'Team portion maximum');
        if (teamMax < 0 || teamMax > pointsPossible) throw new Error('The team maximum must be between 0 and the assignment total.');
        const teamScore = number(draft.team, 'Team score');
        if (teamScore < 0 || teamScore > teamMax) throw new Error('The team score must be between 0 and its maximum.');
        const individual = row.points.trim() ? number(row.points, name) : 0;
        const individualMax = round(pointsPossible - teamMax);
        if (individual < 0 || individual > individualMax) throw new Error(`${name}: individual points must be between 0 and ${individualMax}.`);
        score = round(teamScore + individual);
      } else if (row.points.trim()) {
        throw new Error('Enter the team score first (0 is allowed). Leave all score fields blank for feedback only.');
      }
      const parts = [];
      if (score !== null && draft.includeBreakdown !== false) {
        parts.push(`Score breakdown\nTeam: ${number(draft.team, 'Team')}/${number(draft.teamMax, 'Team maximum')} · Individual: ${row.points.trim() ? number(row.points, name) : 0}/${round(pointsPossible - number(draft.teamMax, 'Team maximum'))} · Total: ${score}/${pointsPossible}`);
      }
      if (draft.shared.trim()) parts.push(`Team feedback\n${draft.shared.trim()}`);
      if (row.comment.trim()) parts.push(`Individual feedback\n${row.comment.trim()}`);
      const comment = parts.join('\n\n');
      if (score !== null || comment) plan.push({ id, name, score, comment, before: fingerprint(sub), current: sub.score });
    }
    if (!plan.length) throw new Error('Enter a score or feedback for at least one selected student.');
    return plan;
  }
  function payload(item) {
    const body = new URLSearchParams();
    if (item.score !== null) {
      body.set('submission[posted_grade]', String(item.score));
      body.set('prefer_points_over_scheme', 'true');
    }
    if (item.comment) {
      body.set('comment[text_comment]', item.comment);
      body.set('comment[group_comment]', 'false');
    }
    return body;
  }
  function safeURL(value, origin) {
    try { const url = new URL(value, origin); return ['https:', 'http:'].includes(url.protocol) ? url.href : ''; }
    catch { return ''; }
  }
  function hasContent(value) {
    return !!(value && (value.team?.trim() || value.shared?.trim() || Object.values(value.rows || {}).some(row => row.points?.trim() || row.comment?.trim())));
  }
  function canEditComment(comment, userId) {
    return !!userId && /^\d+$/.test(String(comment.id)) && typeof comment.comment === 'string'
      && String(comment.author_id ?? comment.author?.id) === String(userId);
  }
  function commentVersion(comment) {
    return JSON.stringify([String(comment.id), String(comment.author_id ?? comment.author?.id), comment.comment, comment.edited_at || null]);
  }
  // Export the grading rules for local regression tests; Tampermonkey runs the browser branch.
  if (typeof module !== 'undefined' && module.exports && typeof document === 'undefined') {
    module.exports = { number, eligible, fingerprint, makePlan, payload, safeURL, hasContent, canEditComment, commentVersion }; return;
  }

  const courseId = location.pathname.match(/^\/courses\/(\d+)/)?.[1];
  const assignmentId = location.pathname.match(/^\/courses\/\d+\/assignments\/(\d+)(?:\/|$)/)?.[1]
    || (/\/gradebook\/speed_grader\/?$/.test(location.pathname) ? new URLSearchParams(location.search).get('assignment_id') : null);
  if (!courseId || !/^\d+$/.test(assignmentId || '') || document.getElementById('ctig-launch')) return;
  const base = `/api/v1/courses/${courseId}/assignments/${assignmentId}`;
  const key = `ctig:v2:${location.host}:${courseId}:${assignmentId}`;
  let assignment, groups = [], students = [], submissions = new Map(), members = [], draft, plan;
  let currentGroup = '', busy = false, uncertain = false, loaded = false, changed = false;
  let currentUserId = '', editingComment = null, commentEditUnsaved = false;
  const commentEditMemory = new Map();
  const historyKey = `${key}:history`, snippetKey = `ctig:snippets:v1:${location.host}`;
  const snapshotTimes = new Map();
  let drafts = {}, storageWarning = '', snippetList = [];
  try { const saved = JSON.parse(localStorage.getItem(snippetKey) || '[]'); if (Array.isArray(saved)) snippetList = saved.filter(s => typeof s.id === 'string' && typeof s.title === 'string' && typeof s.text === 'string'); } catch { /* The library remains usable in memory. */ }
  try {
    const saved = localStorage.getItem(key);
    const legacy = saved === null ? sessionStorage.getItem(key) : null;
    drafts = JSON.parse(saved || legacy || '{}');
    if (legacy) { localStorage.setItem(key, legacy); sessionStorage.removeItem(key); }
  } catch { storageWarning = 'Draft storage unavailable; keep this tab open.'; }
  if (!drafts || typeof drafts !== 'object' || Array.isArray(drafts)) drafts = {};
  const launch = document.createElement('button');
  launch.id = 'ctig-launch'; launch.textContent = 'Team + individual grading'; launch.type = 'button';
  launch.style.cssText = 'position:fixed;right:20px;bottom:24px;z-index:2147483000;background:#174c66;color:white;border:2px solid white;border-radius:10px;padding:12px 18px;font:600 14px system-ui;box-shadow:0 4px 18px #0003;cursor:pointer';
  document.body.append(launch);
  const host = document.createElement('div');
  host.style.cssText = 'position:fixed;inset:0;z-index:2147483001;display:none';
  document.body.append(host);
  const root = host.attachShadow({ mode: 'open' });
  // Canvas sees a shadow-root input as the host div and can mistake typing for
  // SpeedGrader shortcuts. Keep key events inside the overlay while preserving
  // native typing, editing shortcuts, and the overlay's own keyboard handlers.
  for (const type of ['keydown', 'keypress', 'keyup']) {
    root.addEventListener(type, event => event.stopPropagation());
  }
  root.innerHTML = `<style>
    :host{font:14px/1.5 system-ui,sans-serif;color:#213547}*{box-sizing:border-box}.backdrop{position:absolute;inset:0;background:#10233188;display:flex;align-items:center;justify-content:center;padding:24px}
    .panel{background:#fff;width:min(1140px,100%);max-height:94vh;border-radius:16px;box-shadow:0 20px 90px #0005;display:flex;flex-direction:column;overflow:hidden}header{cursor:move;touch-action:none;user-select:none}header,footer{padding:18px 24px;background:#f5f8fa;display:flex;gap:14px;align-items:center;justify-content:space-between}h2{font-size:20px;margin:0}p{margin:5px 0 12px}.muted{color:#526575;font-size:13px}main{padding:20px 24px;overflow:auto}label{display:block;font-weight:600}select,input,textarea{font:inherit;border:1px solid #8d9fac;border-radius:6px;padding:8px;background:#fff;color:#213547;width:100%}textarea{min-height:90px;resize:vertical}button,.link{font:600 14px system-ui;border:1px solid #8d9fac;border-radius:7px;padding:9px 13px;background:#fff;color:#213547;cursor:pointer}button:disabled{opacity:.5;cursor:default}.primary{background:#174c66;color:#fff;border-color:#174c66}.toolbar{display:flex;gap:12px;align-items:end;flex-wrap:wrap;margin-bottom:18px}.toolbar label{flex:1;min-width:170px}.team{display:grid;grid-template-columns:220px 1fr;gap:18px;border:1px solid #d5e1e7;background:#f8fbfc;border-radius:10px;padding:18px;margin-bottom:18px}.tablewrap{overflow:auto}table{width:100%;border-collapse:collapse}th,td{text-align:left;padding:10px 8px;border-bottom:1px solid #dce5eb;vertical-align:top}th{font-size:12px;color:#526575;background:#f5f8fa}td input[type=checkbox]{width:18px;height:18px}td input[type=text]{min-width:90px;max-width:140px}td textarea{min-width:220px;min-height:70px}.score{font-weight:700;white-space:nowrap}a{color:#156187}pre{white-space:pre-wrap;overflow-wrap:anywhere;font:13px/1.5 system-ui;margin:8px 0}.notice{padding:12px;background:#eaf3f8;border-radius:7px;margin:12px 0}.error{background:#fff0ed;color:#9a2c22}.ok{background:#edf8ef;color:#216231}[hidden]{display:none!important}:focus-visible{outline:3px solid #147cb0;outline-offset:2px}.preview{border:2px solid #174c66;border-radius:10px;padding:16px;margin-top:18px}.preview details{border-bottom:1px solid #dce5eb;padding:8px 0}footer{flex-wrap:wrap}#status{margin:0;flex:1}#body:empty{display:none}@media(max-width:700px){.backdrop{padding:6px}.team{grid-template-columns:1fr}main,header,footer{padding:14px}.panel{max-height:98vh}}
    .tools{display:flex;gap:10px;align-items:end;flex-wrap:wrap;margin:14px 0}.tools label{flex:1;min-width:150px}.tools input[type=checkbox]{width:auto}.extras{border:1px solid #d5e1e7;border-radius:9px;margin:12px 0;padding:12px}.extras>summary{font-weight:650;cursor:pointer}.extras>div{margin-top:12px}.progress-grid{display:flex;flex-wrap:wrap;gap:7px;max-height:180px;overflow:auto}.progress-grid button{font-weight:400;text-align:left}.progress-grid button[aria-current=true]{outline:2px solid #174c66}.badge{display:inline-block;border-radius:20px;background:#eaf1f5;padding:2px 7px;font-size:12px}.badge[data-state=saved]{background:#dcf1df}.badge[data-state=ready]{background:#dcecf9}.badge[data-state=attention]{background:#ffe4d9}.submission-frame{width:100%;height:380px;border:1px solid #d5e1e7;border-radius:6px;background:white}.submission-image{max-width:100%;max-height:500px;object-fit:contain}.checkline{display:flex;gap:8px;align-items:center;font-weight:400}.checkline input{width:auto}#history-preview{max-height:180px;overflow:auto}
  </style><div class="backdrop"><section class="panel" role="dialog" aria-modal="true" aria-labelledby="title" tabindex="-1"><header><div><h2 id="title">Team + individual grading</h2><div id="assignment" class="muted">Checking Canvas assignment…</div></div><button id="close">Close</button></header><main><div id="body"></div><section id="comment-editor" class="preview" hidden aria-labelledby="comment-editor-title"></section><div id="preview" hidden></div></main><footer><div id="status" role="status" aria-live="polite">Loading…</div><div id="draft-status" class="muted" role="status" aria-live="polite"></div><button id="save-draft" disabled>Save draft</button><button id="review" class="primary" disabled>Review team grades</button></footer></section></div>`;
  const $ = selector => root.querySelector(selector);
  const status = (text, type = '') => { $('#status').textContent = text; $('#status').className = type; };
  function persist() {
    if (currentGroup && draft) { drafts[currentGroup] = draft; drafts._teamMax = draft.teamMax; }
    try {
      // Preserve drafts for other teams edited in another tab.
      let latest = JSON.parse(localStorage.getItem(key) || '{}');
      if (!latest || typeof latest !== 'object' || Array.isArray(latest)) latest = {};
      if (currentGroup) {
        if (draft) latest[currentGroup] = draft;
        else delete latest[currentGroup];
      }
      if (drafts._teamMax !== undefined) latest._teamMax = drafts._teamMax;
      if (currentGroup && drafts._progress?.[currentGroup]) {
        latest._progress = { ...(latest._progress || {}), [currentGroup]: drafts._progress[currentGroup] };
      }
      localStorage.setItem(key, JSON.stringify(latest));
      drafts = latest; changed = false; storageWarning = ''; refreshProgress();
      $('#draft-status').textContent = draft ? `Draft saved on this browser at ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}` : '';
      return true;
    } catch {
      storageWarning = 'Draft could not be saved. Keep this tab open.';
      $('#draft-status').textContent = storageWarning;
      changed = true; return false;
    }
  }
  async function request(path, body) {
    const url = new URL(path, location.origin);
    if (url.origin !== location.origin || !url.pathname.startsWith('/api/v1/')) throw new Error('Refusing an unexpected Canvas API URL.');
    const headers = { Accept: 'application/json' };
    if (body) {
      const cookie = document.cookie.split(';').map(c => c.trim()).find(c => c.startsWith('_csrf_token='));
      if (!cookie) throw new Error('Canvas session token is missing. Reload Canvas and sign in again.');
      headers['X-CSRF-Token'] = decodeURIComponent(cookie.slice('_csrf_token='.length));
      headers['Content-Type'] = 'application/x-www-form-urlencoded;charset=UTF-8';
    }
    const response = await fetch(url.href, { method: body ? 'PUT' : 'GET', credentials: 'same-origin', headers, body });
    if (!response.ok) throw new Error(`Canvas returned ${response.status}. ${response.status === 403 ? 'Check your grading permissions.' : 'Check your Canvas session and try reloading.'}`);
    if (response.redirected || !(response.headers.get('content-type') || '').includes('application/json')) throw new Error('Canvas did not return JSON. Sign in again and reload.');
    return { data: await response.json(), link: response.headers.get('link') || '' };
  }
  async function pages(path) {
    let next = path; const result = [], seen = new Set();
    while (next) {
      if (seen.has(next)) throw new Error('Canvas returned a repeated pagination link.');
      seen.add(next);
      const { data, link } = await request(next);
      if (!Array.isArray(data)) throw new Error('Canvas returned an unexpected list response.');
      result.push(...data);
      next = link.split(',').map(p => p.match(/<([^>]+)>;\s*rel="next"/)).find(Boolean)?.[1];
    }
    return result;
  }
  function name(user) { return user.display_name || user.name || `Student ${user.id}`; }
  function subPath(id) { return `${base}/submissions/${id}?include[]=submission_comments&include[]=visibility&include[]=group`; }
  function currentScore(sub) { return sub.excused ? 'Excused' : sub.score == null ? 'Ungraded' : `${sub.score}${sub.points_deducted ? ` (late deduction: ${sub.points_deducted})` : ''}`; }
  function newDraft() {
    return { includeBreakdown: true, team: '', teamMax: typeof drafts._teamMax === 'string' ? drafts._teamMax : '', shared: '', rows: Object.fromEntries(members.map(u => [String(u.id), { selected: !submissions.get(String(u.id))?.excused, points: '', comment: '' }])) };
  }
  function setProgress(state, extra = {}) {
    if (!currentGroup) return;
    drafts._progress ||= {};
    drafts._progress[currentGroup] = { state, at: new Date().toISOString(), ...extra };
  }
  function groupState(id) {
    const saved = drafts._progress?.[String(id)];
    return saved || { state: hasContent(drafts[String(id)]) ? 'draft' : 'untouched' };
  }
  function progressLabel(id) {
    const record = groupState(id);
    const labels = { untouched: 'Untouched', draft: 'Draft', ready: 'Ready', saved: 'Saved to Canvas', partial: 'Partially saved', attention: 'Needs review' };
    return `${labels[record.state] || 'Draft'}${record.count !== undefined ? ` (${record.count}${record.total !== undefined ? `/${record.total}` : ''})` : ''}`;
  }
  function refreshProgress() {
    if (!$('#groups')) return;
    for (const group of groups) {
      const option = [...$('#groups').options].find(o => o.value === String(group.id));
      if (option) option.textContent = `${group.name} — ${progressLabel(group.id)}`;
    }
    const counts = groups.reduce((all, group) => { const state = groupState(group.id).state; all[state] = (all[state] || 0) + 1; return all; }, {});
    $('#progress-summary').textContent = `Team progress: ${counts.saved || 0}/${groups.length} saved · ${counts.ready || 0} ready · ${counts.draft || 0} drafts${counts.partial ? ` · ${counts.partial} partial` : ''}${counts.attention ? ` · ${counts.attention} need review` : ''}`;
    $('#progress-list').innerHTML = groups.map(group => `<button type="button" data-group-id="${esc(group.id)}" aria-current="${String(group.id) === currentGroup}">${esc(group.name)} <span class="badge" data-state="${esc(groupState(group.id).state)}">${esc(progressLabel(group.id))}</span></button>`).join('');
    root.querySelectorAll('[data-group-id]').forEach(button => { button.disabled = busy; });
  }
  function nextUnfinished() {
    if (busy) return;
    const index = groups.findIndex(g => String(g.id) === currentGroup);
    for (let step = 1; step <= groups.length; step++) {
      const group = groups[(index + step + groups.length) % groups.length];
      if (groupState(group.id).state !== 'saved') { invalidate(); loadGroup(String(group.id)); return; }
    }
    status('All teams have been saved to Canvas through this overlay.', 'ok');
  }
  function readHistory() {
    const history = JSON.parse(localStorage.getItem(historyKey) || '{}');
    return history && typeof history === 'object' && !Array.isArray(history) ? history : {};
  }
  function rememberDraft(reason, force = false) {
    if (!draft || !currentGroup) return;
    const now = Date.now();
    if (!force && now - (snapshotTimes.get(currentGroup) || 0) < 30000) return;
    try {
      const history = readHistory();
      const entries = Array.isArray(history[currentGroup]) ? history[currentGroup] : [];
      if (JSON.stringify(entries.at(-1)?.draft) !== JSON.stringify(draft)) {
        entries.push({ id: `${now}-${Math.random().toString(36).slice(2)}`, at: new Date(now).toISOString(), reason, draft: JSON.parse(JSON.stringify(draft)) });
        history[currentGroup] = entries.slice(-30);
        localStorage.setItem(historyKey, JSON.stringify(history));
      }
      snapshotTimes.set(currentGroup, now);
      renderHistory();
    } catch { status('Draft history could not be saved. The current draft is still available.', 'error'); }
  }
  function renderHistory() {
    if (!$('#history-select')) return;
    const previous = $('#history-select').value;
    try {
      const entries = readHistory()[currentGroup] || [];
      $('#history-select').replaceChildren(new Option('Choose an earlier draft…', ''), ...[...entries].reverse().map(entry => new Option(`${new Date(entry.at).toLocaleString()} — ${entry.reason}`, entry.id)));
      if (entries.some(e => e.id === previous)) $('#history-select').value = previous;
      $('#history-count').textContent = `(${entries.length})`;
    } catch { $('#history-count').textContent = '(unavailable)'; }
  }
  function historyEntry() {
    try { return (readHistory()[currentGroup] || []).find(e => e.id === $('#history-select')?.value); }
    catch { return null; }
  }
  function showHistory() {
    const entry = historyEntry();
    if (!entry) { $('#history-preview').textContent = ''; return; }
    const value = entry.draft;
    $('#history-preview').textContent = `Team: ${value.team || '—'}/${value.teamMax || '—'}\n${value.shared || '(No shared feedback)'}\n\n${members.map(u => { const row = value.rows?.[String(u.id)]; return `${name(u)}: ${row?.points || '—'} individual points\n${row?.comment || '(No individual feedback)'}`; }).join('\n\n')}`;
  }
  function restoreHistory() {
    if (busy || uncertain || !draft) return;
    const entry = historyEntry();
    if (!entry?.draft?.rows) return;
    rememberDraft('Before restoring an earlier draft', true);
    const previous = JSON.parse(JSON.stringify(entry.draft)), fresh = newDraft();
    for (const field of ['team', 'teamMax', 'shared']) if (typeof previous[field] === 'string') fresh[field] = previous[field];
    fresh.includeBreakdown = previous.includeBreakdown !== false;
    for (const user of members) {
      const id = String(user.id), row = previous.rows[id], sub = submissions.get(id);
      if (row && typeof row.points === 'string' && typeof row.comment === 'string') fresh.rows[id] = { ...row, selected: !!row.selected && !sub.excused && sub.assignment_visible !== false };
    }
    draft = fresh; setProgress('draft'); changed = true; persist(); render(); refreshProgress();
    status('Earlier draft restored locally. It may contain feedback already sent to Canvas; inspect current comments before sending again.', 'ok');
  }
  function renderSnippetOptions(selected = '') {
    if (!$('#snippet-select')) return;
    $('#snippet-select').replaceChildren(new Option('New snippet…', ''), ...snippetList.map(snippet => new Option(snippet.title, snippet.id)));
    $('#snippet-select').value = selected;
  }
  function editSnippet() {
    const snippet = snippetList.find(s => s.id === $('#snippet-select').value);
    $('#snippet-title').value = snippet?.title || '';
    $('#snippet-text').value = snippet?.text || '';
  }
  function storeSnippet(remove = false) {
    const id = $('#snippet-select').value;
    try {
      const latest = JSON.parse(localStorage.getItem(snippetKey) || '[]');
      const list = Array.isArray(latest) ? latest.filter(s => typeof s.id === 'string' && typeof s.title === 'string' && typeof s.text === 'string') : [];
      if (remove && !id) return;
      const title = $('#snippet-title').value.trim(), text = $('#snippet-text').value.trim();
      if (!remove && (!title || !text)) throw new Error('Enter a snippet name and feedback text.');
      const savedId = id || `${Date.now()}-${Math.random().toString(36).slice(2)}`;
      const updated = list.filter(s => s.id !== savedId);
      if (!remove) updated.push({ id: savedId, title, text });
      localStorage.setItem(snippetKey, JSON.stringify(updated)); snippetList = updated;
      renderSnippetOptions(remove ? '' : savedId); editSnippet();
      status(remove ? 'Snippet deleted.' : 'Snippet saved for use across assignments in this browser.', 'ok');
    } catch (error) { status(error.message, 'error'); }
  }
  function insertSnippet() {
    if (!draft || busy || uncertain) return;
    const text = $('#snippet-text').value.trim(), target = $('#snippet-target').value;
    if (!text) { status('Choose or write a snippet first.', 'error'); return; }
    let textarea;
    if (target === 'shared') textarea = $('#shared');
    else textarea = root.querySelector(`[data-user="${target}"] [data-field="comment"]`);
    if (!textarea || textarea.disabled) { status('Choose a student who is not excused or unassigned.', 'error'); return; }
    rememberDraft('Before inserting a snippet', true);
    const separator = textarea.value && !textarea.value.endsWith('\n') ? '\n\n' : '';
    textarea.value += separator + text;
    textarea.dispatchEvent(new Event('input', { bubbles: true })); textarea.focus();
    rememberDraft('Inserted feedback snippet', true);
  }
  function applyIndividualPoints() {
    if (!draft || busy || uncertain) return;
    try {
      const maximum = round(assignment.points_possible - number(draft.teamMax, 'Team maximum'));
      const value = number($('#default-points').value, 'Starting individual score');
      if (maximum < 0 || maximum > assignment.points_possible || value < 0 || value > maximum) throw new Error(`Enter an individual score between 0 and ${maximum}.`);
      rememberDraft('Before setting individual scores', true);
      let count = 0;
      for (const user of members) {
        const id = String(user.id), sub = submissions.get(id), row = draft.rows[id];
        if (!row.selected || sub.excused || sub.assignment_visible === false) continue;
        row.points = String(value); root.querySelector(`[data-user="${id}"] [data-field="points"]`).value = String(value); count++;
      }
      invalidate(); setProgress('draft'); persist(); totals(); rememberDraft('Set starting individual scores', true);
      status(`Set individual points to ${value} for ${count} selected students. Adjust exceptions before reviewing.`, 'ok');
    } catch (error) { status(error.message, 'error'); }
  }
  function renderTools() {
    const tools = document.createElement('div'); tools.id = 'grading-tools';
    tools.innerHTML = `<div class="tools"><label>Starting individual score<input id="default-points" type="text" inputmode="decimal" placeholder="e.g. 20"></label><button id="apply-points" type="button">Set selected students’ points</button><span class="muted">Replaces entered individual scores for selected students.</span></div><label class="checkline"><input id="include-breakdown" type="checkbox" ${draft.includeBreakdown !== false ? 'checked' : ''}>Include each student’s team / individual / total score breakdown in their Canvas feedback</label><details class="extras" id="submission-tools"><summary>Team submissions and files</summary><div><label>Student’s submission<select id="preview-student">${members.map(u => `<option value="${u.id}">${esc(name(u))}</option>`).join('')}</select></label><div id="submission-content"></div></div></details><details class="extras"><summary>Feedback snippets</summary><div><div class="tools"><label>Saved snippet<select id="snippet-select"></select></label><label>Insert into<select id="snippet-target"><option value="shared">Shared team feedback</option>${members.map(u => `<option value="${u.id}">${esc(name(u))} — individual feedback</option>`).join('')}</select></label></div><label>Snippet name<input id="snippet-title" type="text" placeholder="e.g. Strong presentation"></label><label>Snippet text<textarea id="snippet-text"></textarea></label><div class="tools"><button id="snippet-save">Save snippet</button><button id="snippet-insert">Insert feedback</button><button id="snippet-delete">Delete snippet</button></div></div></details><details class="extras"><summary>Draft history <span id="history-count"></span></summary><div><p class="muted">Up to 30 snapshots per team on this browser. Earlier versions may contain comments already sent to Canvas.</p><label>Earlier version<select id="history-select"></select></label><pre id="history-preview"></pre><button id="history-restore">Restore selected draft</button></div></details>`;
    $('#editor').insertBefore(tools, $('#editor').querySelector('.tablewrap'));
    renderSnippetOptions(); renderHistory();
    const representative = members.find(u => { const s = submissions.get(String(u.id)); return s.submitted_at || s.body || s.attachments?.length || s.url; });
    if (representative) $('#preview-student').value = String(representative.id);
    renderSubmission();
  }
  function renderSubmission() {
    const id = $('#preview-student')?.value, sub = submissions.get(id), target = $('#submission-content');
    if (!target) return;
    if (!sub) { target.textContent = 'No submission available.'; return; }
    const files = Array.isArray(sub.attachments) ? sub.attachments : [];
    const link = sub.url ? safeURL(sub.url, location.origin) : '';
    target.innerHTML = `<p class="muted">${esc(sub.workflow_state)} · Attempt ${esc(sub.attempt || 0)}${sub.submitted_at ? ` · Submitted ${esc(new Date(sub.submitted_at).toLocaleString())}` : ''}</p>${sub.body ? '<div id="submission-text"></div>' : ''}${link ? `<p><a href="${esc(link)}" target="_blank" rel="noopener noreferrer">${esc(link)}</a> <button type="button" data-preview-kind="website">Preview link here</button></p>` : ''}${files.map((file, index) => { const url = file.url ? safeURL(file.url, location.origin) : ''; return `<p>${esc(file.display_name || file.filename || `File ${index + 1}`)} <button type="button" data-preview-kind="file" data-file-index="${index}">Preview file</button>${url ? ` <a href="${esc(url)}" target="_blank" rel="noopener noreferrer">Open / download ↗</a>` : ''}</p>`; }).join('')}<p><button type="button" data-preview-kind="canvas">Open Canvas submission preview here</button></p><div id="file-preview"></div><p class="muted">If a website or file blocks embedding, use Open / download or SpeedGrader. Choose a student above if teammates have different submissions.</p>`;
    if (sub.body) {
      const frame = document.createElement('iframe'); frame.className = 'submission-frame'; frame.title = 'Submitted text'; frame.setAttribute('sandbox', '');
      frame.srcdoc = `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src data:; base-uri 'none'; form-action 'none'"><style>body{font:14px/1.6 system-ui;padding:12px;overflow-wrap:anywhere}</style>${sub.body}`;
      $('#submission-text').append(frame);
    }
  }
  function previewSubmission(button) {
    const id = $('#preview-student').value, sub = submissions.get(id), target = $('#file-preview');
    if (!sub || !/^\d+$/.test(id)) return;
    let url = '', nativeCanvas = false;
    if (button.dataset.previewKind === 'canvas') {
      url = `${location.origin}/courses/${courseId}/assignments/${assignmentId}/submissions/${id}?preview=1`; nativeCanvas = true;
    } else if (button.dataset.previewKind === 'website') url = safeURL(sub.url, location.origin);
    else {
      const file = sub.attachments?.[Number(button.dataset.fileIndex)];
      if (!file) return;
      if (/^image\//.test(file['content-type'] || file.content_type || '')) {
        url = safeURL(file.url, location.origin); if (!url) return;
        const image = document.createElement('img'); image.className = 'submission-image'; image.alt = file.display_name || file.filename || 'Submitted image'; image.referrerPolicy = 'no-referrer'; image.src = url; target.replaceChildren(image); return;
      }
      if (/^\d+$/.test(String(file.id))) { url = `${location.origin}/courses/${courseId}/files/${file.id}/preview`; nativeCanvas = true; }
      else url = safeURL(file.url, location.origin);
    }
    if (!url) return;
    const frame = document.createElement('iframe'); frame.className = 'submission-frame'; frame.title = 'Submission preview'; frame.referrerPolicy = 'no-referrer';
    // Only canonical Canvas pages receive same-origin access; submitted websites are isolated.
    frame.setAttribute('sandbox', nativeCanvas ? 'allow-scripts allow-same-origin allow-forms allow-downloads' : 'allow-scripts');
    frame.src = url; target.replaceChildren(frame);
  }
  async function loadGroup(id) {
    persist(); hideCommentEditor(); busy = true; lock(); status('Loading team members and current grades…');
    try {
      const groupUsers = await pages(`/api/v1/groups/${id}/users?per_page=100`);
      const gradeable = new Map(students.map(u => [String(u.id), u]));
      members = groupUsers.filter(u => gradeable.has(String(u.id))).map(u => gradeable.get(String(u.id))).sort((a, b) => name(a).localeCompare(name(b)));
      const fresh = new Map();
      for (const user of members) {
        const { data } = await request(subPath(user.id));
        if (String(data.user_id) !== String(user.id)) throw new Error('Canvas returned a mismatched student submission.');
        fresh.set(String(user.id), data);
      }
      submissions = fresh; currentGroup = String(id); draft = drafts[currentGroup] || newDraft();
      if (typeof draft.teamMax !== 'string' || !draft.rows || typeof draft.team !== 'string' || typeof draft.shared !== 'string') draft = newDraft();
      for (const user of members) {
        const rid = String(user.id);
        if (!draft.rows[rid] || typeof draft.rows[rid].points !== 'string' || typeof draft.rows[rid].comment !== 'string') draft.rows[rid] = { selected: !submissions.get(rid).excused, points: '', comment: '' };
      }
      uncertain = false; changed = false;
      $('#draft-status').textContent = drafts[currentGroup] ? 'Saved draft restored from this browser.' : 'Drafts autosave on this browser.';
      render(); refreshProgress();
      status(`${members.length} gradeable team members loaded. ${storageWarning || 'Drafts autosave on this browser until sent to Canvas.'}`);
    } catch (error) {
      currentGroup = ''; draft = null; members = []; $('#editor').innerHTML = '';
      status(error.message, 'error');
    } finally { busy = false; lock(); }
  }
  function lock() {
    root.querySelectorAll('#body input, #body textarea, #body select, #body button').forEach(el => { el.disabled = busy || uncertain; });
    root.querySelectorAll('#groups, #previous, #next, #next-unfinished, [data-group-id]').forEach(el => { el.disabled = busy; });
    root.querySelectorAll('[data-protected]').forEach(el => { el.disabled = true; });
    root.querySelectorAll('[data-edit-comment]').forEach(el => { el.disabled = busy || (uncertain && groupState(currentGroup).state === 'attention'); });
    $('#close').disabled = busy;
    $('#review').disabled = busy || uncertain || !draft || !members.length;
    $('#save-draft').disabled = busy || uncertain || !draft;
    const save = $('#save'); if (save) save.disabled = busy || uncertain;
    root.querySelectorAll('#comment-editor button, #comment-editor textarea').forEach(el => { el.disabled = busy; });
    const update = $('#comment-update'); if (update) update.disabled = busy || !!editingComment?.conflict;

  }
  function invalidate() { plan = null; $('#preview').hidden = true; }
  function renderExistingComments(userId, submission) {
    return (submission.submission_comments || []).map(comment => `<article style="border-bottom:1px solid #dce5eb;padding:8px 0"><p><strong>${esc(comment.author_name)}</strong>${comment.edited_at ? ' <span class="muted">(edited)</span>' : ''}</p><pre>${esc(comment.comment)}</pre>${canEditComment(comment, currentUserId) ? `<button type="button" data-edit-comment="${esc(comment.id)}" data-comment-user="${esc(userId)}">Edit comment</button>` : ''}</article>`).join('') + '<p class="muted">Comments you wrote can be edited here.</p>';
  }
  function commentEditKey() { return `${key}:comment-edits:${currentUserId}`; }
  function readCommentEdits() {
    const saved = JSON.parse(localStorage.getItem(commentEditKey()) || '{}');
    return saved && typeof saved === 'object' && !Array.isArray(saved) ? saved : {};
  }
  function storeCommentEdit(remove = false) {
    if (!editingComment) return;
    const memoryId = `${currentUserId}:${editingComment.id}`;
    if (remove) commentEditMemory.delete(memoryId);
    else commentEditMemory.set(memoryId, { ...editingComment });
    try {
      const saved = readCommentEdits(), id = editingComment.id;
      if (remove) delete saved[id];
      else saved[id] = { userId: editingComment.userId, original: editingComment.original, text: editingComment.text };
      localStorage.setItem(commentEditKey(), JSON.stringify(saved)); commentEditUnsaved = false;
      if ($('#comment-edit-status')) $('#comment-edit-status').textContent = remove ? '' : 'Comment edit saved as a local draft. Click Update existing comment to send it to Canvas.';
    } catch {
      commentEditUnsaved = true;
      if ($('#comment-edit-status')) $('#comment-edit-status').textContent = 'Could not save the comment edit locally. Keep this tab open.';
    }
  }
  function hideCommentEditor() {
    if (editingComment && commentEditUnsaved) storeCommentEdit();
    // Keep any unsaved edit available in memory if browser storage is unavailable.
    if (!commentEditUnsaved) editingComment = null;
    $('#comment-editor').hidden = true;
  }
  function beginCommentEdit(userId, id) {
    if (busy || (uncertain && groupState(currentGroup).state === 'attention')) return;
    const comment = submissions.get(String(userId))?.submission_comments?.find(c => String(c.id) === String(id));
    if (!comment || !canEditComment(comment, currentUserId)) return;
    let saved;
    try { saved = readCommentEdits()[String(id)]; } catch { /* Edits can still be made in memory. */ }
    saved = commentEditMemory.get(`${currentUserId}:${id}`) || saved;
    if (editingComment?.id === String(id) && commentEditUnsaved) saved = editingComment;
    editingComment = { id: String(id), userId: String(userId), original: saved?.original || commentVersion(comment), text: typeof saved?.text === 'string' ? saved.text : comment.comment };
    editingComment.conflict = editingComment.original !== commentVersion(comment);
    invalidate();
    const user = members.find(u => String(u.id) === String(userId));
    $('#comment-editor').hidden = false;
    $('#comment-editor').innerHTML = `<h2 id="comment-editor-title">Edit previous comment — ${esc(user ? name(user) : userId)}</h2><p class="muted">Updates this existing comment on this student’s submission. Grades and the new-feedback draft are kept separately.</p><details open><summary>Current Canvas comment</summary><pre id="comment-original">${esc(comment.comment)}</pre></details><label>Revised comment<textarea id="comment-edit-text" style="min-height:180px">${esc(editingComment.text)}</textarea></label><p id="comment-edit-status" role="status" aria-live="polite"></p><div class="tools"><button id="comment-update" class="primary">Update existing comment</button><button id="comment-reload">Reload current comment</button><button id="comment-cancel">Close editor (keep draft)</button></div>`;
    if (editingComment.conflict) $('#comment-edit-status').textContent = 'The comment changed since this edit was drafted. Reload the current comment and review it before updating.';
    else storeCommentEdit();
    lock(); $('#comment-editor').scrollIntoView({ behavior: 'smooth', block: 'start' }); $('#comment-edit-text').focus();
  }
  function refreshCommentLists() {
    root.querySelectorAll('[data-comment-list]').forEach(details => {
      const userId = details.dataset.commentList, submission = submissions.get(userId);
      if (submission) details.innerHTML = `<summary>Current comments (${(submission.submission_comments || []).length})</summary>${renderExistingComments(userId, submission)}`;
    });
    lock();
  }
  async function reloadComment() {
    if (!editingComment || busy) return;
    busy = true; lock();
    try {
      const fresh = (await request(subPath(editingComment.userId))).data;
      if (String(fresh.user_id) !== editingComment.userId) throw new Error('Canvas returned the wrong student.');
      const comment = fresh.submission_comments?.find(c => String(c.id) === editingComment.id);
      if (!comment || !canEditComment(comment, currentUserId)) throw new Error('This comment is no longer available to edit.');
      submissions.set(editingComment.userId, fresh); invalidate();
      editingComment.original = commentVersion(comment); editingComment.conflict = false;
      $('#comment-original').textContent = comment.comment; storeCommentEdit(); refreshCommentLists();
      $('#comment-edit-status').textContent = 'Latest Canvas comment loaded above. Your proposed revision is preserved below; review it before updating.';
    } catch (error) { $('#comment-edit-status').textContent = error.message; }
    finally { busy = false; lock(); }
  }
  async function updateComment() {
    if (!editingComment || busy || editingComment.conflict) return;
    const edit = editingComment;
    if (!edit.text.trim()) { $('#comment-edit-status').textContent = 'Enter comment text before updating.'; return; }
    busy = true; lock(); let writing = false;
    try {
      const fresh = (await request(subPath(edit.userId))).data;
      if (String(fresh.user_id) !== edit.userId) throw new Error('Canvas returned the wrong student.');
      const comment = fresh.submission_comments?.find(c => String(c.id) === edit.id);
      if (!comment || !canEditComment(comment, currentUserId)) throw new Error('This comment is no longer available to edit.');
      if (commentVersion(comment) !== edit.original) {
        edit.conflict = true;
        throw new Error('The comment changed in Canvas. Reload the current comment and review it before updating.');
      }
      const body = new URLSearchParams({ comment: edit.text }); writing = true;
      const { data } = await request(`${base}/submissions/${edit.userId}/comments/${edit.id}`, body);
      if (String(data.id) !== edit.id || !canEditComment(data, currentUserId) || data.comment !== edit.text) throw new Error('Canvas did not confirm the requested comment text. Reload the current comment to inspect what was saved.');
      const updated = { ...comment, ...data };
      fresh.submission_comments = fresh.submission_comments.map(c => String(c.id) === edit.id ? updated : c);
      submissions.set(edit.userId, fresh);
      for (const submission of submissions.values()) submission.submission_comments = (submission.submission_comments || []).map(c => String(c.id) === edit.id ? updated : c);
      storeCommentEdit(true); editingComment = null; $('#comment-editor').hidden = true;
      invalidate(); refreshCommentLists();
      status('Existing comment updated in Canvas. No grade or new comment was sent.', 'ok');
    } catch (error) {
      if (writing) edit.conflict = true;
      $('#comment-edit-status').textContent = `${error.message}${writing ? ' The request may have saved; reload before trying again.' : ''}`;
    } finally { busy = false; lock(); }
  }
  function render() {
    invalidate();
    $('#groups').value = currentGroup;
    const label = 'Individual points';
    $('#editor').innerHTML = `<div class="team"><div><label>Team portion is out of<input id="teamMax" type="text" inputmode="decimal" value="${esc(draft.teamMax)}" placeholder="e.g. 80"></label><p id="split" class="muted"></p><label>Team score earned<input id="team" type="text" inputmode="decimal" value="${esc(draft.team)}" placeholder="e.g. 70"></label></div><label>Shared team feedback<textarea id="shared" placeholder="Feedback for every selected team member">${esc(draft.shared)}</textarea><span class="muted">Copied to each selected student’s submission, alongside only their own individual feedback.</span></label></div><p class="muted">Final grade = team score + manually entered individual points. The individual maximum is the assignment total minus the team maximum. Blank individual points count as 0. Leave all score fields blank for feedback only. Assignment total: ${esc(assignment.points_possible)} points. Excused or unassigned submissions are skipped.</p><div class="tablewrap"><table><thead><tr><th>Include</th><th>Student / submission</th><th>Current grade</th><th>Individual points <span id="individualMax"></span></th><th>Final grade</th><th>Individual feedback</th></tr></thead><tbody>${members.map(user => {
      const id = String(user.id), row = draft.rows[id], sub = submissions.get(id), protectedRow = sub.excused || sub.assignment_visible === false;
      return `<tr data-user="${esc(id)}"><td><input type="checkbox" data-field="selected" aria-label="Include ${esc(name(user))}" ${row.selected && !protectedRow ? 'checked' : ''} ${protectedRow ? 'disabled data-protected' : ''}></td><td><strong>${esc(name(user))}</strong><br><a target="_blank" rel="noopener" href="/courses/${courseId}/gradebook/speed_grader?assignment_id=${assignmentId}&amp;student_id=${id}">Open SpeedGrader ↗</a><details data-comment-list="${esc(id)}"><summary>Current comments (${(sub.submission_comments || []).length})</summary>${renderExistingComments(id, sub)}</details>${protectedRow ? '<span class="muted">Skipped: excused or unassigned</span>' : ''}</td><td>${esc(currentScore(sub))}<br><span class="muted">${esc(sub.workflow_state)}</span></td><td><input type="text" inputmode="decimal" data-field="points" aria-label="${esc(label)} for ${esc(name(user))}" value="${esc(row.points)}" ${protectedRow ? 'disabled data-protected' : ''}></td><td class="score" data-total></td><td><textarea data-field="comment" aria-label="Individual feedback for ${esc(name(user))}" ${protectedRow ? 'disabled data-protected' : ''}>${esc(row.comment)}</textarea></td></tr>`;
    }).join('')}</tbody></table></div>`;
    renderTools(); totals(); lock();
  }
  function totals() {
    let split = 'Enter the team maximum to set the individual maximum.', individualMax = '';
    try {
      const max = number(draft.teamMax, 'Team maximum');
      if (max < 0 || max > assignment.points_possible) throw new Error('Invalid split');
      individualMax = ` / ${round(assignment.points_possible - max)}`;
      split = `Team: ${max} pts · Individual: ${round(assignment.points_possible - max)} pts · Total: ${assignment.points_possible} pts`;
    } catch { /* Keep the entry prompt until the split is valid. */ }
    $('#split').textContent = split; $('#individualMax').textContent = individualMax;
    root.querySelectorAll('tr[data-user]').forEach(tr => {
      const id = tr.dataset.user, row = draft.rows[id], sub = submissions.get(id); let text = 'Unchanged';
      try {
        if (!row.selected || sub.excused || sub.assignment_visible === false) text = 'Skipped';
        else if (draft.team.trim()) text = String(round(number(draft.team, 'Team') + (row.points.trim() ? number(row.points, 'Individual') : 0)));
      } catch { text = 'Check score'; }
      tr.querySelector('[data-total]').textContent = text;
    });
  }
  function review() {
    try {
      plan = makePlan(draft, members, submissions, assignment.points_possible);
      rememberDraft('Reviewed draft', true); setProgress('ready'); persist();
      $('#preview').className = 'preview'; $('#preview').hidden = false;
      $('#preview').innerHTML = `<h2>Review: ${plan.length} students</h2><p>Canvas saves one final grade per student. Team and individual portions are combined in this overlay. Existing comments remain; new feedback is appended.</p><p class="notice">Grades and comments follow Canvas’s current posting and notification behavior. The overlay does not change the posting policy. Automatic late penalties may change the resulting Canvas score.</p>${plan.map(p => `<details open><summary><strong>${esc(p.name)}</strong> — ${esc(p.current ?? 'Ungraded')} → ${p.score === null ? 'Keep grade' : esc(p.score)} / ${esc(assignment.points_possible)}</summary>${p.comment ? `<pre>${esc(p.comment)}</pre>` : '<p class="muted">No new feedback</p>'}<div data-result="${p.id}" role="status">Ready</div></details>`).join('')}<p><button id="save" class="primary">Save these ${plan.length} students to Canvas</button></p>`;
      $('#save').addEventListener('click', save);
      $('#preview').scrollIntoView({ behavior: 'smooth', block: 'start' }); status('Review the exact grades and feedback below, then save.');
    } catch (error) { invalidate(); status(error.message, 'error'); }
  }
  async function save() {
    if (busy || uncertain || !plan) return;
    busy = true; lock();
    let writing = false, done = 0;
    const pending = [...plan];
    try {
      status('Rechecking assignment settings, membership, and grades…');
      const freshAssignment = (await request(base)).data; eligible(freshAssignment);
      if (freshAssignment.group_category_id !== assignment.group_category_id || freshAssignment.points_possible !== assignment.points_possible || freshAssignment.grading_type !== assignment.grading_type) throw new Error('Assignment settings changed. Reload the Canvas page before continuing.');
      const freshMembers = await pages(`/api/v1/groups/${currentGroup}/users?per_page=100`);
      const ids = new Set(freshMembers.map(u => String(u.id)));
      const originalIds = members.map(u => String(u.id));
      const gradeableIds = new Set((await pages(`${base}/gradeable_students?per_page=100`)).map(u => String(u.id)));
      if (originalIds.some(id => !ids.has(id)) || freshMembers.some(u => gradeableIds.has(String(u.id)) && !originalIds.includes(String(u.id)))) throw new Error('Team membership changed. Select the team again to reload.');
      for (const item of pending) {
        const fresh = (await request(subPath(item.id))).data;
        if (!gradeableIds.has(item.id) || fingerprint(fresh) !== item.before) throw new Error(`${item.name}’s grade, submission, or comments changed. Select the team again and review the latest data.`);
      }
      rememberDraft('Before sending to Canvas — may already be sent', true);
      for (const item of pending) {
        status(`Saving ${done + 1} of ${pending.length}: ${item.name}…`);
        writing = true;
        const { data } = await request(`${base}/submissions/${item.id}`, payload(item));
        if (String(data.user_id) !== item.id || (item.comment && !(data.submission_comments || []).some(c => c.comment === item.comment))) throw new Error('Canvas response did not confirm the expected student and feedback.');
        submissions.set(item.id, data); done++;
        root.querySelector(`[data-result="${item.id}"]`).textContent = `Saved. Canvas grade: ${data.score ?? 'Ungraded'}${data.points_deducted ? ` (late deduction: ${data.points_deducted})` : ''}`;
        writing = false;
      }
      const eligibleCount = members.filter(u => { const s = submissions.get(String(u.id)); return !s.excused && s.assignment_visible !== false; }).length;
      setProgress(pending.length === eligibleCount ? 'saved' : 'partial', { count: done, total: eligibleCount });
      delete drafts[currentGroup]; draft = null; persist(); changed = false;
      refreshCommentLists();
      // Keep the receipt visible; starting a fresh draft requires reloading the team.
      uncertain = true;
      status(`Saved ${done} students. Choose the next team or start a fresh draft.`, 'ok');
      addReload('Start a fresh team draft');
    } catch (error) {
      if (writing || done) {
        uncertain = true;
        status(`${done} students confirmed saved. ${error.message} A request may have saved before failing. Reload this team and inspect its current comments before sending feedback again.`, 'error');
        // Remove the sent draft so reopening cannot silently replay feedback after partial success.
        setProgress('attention', { count: done });
        delete drafts[currentGroup]; draft = null; persist(); changed = false;
        addReload('Reload team and review Canvas');
      } else { invalidate(); setProgress('draft'); persist(); status(error.message, 'error'); }
    } finally { busy = false; lock(); }
  }
  function addReload(label) {
    const button = document.createElement('button'); button.textContent = label;
    button.addEventListener('click', () => { if (!busy) loadGroup(currentGroup); });
    $('#preview').append(button);
  }
  async function open() {
    host.style.display = 'block'; moveBy(0, 0); $('.panel').focus();
    if (loaded) return;
    busy = true; lock();
    try {
      assignment = (await request(base)).data; eligible(assignment);
      $('#assignment').textContent = `${assignment.name} · ${assignment.points_possible} points · individual grading enabled`;
      const [loadedGroups, loadedStudents, profile] = await Promise.all([
        pages(`/api/v1/group_categories/${assignment.group_category_id}/groups?per_page=100`),
        pages(`${base}/gradeable_students?per_page=100`),
        request('/api/v1/users/self/profile').catch(() => ({ data: null }))
      ]);
      groups = loadedGroups; students = loadedStudents; currentUserId = String(profile.data?.id || '');
      groups.sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
      $('#body').innerHTML = `<div class="toolbar"><label>Team<select id="groups"><option value="">Choose a team…</option>${groups.map(g => `<option value="${g.id}">${esc(g.name)}</option>`).join('')}</select></label><button id="previous">← Previous</button><button id="next">Next →</button><button id="next-unfinished">Next unfinished team</button></div><details class="extras"><summary id="progress-summary">Team progress</summary><div id="progress-list" class="progress-grid"></div><p class="muted">Progress records work in this overlay on this browser; it does not indicate Canvas grade visibility.</p></details><p class="muted">Only students Canvas allows you to grade for this assignment appear. Students without a team are available through native SpeedGrader. Drafts autosave on this browser. Grades and feedback are sent to Canvas only after review and confirmation.</p><div id="editor"></div>`;
      loaded = true; refreshProgress();
      $('#next-unfinished').addEventListener('click', nextUnfinished);
      $('#groups').addEventListener('change', e => { invalidate(); if (e.target.value) loadGroup(e.target.value); else { persist(); currentGroup = ''; draft = null; members = []; $('#editor').innerHTML = ''; lock(); } });
      for (const [button, offset] of [['#previous', -1], ['#next', 1]]) $(button).addEventListener('click', () => {
        const index = groups.findIndex(g => String(g.id) === currentGroup), next = index + offset;
        if (next >= 0 && next < groups.length) { invalidate(); loadGroup(String(groups[next].id)); }
      });
      status(groups.length ? 'Choose a team to begin.' : 'No groups found in this assignment’s group set.');
      const studentId = new URLSearchParams(location.search).get('student_id') || new URLSearchParams(location.hash.slice(1)).get('student_id');
      if (studentId) {
        const sub = (await request(subPath(studentId))).data;
        // Group data is optional; absence leaves the normal team picker available.
        if (sub.group?.id && groups.some(g => String(g.id) === String(sub.group.id))) { busy = false; await loadGroup(String(sub.group.id)); }
      }
    } catch (error) { status(error.message, 'error'); }
    finally { busy = false; lock(); }
  }
  function close() { if (busy) return; persist(); host.style.display = 'none'; launch.focus(); }
  launch.addEventListener('click', open);
  $('#close').addEventListener('click', close);
  $('#review').addEventListener('click', review);
  $('#save-draft').addEventListener('click', () => {
    if (busy || uncertain || !draft) return;
    rememberDraft('Saved draft', true);
    if (persist()) status('Draft saved on this browser. You can close the tab and continue later.', 'ok');
    else status(storageWarning, 'error');
  });
  // Move the panel from its header without interfering with the Close button.
  let offsetX = 0, offsetY = 0, drag = null;
  const header = $('header'), panel = $('.panel');
  function moveBy(dx, dy) {
    const rect = panel.getBoundingClientRect(), margin = 6;
    const left = Math.min(Math.max(margin, rect.left + dx), Math.max(margin, window.innerWidth - rect.width - margin));
    const top = Math.min(Math.max(margin, rect.top + dy), Math.max(margin, window.innerHeight - rect.height - margin));
    offsetX += left - rect.left; offsetY += top - rect.top;
    panel.style.transform = `translate(${offsetX}px, ${offsetY}px)`;
  }
  header.addEventListener('pointerdown', event => {
    if (event.button !== 0 || event.target.closest('button,a,input,select,textarea')) return;
    drag = { id: event.pointerId, x: event.clientX, y: event.clientY };
    header.setPointerCapture(event.pointerId); event.preventDefault();
  });
  header.addEventListener('pointermove', event => {
    if (!drag || drag.id !== event.pointerId) return;
    moveBy(event.clientX - drag.x, event.clientY - drag.y);
    drag.x = event.clientX; drag.y = event.clientY;
  });
  function stopDragging(event) { if (drag?.id === event.pointerId) drag = null; }
  header.addEventListener('pointerup', stopDragging);
  header.addEventListener('pointercancel', stopDragging);
  header.addEventListener('lostpointercapture', stopDragging);
  header.tabIndex = 0;
  header.setAttribute('aria-label', 'Move grading window: drag this header or use arrow keys');
  header.addEventListener('keydown', event => {
    if (event.target !== header) return;
    const arrows = { ArrowLeft: [-20, 0], ArrowRight: [20, 0], ArrowUp: [0, -20], ArrowDown: [0, 20] };
    if (arrows[event.key]) { event.preventDefault(); moveBy(...arrows[event.key]); }
  });
  window.addEventListener('resize', () => { if (host.style.display !== 'none') moveBy(0, 0); });
  root.addEventListener('beforeinput', event => {
    const element = event.target;
    if (!draft || busy || uncertain || !(element.dataset.field || ['team', 'teamMax', 'shared'].includes(element.id))) return;
    if (element.selectionEnd > element.selectionStart || ['insertFromPaste', 'insertReplacementText', 'historyUndo', 'historyRedo'].includes(event.inputType)) {
      rememberDraft('Before replacing or deleting text', true);
    }
  });
  root.addEventListener('input', event => {
    if (event.target.id === 'comment-edit-text' && editingComment && !busy) { editingComment.text = event.target.value; storeCommentEdit(); return; }
    if (!draft || busy || uncertain) return;
    const el = event.target, tr = el.closest('[data-user]');
    if (!((tr && el.dataset.field) || ['team', 'teamMax', 'shared', 'include-breakdown'].includes(el.id))) return;
    rememberDraft('Before editing');
    if (tr && el.dataset.field) draft.rows[tr.dataset.user][el.dataset.field] = el.type === 'checkbox' ? el.checked : el.value;
    else if (el.id === 'team' || el.id === 'teamMax' || el.id === 'shared') draft[el.id] = el.value;
    else if (el.id === 'include-breakdown') draft.includeBreakdown = el.checked;
    else return;
    changed = true; invalidate(); setProgress(hasContent(draft) ? 'draft' : 'untouched'); persist(); totals();
  });
  root.addEventListener('change', event => {
    const element = event.target;
    if (element.id === 'preview-student') { renderSubmission(); return; }
    if (element.id === 'snippet-select') { editSnippet(); return; }
    if (element.id === 'history-select') { showHistory(); return; }
    if (!draft || busy || uncertain) return;
    if (element.dataset.field || ['team', 'teamMax', 'shared', 'include-breakdown'].includes(element.id)) rememberDraft('Edited draft', true);
  });
  root.addEventListener('click', event => {
    const button = event.target.closest('button');
    if (!button || button.disabled || busy) return;
    if (button.dataset.editComment) { beginCommentEdit(button.dataset.commentUser, button.dataset.editComment); return; }
    if (button.id === 'comment-update') { updateComment(); return; }
    if (button.id === 'comment-cancel') { hideCommentEditor(); return; }
    if (button.id === 'comment-reload') { reloadComment(); return; }
    if (button.dataset.groupId) { invalidate(); loadGroup(button.dataset.groupId); return; }
    if (button.dataset.previewKind) { previewSubmission(button); return; }
    const handlers = { 'apply-points': applyIndividualPoints, 'snippet-save': () => storeSnippet(), 'snippet-delete': () => storeSnippet(true), 'snippet-insert': insertSnippet, 'history-restore': restoreHistory };
    handlers[button.id]?.();
  });
  root.addEventListener('keydown', event => {
    if (event.key === 'Escape') { event.preventDefault(); close(); }
    if (event.key !== 'Tab') return;
    const focusable = [...root.querySelectorAll('button,a,input,textarea,select,header[tabindex]')].filter(el => !el.disabled && el.getClientRects().length);
    const first = focusable[0], last = focusable.at(-1);
    if (event.shiftKey && (root.activeElement === first || root.activeElement === $('.panel'))) { event.preventDefault(); last?.focus(); }
    else if (!event.shiftKey && root.activeElement === last) { event.preventDefault(); first?.focus(); }
  });
  window.addEventListener('beforeunload', event => { if (busy || changed || commentEditUnsaved) { event.preventDefault(); event.returnValue = ''; } });
})();
