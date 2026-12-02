// ==UserScript==
// @name         Georgia Tech Graduate Recommendation Helper
// @namespace    https://grad.gatech.edu/
// @version      2.4.0
// @description  Applies a standard recommendation profile without changing Slate's form structure.
// @match        https://grad.gatech.edu/apply/refer*
// @match        https://gradapp.gatech.edu/apply/refer*
// @run-at       document-idle
// @grant        none
// ==/UserScript==

(() => {
  'use strict';
  if (!document.title.includes('Georgia Institute of Technology Graduate Education Recommendation')) return;

  const $ = selector => document.querySelector(selector);
  const $$ = selector => [...document.querySelectorAll(selector)];
  const pause = milliseconds => new Promise(resolve => setTimeout(resolve, milliseconds));
  let running = false, complete = false;

  const style = document.createElement('style');
  style.textContent = `
    #rrh-tools{position:fixed;right:18px;top:18px;z-index:2147483647;display:flex;align-items:center;gap:10px;max-width:620px;padding:12px 15px;border:1px solid #b8c8d4;border-left:5px solid #b3a369;border-radius:8px;background:#f7fafc;box-shadow:0 3px 10px rgba(20,48,67,.24);font:14px/1.3 system-ui,-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif}#rrh-tools strong{color:#17394f}#rrh-tools span{color:#536875;font-size:12px}.rrh-button{padding:7px 11px;border:1px solid #075a9c;border-radius:5px;background:#075a9c;color:#fff;font:650 13px system-ui;cursor:pointer}.rrh-button:disabled{opacity:.55;cursor:wait}
    .form_pages.rrh-form{display:flex;flex-direction:column}.rrh-letter-page{order:-1}.rrh-form .form_question{box-sizing:border-box;max-width:980px;margin:14px auto!important;padding:14px 16px;border:1px solid #d9e2e8;border-radius:8px;background:#fff}.rrh-form .form_question.form_p{margin-top:26px!important;padding:7px 0;border:0;background:transparent}.rrh-form fieldset{border:0;padding:0}.rrh-form legend,.rrh-form .form_label{color:#1d3545;font-weight:750}.rrh-form .form_response{display:inline-flex!important;align-items:center;gap:5px;min-width:185px;margin:6px 14px 5px 0}.rrh-form input[type="radio"],.rrh-form input[type="checkbox"]{width:16px;height:16px;accent-color:#075a9c}.rrh-form select,.rrh-form input[type="text"],.rrh-form textarea{box-sizing:border-box;max-width:100%;padding:7px;border:1px solid #8fa4b3;border-radius:5px;background:#fff}.rrh-form textarea{width:100%!important;min-height:250px;font:14px/1.5 ui-monospace,SFMono-Regular,Menlo,monospace}.rrh-signature{max-width:980px;margin:24px auto;padding:14px;border-radius:8px;background:#edf5f8}.rrh-signature input{width:min(100%,560px)!important;font-size:16px!important}
    #rrh-final-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:16px;max-width:980px;margin:18px auto}#rrh-final-grid .rrh-letter-page,#rrh-final-grid #rrh-submit-panel{box-sizing:border-box;min-width:0;margin:0;padding:16px;border:1px solid #b8c8d4;border-radius:9px;background:#f7fafc}#rrh-final-grid .rrh-letter-page .form_question{margin:0!important;padding:0;border:0;background:transparent}#rrh-final-grid .rrh-letter-page .form_question.form_p{margin-bottom:10px!important}#rrh-final-grid textarea{min-height:150px!important}#rrh-submit-panel h3{margin-top:0;color:#17394f}#rrh-submit-panel .action{display:flex;gap:10px;align-items:center;flex-wrap:wrap}#rrh-submit-panel button{padding:8px 13px;border:1px solid #075a9c;border-radius:5px;background:#075a9c;color:#fff;font-weight:700;cursor:pointer}#rrh-submit-panel button:not(.default){background:#fff;color:#075a9c}#rrh-standard-selections{box-sizing:border-box;max-width:980px;margin:18px auto;padding:0;border:1px solid #b8c8d4;border-radius:9px;background:#fff}#rrh-standard-selections>summary{padding:14px 16px;color:#17394f;font-weight:750;cursor:pointer;list-style-position:inside}#rrh-standard-selections .form_question{margin:10px auto!important}#rrh-standard-selections[open]>summary{border-bottom:1px solid #d9e2e8}@media(max-width:760px){#rrh-final-grid{grid-template-columns:1fr}}
  `;
  document.head.append(style);

  function status(text) { const node = $('#rrh-status'); if (node) node.textContent = text; }
  function reveal(control) {
    if (!control) return;
    control.disabled = false;
    const question = control.closest('.form_question'), page = control.closest('.form_page'), fieldset = control.closest('fieldset');
    [question, page].filter(Boolean).forEach(node => { node.classList.remove('hidden'); node.removeAttribute('data-hidden-by-condition'); node.setAttribute('aria-hidden', 'false'); });
    if (fieldset) fieldset.disabled = false;
  }
  function chooseControl(input) {
    if (!input) return false;
    reveal(input);
    if (!input.checked) { input.click(); if (!input.checked) input.checked = true; }
    input.dispatchEvent(new Event('input', { bubbles: true }));
    input.dispatchEvent(new Event('change', { bubbles: true }));
    try { (window.$ || window.FW?.$)(input).triggerHandler('change').trigger('change'); } catch { /* Slate also receives the native events above. */ }
    return input.checked;
  }
  async function waitFor(selector, timeout = 3500) {
    const until = Date.now() + timeout;
    let node = $(selector);
    while (!node && Date.now() < until) { await pause(50); node = $(selector); }
    return node;
  }
  function normalized(value) { return String(value || '').replace(/[–—]/g, '-').replace(/\s+/g, ' ').trim().toLowerCase(); }
  function choiceByText(text, scope = document) {
    const target = normalized(text);
    return [...scope.querySelectorAll('input[data-text], option[data-text], option')].find(control =>
      normalized(control.dataset.text || control.textContent) === target
    );
  }
  function chooseByText(text, scope = document) {
    const control = choiceByText(text, scope);
    if (!control) return false;
    if (control.tagName === 'OPTION') {
      const select = control.closest('select');
      if (!select) return false;
      reveal(select);
      select.value = control.value;
      select.dispatchEvent(new Event('input', { bubbles: true }));
      select.dispatchEvent(new Event('change', { bubbles: true }));
      return select.value === control.value;
    }
    return chooseControl(control);
  }
  function fillSignature() {
    const signature = $('input[name="signature3"]');
    if (!signature || signature.value.trim()) return;
    const recommender = $$('tr').find(row => row.querySelector('th')?.textContent.trim() === 'Recommender')?.querySelector('td')?.textContent.trim() || 'Ronnie Howard';
    signature.value = recommender;
    signature.dispatchEvent(new Event('input', { bubbles: true }));
    signature.dispatchEvent(new Event('change', { bubbles: true }));
    signature.parentElement?.classList.add('rrh-signature');
  }
  function arrangeLetter() {
    const letter = $$('.form_question[data-export="sys:reference_stream"]').find(question => /you may upload a letter of recommendation here/i.test(question.textContent));
    letter?.closest('.form_page')?.classList.add('rrh-letter-page');
  }
  function enableLetter() {
    const letter = $$('.form_question[data-export="sys:reference_stream"]').find(question => /you may upload a letter of recommendation here/i.test(question.textContent));
    if (!letter) return;
    letter.closest('.form_page')?.classList.remove('hidden');
    letter.querySelectorAll('input,textarea').forEach(reveal);
  }
  function arrangeSubmission() {
    if ($('#rrh-submit-panel')) return;
    const heading = $$('h3.sys_refer').find(node => normalized(node.textContent) === 'submission');
    const container = $('.form_container');
    if (!heading || !container) return;
    const panel = document.createElement('section');
    panel.id = 'rrh-submit-panel';
    let node = heading;
    while (node) {
      const next = node.nextElementSibling;
      panel.append(node);
      if (node.classList.contains('action')) break;
      node = next;
    }
    container.before(panel);
  }
  function collapseStandardSelections() {
    if ($('#rrh-standard-selections')) return;
    const selected = [
      $('input[data-text="Academic"]'),
      choiceByText('1-3 years') || choiceByText('1 - 3 Years'),
      choiceByText('Undergraduate Student'),
      choiceByText('Teacher (one class)'),
      ...$$('input[type="radio"][data-text="Strong"]'),
      $('select option[data-text="Recommend"]')
    ].map(control => control?.closest('.form_question')).filter(Boolean);
    const questions = [...new Set(selected)].sort((a, b) => a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1);
    if (!questions.length) return;
    const frame = document.createElement('details');
    frame.id = 'rrh-standard-selections';
    frame.innerHTML = '<summary>Standard selections — review or change</summary>';
    questions[0].before(frame);
    questions.forEach(question => frame.append(question));
    frame.open = false;
  }
  function arrangeFinalPanels() {
    if ($('#rrh-final-grid')) return;
    const letterPage = $('.rrh-letter-page');
    const submission = $('#rrh-submit-panel');
    const container = $('.form_container');
    if (!letterPage || !submission || !container) return;
    const grid = document.createElement('section');
    grid.id = 'rrh-final-grid';
    container.before(grid);
    grid.append(letterPage, submission);
  }
  async function applyChoices() {
    if (running || complete) return;
    running = true;
    try {
      status('Selecting Academic…');
      const academic = await waitFor('input[data-text="Academic"]');
      if (!chooseControl(academic)) throw new Error('Academic was not found.');
      // Slate renders the years field as a SELECT, while its exact surrounding
      // question text varies. Locate choices directly instead of relying on it.
      if (!chooseByText('1-3 years') && !chooseByText('1 - 3 Years')) throw new Error('The 1–3 years option was not found.');
      if (!chooseByText('Undergraduate Student')) throw new Error('Undergraduate Student was not found.');
      if (!chooseByText('Teacher (one class)')) throw new Error('Teacher (one class) was not found.');
      const strong = await waitFor('input[type="radio"][data-text="Strong"]');
      if (!strong) throw new Error('The rating fields were not found.');
      $$('input[type="radio"][data-text="Strong"]').forEach(chooseControl);
      const overall = await waitFor('select option[data-text="Recommend"]');
      const select = overall?.parentElement;
      if (!select) throw new Error('The overall recommendation control was not found.');
      reveal(select);
      select.value = overall.value;
      select.dispatchEvent(new Event('input', { bubbles: true }));
      select.dispatchEvent(new Event('change', { bubbles: true }));
      fillSignature();
      arrangeLetter();
      enableLetter();
      collapseStandardSelections();
      arrangeFinalPanels();
      complete = true;
      status('Standard choices applied. Please review the recommendation before submitting.');
    } catch (error) {
      status(`Not ready yet: ${error.message}`);
    } finally { running = false; }
  }
  function install() {
    const pages = $('.form_pages'), title = $('form > h1');
    if (!pages || !title) return false;
    pages.classList.add('rrh-form');
    arrangeLetter();
    fillSignature();
    arrangeSubmission();
    if (!$('#rrh-tools')) {
      const tools = document.createElement('section');
      tools.id = 'rrh-tools';
      tools.innerHTML = '<strong>Recommendation helper</strong><button class="rrh-button" id="rrh-fill" type="button">Apply standard choices</button><span id="rrh-status">Preparing Slate form…</span>';
      document.body.append(tools);
      $('#rrh-fill').addEventListener('click', applyChoices);
    }
    return true;
  }
  async function start() {
    for (let attempt = 0; attempt < 20 && !install(); attempt++) await pause(100);
    await pause(900); // Let Slate attach its own conditional-field handlers first.
    applyChoices();
  }
  start();
})();
