// ==UserScript==
// @name         Gradescope – Bulk Rubric Item Delete
// @namespace    https://gradescope.com/
// @version      2.1.3
// @description  Select rubric items on a Gradescope question, then delete them one at a time while accepting each confirmation.
// @match        https://www.gradescope.com/*
// @match        https://gradescope.com/*
// @grant        none
// ==/UserScript==

(() => {
  'use strict';

  const DELETE_LABEL = /^(delete|remove)(\s+(rubric|item|criterion))?$/i;
  const CONFIRM_LABEL = /^(delete|remove)(\s+(rubric|item|criterion))?$/i;
  const BACKUP_KEY = 'gradescopeBulkRubricDelete.lastBackup.v1';
  const ITEM_SELECTORS = [
    '.rubric_item', '.rubric-item', '.rubricItem',
    '[data-rubric-item-id]', '[data-rubric-id]',
  ];
  const DELETE_SELECTORS = [
    '[aria-label*="Delete" i]', '[title*="Delete" i]',
    '[data-action*="delete" i]', '.delete-rubric-item', '.rubric-delete',
  ];

  const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  const visible = (element) => Boolean(element && element.getClientRects().length);
  const text = (element) => (element?.innerText || element?.textContent || '').trim();

  function backupFilename(when) {
    return `gradescope-rubric-backup-${when.replace(/[:.]/g, '-')}.json`;
  }

  function downloadBackup(backup) {
    const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = backupFilename(backup.createdAt);
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  }

  function saveRecoveryBackup(entries) {
    const backup = {
      createdAt: new Date().toISOString(),
      sourceUrl: location.href,
      note: 'Saved before a Gradescope bulk-rubric deletion. Use this record to recreate rubric items if a deletion was unintended.',
      rubricItems: entries.map(({ item, index, questionLabel }) => ({
        question: questionLabel,
        itemNumber: index + 1,
        text: itemName(item, index),
      })),
    };
    try { localStorage.setItem(BACKUP_KEY, JSON.stringify(backup)); } catch (_) { /* download still provides recovery */ }
    downloadBackup(backup);
    return backup;
  }

  function lastRecoveryBackup() {
    try { return JSON.parse(localStorage.getItem(BACKUP_KEY) || 'null'); } catch (_) { return null; }
  }

  function isDeleteControl(element) {
    if (!visible(element) || element.disabled) return false;
    const label = [
      element.getAttribute('aria-label'),
      element.getAttribute('title'),
      element.dataset.action,
      text(element),
    ].filter(Boolean).join(' ');
    return /delete|remove/i.test(label);
  }

  function itemFor(control) {
    return control.closest(ITEM_SELECTORS.join(','));
  }

  function itemName(item, index) {
    const candidate = item.querySelector(
      '.rubric_item_title, .rubric-item-title, .rubric-title, [data-rubric-title]'
    );
    const raw = text(candidate || item).replace(/\s+/g, ' ');
    return raw.slice(0, 150) || `Rubric item ${index + 1}`;
  }

  function questionFor(item) {
    return item.closest(
      '[data-question-id], [data-question-number], .grading-question, .question-panel, .question-container, .question'
    );
  }

  function questionName(question, fallbackIndex) {
    if (!question) {
      const pageHeading = document.querySelector(
        'main h1, main .question_title, main .question-title, .question-header h1, .question-header h2'
      );
      const pageTitle = text(pageHeading).replace(/\s+/g, ' ');
      return pageTitle.slice(0, 120) || 'Current question';
    }
    const candidate = question.querySelector(
      '.question_title, .question-title, .question-header h1, .question-header h2, .question-header h3, h1, h2, h3'
    );
    const raw = text(candidate || question).replace(/\s+/g, ' ');
    return raw.slice(0, 120) || `Question ${fallbackIndex + 1}`;
  }

  function questionNumberInRubricItem(item, index) {
    // Gradescope's combined rubric view prefixes items with the question
    // number, e.g. "1 +6.0 Points" or "2 +4.0 Points".
    const name = itemName(item, index);
    return name.match(/^(\d+)\s+\+?\d+(?:\.\d+)?\s+Points?\b/i)?.[1] || null;
  }

  function questionTitleForNumber(number) {
    const expression = new RegExp(`^(?:Q(?:uestion)?\\s*)?${number}\\s*(?:[:.\\-–—]\\s*|\\s+)([^+].+)$`, 'i');
    const candidates = document.querySelectorAll(
      'a[href*="/questions/"], button, [role="tab"], [role="link"], .question-title, .question_title'
    );
    for (const candidate of candidates) {
      const value = text(candidate).replace(/\s+/g, ' ');
      if (value.length > 140) continue;
      const match = value.match(expression);
      if (match) return value;
    }
    return null;
  }

  function discoverItems() {
    const found = new Map();
    for (const selector of DELETE_SELECTORS) {
      document.querySelectorAll(selector).forEach((control) => {
        if (!isDeleteControl(control)) return;
        const item = itemFor(control);
        if (item) found.set(item, control);
      });
    }
    const questions = new Map();
    return [...found].map(([item, control], index) => {
      const number = questionNumberInRubricItem(item, index);
      const question = questionFor(item);
      const groupKey = number ? `question-number:${number}` : question || 'current-question';
      if (!questions.has(groupKey)) questions.set(groupKey, questions.size);
      return {
        item, control, index, question, groupKey,
        questionLabel: number ? (questionTitleForNumber(number) || `Question ${number}`) : questionName(question, questions.get(groupKey)),
      };
    });
  }

  function makeButton(label, style = {}) {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = label;
    Object.assign(button.style, {
      border: '0', borderRadius: '6px', cursor: 'pointer', padding: '8px 10px',
      fontWeight: '600', ...style,
    });
    return button;
  }

  function closeModal(modal) {
    modal.remove();
  }

  function chooser(items) {
    return new Promise((resolve) => {
      const shade = document.createElement('div');
      Object.assign(shade.style, {
        position: 'fixed', inset: '0', background: 'rgba(0,0,0,.48)', zIndex: '2147483647',
        display: 'grid', placeItems: 'center', fontFamily: 'system-ui, sans-serif',
      });
      const panel = document.createElement('section');
      Object.assign(panel.style, {
        width: 'min(680px, calc(100vw - 32px))', maxHeight: '80vh', background: '#fff',
        borderRadius: '10px', padding: '20px', color: '#1f2937', boxShadow: '0 15px 45px #0008',
      });
      const heading = document.createElement('h2');
      heading.textContent = 'Choose rubric items to delete';
      heading.style.margin = '0 0 6px';
      const note = document.createElement('p');
      note.textContent = 'The script deletes selections serially and accepts Gradescope’s confirmation for each one. A recovery backup will download before deletion.';
      note.style.margin = '0 0 14px';
      const controls = document.createElement('div');
      controls.style.marginBottom = '10px';
      const all = makeButton('Select all', { background: '#e5e7eb', marginRight: '8px' });
      const none = makeButton('Select none', { background: '#e5e7eb' });
      const recovery = lastRecoveryBackup();
      const downloadLast = makeButton('Download last backup', { background: '#e0f2fe', color: '#075985', marginLeft: '8px' });
      downloadLast.disabled = !recovery;
      downloadLast.title = recovery ? `Backup saved ${new Date(recovery.createdAt).toLocaleString()}` : 'No bulk-deletion backup is saved yet.';
      downloadLast.onclick = () => { if (recovery) downloadBackup(recovery); };
      controls.append(all, none, downloadLast);
      const list = document.createElement('div');
      Object.assign(list.style, { maxHeight: '45vh', overflow: 'auto', border: '1px solid #d1d5db', borderRadius: '6px' });
      const grouped = new Map();
      items.forEach((entry) => {
        const key = entry.groupKey;
        if (!grouped.has(key)) grouped.set(key, { label: entry.questionLabel, entries: [] });
        grouped.get(key).entries.push(entry);
      });
      const boxes = new Map();
      const rowsByEntry = new Map();
      const setEntrySelected = (entry, selected) => {
        const box = boxes.get(entry);
        box.checked = selected;
        rowsByEntry.get(entry).style.background = selected ? '#fee2e2' : '#fff';
      };
      const groupToggles = [];
      for (const { label: questionLabel, entries } of grouped.values()) {
        const section = document.createElement('section');
        const sectionHead = document.createElement('div');
        Object.assign(sectionHead.style, { display: 'flex', alignItems: 'center', gap: '9px', padding: '9px 10px', background: '#f3f4f6', borderBottom: '1px solid #d1d5db', fontWeight: '700' });
        const questionToggle = document.createElement('label');
        Object.assign(questionToggle.style, { display: 'flex', alignItems: 'center', gap: '9px', cursor: 'pointer' });
        const questionBox = document.createElement('input');
        questionBox.type = 'checkbox'; questionBox.checked = false; questionBox.title = `Select all rubric items in ${questionLabel}`;
        const questionTitle = document.createElement('span');
        questionTitle.textContent = `${questionLabel} (${entries.length})`;
        questionToggle.append(questionBox, questionTitle);
        const groupActions = document.createElement('div');
        Object.assign(groupActions.style, { marginLeft: 'auto', display: 'flex', gap: '6px' });
        const selectGroup = makeButton('Select group', { background: '#dbeafe', color: '#1d4ed8', padding: '5px 7px', fontSize: '12px' });
        const clearGroup = makeButton('Clear group', { background: '#e5e7eb', padding: '5px 7px', fontSize: '12px' });
        groupActions.append(selectGroup, clearGroup); sectionHead.append(questionToggle, groupActions); section.append(sectionHead);
        const setGroup = (selected) => {
          questionBox.checked = selected;
          questionBox.indeterminate = false;
          entries.forEach((entry) => setEntrySelected(entry, selected));
        };
        selectGroup.onclick = () => setGroup(true);
        clearGroup.onclick = () => setGroup(false);
        for (const entry of entries) {
          const { item, index } = entry;
          const row = document.createElement('label');
          Object.assign(row.style, { display: 'flex', gap: '10px', padding: '9px 10px 9px 34px', borderBottom: '1px solid #e5e7eb', cursor: 'pointer', background: '#fff' });
          const box = document.createElement('input');
          box.type = 'checkbox'; box.checked = false;
          const label = document.createElement('span');
          label.textContent = `${index + 1}. ${itemName(item, index)}`;
          row.append(box, label); section.append(row); boxes.set(entry, box); rowsByEntry.set(entry, row);
          box.addEventListener('change', () => {
            row.style.background = box.checked ? '#fee2e2' : '#fff';
            const selectedCount = entries.filter((candidate) => boxes.get(candidate).checked).length;
            questionBox.checked = selectedCount === entries.length;
            questionBox.indeterminate = selectedCount > 0 && selectedCount < entries.length;
          });
        }
        questionBox.addEventListener('change', () => setGroup(questionBox.checked));
        groupToggles.push({ questionBox, entries });
        list.append(section);
      }
      all.onclick = () => groupToggles.forEach(({ questionBox, entries }) => {
        questionBox.checked = true; questionBox.indeterminate = false; entries.forEach((entry) => setEntrySelected(entry, true));
      });
      none.onclick = () => groupToggles.forEach(({ questionBox, entries }) => {
        questionBox.checked = false; questionBox.indeterminate = false; entries.forEach((entry) => setEntrySelected(entry, false));
      });
      const footer = document.createElement('div');
      Object.assign(footer.style, { display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '16px' });
      const cancel = makeButton('Cancel', { background: '#e5e7eb' });
      const remove = makeButton('Delete selected', { background: '#b91c1c', color: '#fff' });
      cancel.onclick = () => { closeModal(shade); resolve([]); };
      remove.onclick = () => {
        const selected = items.filter((entry) => boxes.get(entry).checked);
        if (selected.length && !window.confirm(`Delete ${selected.length} selected rubric item${selected.length === 1 ? '' : 's'}? This cannot be undone.`)) return;
        if (selected.length) saveRecoveryBackup(selected);
        closeModal(shade); resolve(selected);
      };
      footer.append(cancel, remove); panel.append(heading, note, controls, list, footer); shade.append(panel); document.body.append(shade);
    });
  }

  function confirmButton() {
    const dialogs = [...document.querySelectorAll('[role="dialog"], .modal, .modal-dialog, .ReactModal__Content')]
      .filter(visible);
    const scope = dialogs.at(-1) || document;
    return [...scope.querySelectorAll('button, input[type="submit"], a[role="button"]')]
      .find((button) => visible(button) && CONFIRM_LABEL.test(text(button)) && !button.disabled);
  }

  async function waitForConfirmation(timeout = 3000) {
    const deadline = Date.now() + timeout;
    while (Date.now() < deadline) {
      const button = confirmButton();
      if (button) return button;
      await sleep(80);
    }
    return null;
  }

  async function deleteChosen(items, status) {
    for (let index = 0; index < items.length; index += 1) {
      const { item } = items[index];
      status.textContent = `Deleting ${index + 1} of ${items.length}…`;
      const control = [...item.querySelectorAll(DELETE_SELECTORS.join(','))].find(isDeleteControl);
      if (!control) throw new Error(`Could not find the delete control for item ${index + 1}.`);
      control.click();
      const accept = await waitForConfirmation();
      if (!accept) throw new Error(`Gradescope's confirmation did not appear for item ${index + 1}; no further items were deleted.`);
      accept.click();
      await sleep(400);
    }
    status.textContent = `Deleted ${items.length} rubric item${items.length === 1 ? '' : 's'}.`;
  }

  const IMPORT_BUTTON_ID = 'gs-rubric-json-import';
  const normalize = (value) => value.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

  function rubricQuestions() {
    return [...document.querySelectorAll('h2')].map((heading) => {
      const match = text(heading).match(/^Q(\d+)\s+(.+)$/i);
      if (!match) return null;
      return { number: Number(match[1]), title: match[2], heading };
    }).filter(Boolean);
  }

  function validateImport(data) {
    if (!data || !Array.isArray(data.criteria) || !data.criteria.length) throw new Error('Expected a JSON object with a non-empty criteria array.');
    if (data.scoring && !['positive', 'negative'].includes(String(data.scoring).toLowerCase())) throw new Error('scoring must be either "positive" or "negative" when supplied.');
    data.criteria.forEach((criterion, index) => {
      if (!criterion.title || !Array.isArray(criterion.levels) || !criterion.levels.length) throw new Error(`Criterion ${index + 1} needs a title and at least one level.`);
      criterion.levels.forEach((level) => {
        if (!Number.isFinite(Number(level.points)) || typeof level.comment !== 'string') throw new Error(`Every level in “${criterion.title}” needs numeric points and a comment.`);
      });
    });
  }

  async function chooseImportFile() {
    return new Promise((resolve) => {
      const input = document.createElement('input');
      input.type = 'file'; input.accept = 'application/json,.json';
      input.onchange = async () => {
        const file = input.files?.[0];
        if (!file) return resolve(null);
        try { resolve(JSON.parse(await file.text())); } catch (_) { window.alert('That file is not valid JSON.'); resolve(null); }
      };
      input.click();
    });
  }

  async function prepareImport() {
    const data = await chooseImportFile();
    if (!data) return;
    try { validateImport(data); } catch (error) { window.alert(error.message); return; }
    const desiredScoring = String(data.scoring || 'positive').toLowerCase();
    const questions = rubricQuestions();
    if (!questions.length) { window.alert('Open Gradescope’s Create Rubric page before importing.'); return; }
    const plan = [];
    for (const criterion of data.criteria) {
      let target = questions.find((question) => normalize(question.title) === normalize(criterion.title));
      if (!target) {
        const choices = questions.map((question) => `${question.number}: ${question.title}`).join('\n');
        const answer = window.prompt(`No exact outline match for “${criterion.title}”.\n\nChoose its question number:\n${choices}`);
        target = questions.find((question) => String(question.number) === String(answer).trim());
        if (!target) { window.alert('Import cancelled: every mismatched title must be assigned to a question.'); return; }
      }
      if (plan.some((entry) => entry.target.number === target.number)) { window.alert(`Import cancelled: more than one criterion targets Q${target.number}.`); return; }
      plan.push({ criterion, target });
    }
    const summary = plan.map(({ criterion, target }) => `Q${target.number} ${target.title} ← ${criterion.title} (${criterion.levels.length} items)`).join('\n');
    const negative = desiredScoring === 'positive' ? negativeScoringQuestions(plan) : [];
    if (negative.length) {
      const names = negative.map(({ target }) => `Q${target.number} ${target.title}`).join(', ');
      if (!window.confirm(`${names} ${negative.length === 1 ? 'is' : 'are'} using Negative Scoring.\n\nSwitch ${negative.length === 1 ? 'this question' : 'these questions'} to Positive Scoring now? This changes the assignment’s grading settings.`)) return;
      for (const { target } of negative) await setPositiveScoring(target);
    }
    if (!window.confirm(`Review JSON rubric import:\n\n${summary}\n\nThis will append rubric items; existing items are kept. Continue?`)) return;
    // Creation uses Gradescope's normal controls. A browser refresh is intentionally not used.
    for (const { criterion, target } of plan) await appendCriterion(target, criterion);
    window.alert(`Imported ${plan.length} rubric section${plan.length === 1 ? '' : 's'}. Review the rubric before grading.`);
  }

  function questionContainer(question) {
    const add = document.querySelector(`[aria-label="Add Rubric Item to question ${question.number}"]`);
    if (!add) throw new Error(`Gradescope did not expose Add Rubric Item for Q${question.number}.`);
    for (let node = add.parentElement; node; node = node.parentElement) {
      if (node.querySelector('h2') === question.heading && node.querySelector('.rubricEntry')) return node;
    }
    return add.parentElement?.parentElement;
  }

  function negativeScoringQuestions(plan) {
    return plan.filter(({ target }) => {
      const container = questionContainer(target);
      const points = container?.querySelector('[name="rubricPointsButton"]');
      return /^\s*[−-]/.test(text(points));
    });
  }

  async function setPositiveScoring(question) {
    const settings = document.querySelector(`[aria-label="Rubric settings for question ${question.number}"]`);
    if (!settings) throw new Error(`Could not open Rubric Settings for Q${question.number}.`);
    settings.click();
    const deadline = Date.now() + 2500;
    let dialog;
    while (Date.now() < deadline) {
      dialog = [...document.querySelectorAll('[role="dialog"]')].reverse().find(visible);
      if (dialog?.querySelector('#question_scoring_type_positive, input[name="question[scoring_type]"][value="positive"]')) break;
      await sleep(60);
    }
    if (!dialog) throw new Error(`Rubric Settings did not open for Q${question.number}.`);
    const positive = dialog.querySelector('#question_scoring_type_positive, input[name="question[scoring_type]"][value="positive"]');
    const save = dialog?.querySelector('button[type="submit"]') || [...(dialog?.querySelectorAll('button') || [])].find((button) => /^save$/i.test(text(button)));
    if (!positive) throw new Error(`Gradescope's Positive Scoring radio was not found for Q${question.number}.`);
    if (!save) throw new Error(`Gradescope's Rubric Settings Save button was not found for Q${question.number}.`);
    if (!positive.checked && positive.getAttribute('aria-checked') !== 'true') positive.click();
    save.click();
    await sleep(180);
  }

  function setEditorValue(editor, value) {
    const prototype = editor instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
    const setter = Object.getOwnPropertyDescriptor(prototype, 'value')?.set;
    if (setter) setter.call(editor, String(value)); else editor.value = String(value);
    editor.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertText', data: String(value) }));
    editor.dispatchEvent(new Event('change', { bubbles: true })); editor.blur();
  }

  async function editEntry(entry, level) {
    entry.querySelector('[name="rubricPointsButton"]')?.click();
    await sleep(80);
    const pointInput = entry.querySelector('input[type="number"], input[name*="point" i]') || document.querySelector('#rubric_points_input');
    if (!pointInput) throw new Error('Could not open a rubric points editor.');
    setEditorValue(pointInput, level.points);
    entry.querySelector('.rubricField-description')?.click();
    await sleep(80);
    const commentInput = entry.querySelector('textarea, [contenteditable="true"], input[type="text"]');
    if (!commentInput) throw new Error('Could not open a rubric comment editor.');
    if (commentInput.isContentEditable) { commentInput.textContent = level.comment; commentInput.dispatchEvent(new InputEvent('input', { bubbles: true, data: level.comment })); commentInput.blur(); }
    else setEditorValue(commentInput, level.comment);
    await sleep(120);
  }

  async function appendCriterion(question, criterion) {
    const container = questionContainer(question);
    const add = document.querySelector(`[aria-label="Add Rubric Item to question ${question.number}"]`);
    const entries = () => [...container.querySelectorAll('.rubricEntry.rubricEntry-topLevel')];
    for (let index = 0; index < criterion.levels.length; index += 1) {
      if (index >= entries().length) { add.click(); await sleep(180); }
      await editEntry(entries()[index], criterion.levels[index]);
    }
  }

  function install() {
    if (document.getElementById(IMPORT_BUTTON_ID)) return;
    const importer = makeButton('Import rubric JSON', {
      background: '#075a9c', color: '#fff', boxShadow: '0 2px 8px #0005', whiteSpace: 'nowrap', margin: '5px 7px',
    });
    importer.id = IMPORT_BUTTON_ID;
    importer.onclick = () => prepareImport().catch((error) => window.alert(`Import stopped: ${error.message}`));
    const launcher = makeButton('Bulk delete rubric items', {
      background: '#7f1d1d', color: '#fff', boxShadow: '0 2px 8px #0005',
      whiteSpace: 'nowrap', margin: '5px 7px',
    });
    const status = document.createElement('div');
    Object.assign(status.style, { position: 'fixed', right: '18px', top: '56px', zIndex: '2147483646', background: '#111827', color: '#fff', padding: '7px 9px', borderRadius: '5px', display: 'none', maxWidth: '300px' });
    launcher.onclick = async () => {
      const items = discoverItems();
      if (!items.length) {
        window.alert('No rubric-item delete controls were found on this page. Open a question’s rubric editor first.');
        return;
      }
      const chosen = await chooser(items);
      if (!chosen.length) return;
      status.style.display = 'block';
      try { await deleteChosen(chosen, status); }
      catch (error) { status.textContent = `Stopped: ${error.message}`; }
    };
    document.body.append(status);

    // Stay fixed in the viewport so a Gradescope header layout cannot hide this
    // button. When Canvas sync is present, dock immediately to its left.
    function placeLauncher() {
      const syncLauncher = document.querySelector('#gcsi-launch');
      const rect = syncLauncher && visible(syncLauncher) ? syncLauncher.getBoundingClientRect() : null;
      const right = rect ? Math.max(18, window.innerWidth - rect.left + 8) : 18;
      const top = rect ? Math.max(12, rect.top) : 12;
      Object.assign(launcher.style, {
        position: 'fixed', right: `${right}px`, top: `${top}px`, bottom: '',
        zIndex: '2147483646',
      });
      document.body.append(launcher);
      Object.assign(importer.style, {
        position: 'fixed', right: `${right + launcher.getBoundingClientRect().width + 10}px`, top: `${top}px`, bottom: '', zIndex: '2147483646',
      });
      document.body.append(importer);
      if (rect) {
        Object.assign(status.style, { right: `${right}px`, top: `${top + 46}px` });
      }
    }

    placeLauncher();
    // If the Canvas script loads after this one, relocate beside it as soon as it appears.
    const observer = new MutationObserver(() => {
      if (document.querySelector('#gcsi-launch')) {
        placeLauncher();
        observer.disconnect();
      }
    });
    observer.observe(document.documentElement, { childList: true, subtree: true });
    setTimeout(() => observer.disconnect(), 10000);
    window.addEventListener('resize', placeLauncher);
  }

  // Tampermonkey commonly injects at document-idle, after `load` has fired.
  // Start immediately in that case so the launcher is never skipped.
  if (document.readyState === 'loading') {
    window.addEventListener('DOMContentLoaded', () => setTimeout(install, 600), { once: true });
  } else {
    setTimeout(install, 600);
  }
})();
