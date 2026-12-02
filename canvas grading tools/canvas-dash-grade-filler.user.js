// ==UserScript==
// @name         Canvas Gradebook — Review Visible “–” Grades
// @namespace    https://gatech.instructure.com/
// @version      1.1.0
// @description  Immediately reviews the visible ungraded Canvas gradebook cells and fills grades through Canvas's normal cell editor.
// @author       Ronnie Howard
// @match        https://gatech.instructure.com/courses/*/gradebook*
// @run-at       document-idle
// @grant        none
// ==/UserScript==

(() => {
  'use strict';
  if (!location.pathname.match(/^\/courses\/\d+\/gradebook/) || document.querySelector('#canvas-dash-grade-filler')) return;

  const button = document.createElement('button');
  button.id = 'canvas-dash-grade-filler';
  button.type = 'button';
  button.textContent = 'Review visible – grades';
  button.title = 'Prompt for each ungraded grade currently visible in the gradebook';
  button.style.cssText = 'position:relative!important;z-index:1;display:inline-block!important;margin:0 8px 0 0!important;padding:7px 11px;border:1px solid #176b9f;border-radius:6px;background:#fff;color:#125a87;box-shadow:0 1px 4px rgba(0,0,0,.16);font:600 14px system-ui,-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;cursor:pointer;white-space:nowrap';

  const wait = milliseconds => new Promise(resolve => setTimeout(resolve, milliseconds));
  const event = (type, options = {}) => new MouseEvent(type, { bubbles: true, cancelable: true, view: window, ...options });
  const key = name => new KeyboardEvent('keydown', { key: name, code: name, bubbles: true, cancelable: true });
  const cellIsDash = cell => {
    const grade = cell.querySelector('.Grid__GradeCell__Content .Grade');
    return grade && ['', '-', '–'].includes(grade.textContent.trim());
  };
  const assignmentName = cell => {
    const id = [...cell.classList].find(name => /^assignment_\d+$/.test(name));
    return id ? document.querySelector(`.slick-header-column.${id}`)?.title || id.replace('assignment_', 'Assignment ') : 'Assignment';
  };
  const studentName = cell => {
    const row = cell.closest('.slick-row');
    return row?.querySelector('.slick-cell.primary-column .student-name, .slick-cell.primary-column [data-testid="student-name"], .slick-cell.primary-column')?.textContent.replace(/\s+/g, ' ').trim() || 'Student';
  };

  async function enterGrade(cell, value) {
    cell.scrollIntoView({ block: 'center', inline: 'center' });
    cell.dispatchEvent(event('dblclick'));
    await wait(80);
    const input = cell.querySelector('input,textarea') || document.activeElement?.matches('input,textarea') && document.activeElement;
    if (!input) throw new Error('Canvas did not open its grade editor for this cell.');
    input.focus();
    input.value = value;
    input.dispatchEvent(new Event('input', { bubbles: true }));
    input.dispatchEvent(new Event('change', { bubbles: true }));
    input.dispatchEvent(key('Enter'));
    for (let attempt = 0; attempt < 20; attempt++) {
      await wait(100);
      if (!input.isConnected || !cell.querySelector('input,textarea')) return;
    }
    throw new Error('Canvas did not finish saving this grade.');
  }

  async function review() {
    // SlickGrid virtualizes its rows. Snapshot only what is currently rendered so the first prompt is instant.
    const cells = [...document.querySelectorAll('#gradebook_grid .slick-cell.assignment')].filter(cellIsDash);
    if (!cells.length) return alert('No visible ungraded “–” cells were found. Scroll to the students/assignments you want, then try again.');
    button.disabled = true;
    let saved = 0, skipped = 0;
    try {
      for (let index = 0; index < cells.length; index++) {
        const cell = cells[index];
        if (!cell.isConnected || !cellIsDash(cell)) continue;
        const answer = prompt(`Visible ungraded cell ${index + 1} of ${cells.length}\n\nStudent: ${studentName(cell)}\nAssignment: ${assignmentName(cell)}\n\nEnter a numeric grade to fill it. Leave blank to skip. Type STOP to end.`, '');
        if (answer === null || answer.trim().toUpperCase() === 'STOP') break;
        const value = answer.trim();
        if (!value) { skipped++; continue; }
        if (!/^-?(?:\d+\.?\d*|\.\d+)$/.test(value)) {
          alert('Enter a numeric grade, leave blank to skip, or type STOP.');
          index--;
          continue;
        }
        if (!confirm(`Fill ${value} for ${studentName(cell)} — ${assignmentName(cell)}?`)) { skipped++; continue; }
        button.textContent = `Filling ${index + 1}/${cells.length}…`;
        await enterGrade(cell, value);
        saved++;
      }
      alert(`Finished this visible section: ${saved} grade${saved === 1 ? '' : 's'} filled; ${skipped} skipped. Scroll and run it again for another section.`);
    } catch (error) {
      alert(`Review stopped: ${error.message}`);
    } finally {
      button.disabled = false;
      button.textContent = 'Review visible – grades';
    }
  }

  button.addEventListener('click', review);
  function mount() {
    const upload = document.querySelector('#ctsu-launch');
    if (upload && button.nextElementSibling !== upload) upload.before(button);
  }
  mount();
  new MutationObserver(mount).observe(document.documentElement, { childList: true, subtree: true });
})();
