const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
let browser, reader;
before(async () => {
  const response = await fetch('https://cdn.sheetjs.com/xlsx-0.20.3/package/dist/xlsx.full.min.js');
  assert(response.ok, 'Pinned Excel reader is available');
  reader = await response.text();
  browser = await chromium.launch({ headless: true });
});
after(async () => { await browser?.close(); });

async function fixture({ notGradable = false } = {}) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  const names = ['Alex Rivera', 'Jordan Lee', 'Morgan Chen', 'Sam Taylor', 'Casey Patel', 'Riley Brooks'];
  const rows = names.map((name, index) => {
    const grade = index === 1 ? 'B' : index >= 3 ? 'A' : '';
    const control = index === 5 ? (notGradable ? '<span ng-if="!row.gradable">Not Gradable</span>' : 'A') : `<grade gradetype="final"><dropdown><div class="dropdown-container"><select ng-model="row.grade" class="select-dropdown" ${index === 3 ? 'disabled' : ''}><option value=""></option>${(index === 4 ? ['S', 'U'] : ['A', 'B', 'C', 'D', 'F', 'I']).map(value => `<option ${grade === value ? 'selected' : ''}>${value}</option>`).join('')}</select></div></dropdown></grade>`;
    return `<tr><td data-name="personFullName"><span class="ng-hide" style="display:none">${name}</span><a class="personNameLink" data-crn="12345" data-term="202608">${name}</a></td><td data-name="bannerId">90000000${index + 1}</td><td data-name="grade">${control}</td><td data-name="lastAttendance"><input ng-model="row.lastAttendance" value="${index === 1 ? '11/01/2026' : ''}" ${index >= 3 ? 'disabled' : ''}></td></tr>`;
  }).join('');
  await page.setContent(`<html><body><form class="component-content"><xe-data-table table-id="finalGradeCourseRosterDetail"><div class="table-main"><table><tbody>${rows}</tbody></table></div><div class="results-container">Records Found: 6</div></xe-data-table><button type="submit" id="saveButton" disabled>Save</button></form></body></html>`);
  await page.evaluate(() => {
    window.events = []; window.saveCalls = 0;
    document.querySelector('form').addEventListener('submit', event => event.preventDefault());
    document.querySelector('#saveButton').addEventListener('click', () => window.saveCalls++);
    document.querySelectorAll('grade select').forEach(select => select.addEventListener('change', () => {
      window.events.push({ grade: select.value, date: select.closest('tr').querySelector('input[ng-model="row.lastAttendance"]').value });
      document.querySelector('#saveButton').disabled = false;
    }));
  });
  await page.addScriptTag({ content: reader });
  await page.addScriptTag({ content: fs.readFileSync(path.join(__dirname, 'grade-entry.user.js'), 'utf8') });
  await page.locator('[data-action="upload"]').click();
  return page;
}
const field = (page, name) => page.locator(`[data-import="${name}"]`);
async function previewText(page, text) {
  await field(page, 'paste').fill(text);
  await field(page, 'preview').click();
}

test('GTID importer', async t => {
  await t.test('default date, custom date, F/I dates before grades, no automatic Save', async () => {
    const page = await fixture();
    try {
      assert.equal(await field(page, 'date').inputValue(), '2026-12-08');
      await field(page, 'date').fill('2026-12-07');
      await previewText(page, 'GTID\tGrade\n900000001\tA\n900000002\tF\n900000003\tI');
      assert.match(await field(page, 'message').textContent(), /3 ready/);
      assert.match(await field(page, 'preview-table').textContent(), /12\/07\/2026/);
      if (process.env.GRADE_IMPORT_PREVIEW_PATH) await page.screenshot({ path: process.env.GRADE_IMPORT_PREVIEW_PATH });
      await field(page, 'apply').click();
      await page.locator('.ge-importer').waitFor({ state: 'detached' });
      assert.equal(await page.locator('.ge-importer').count(), 0);
      assert.deepEqual(await page.evaluate(() => window.events), [{ grade: 'A', date: '' }, { grade: 'F', date: '12/07/2026' }, { grade: 'I', date: '12/07/2026' }]);
      assert.equal(await page.evaluate(() => window.saveCalls), 0);
      await page.locator('[data-action="review"]').click();
      assert.equal(await page.evaluate(() => window.saveCalls), 1);
    } finally { await page.close(); }
  });
  await t.test('duplicates, unknown IDs, disallowed grades and locked rows are skipped', async () => {
    const page = await fixture();
    try {
      await previewText(page, 'Student ID,Final Grade\n900000001,A\n900000001,F\n999999999,B\n900000004,F\n900000005,A\n900000006,A\ninvalid,A\n900000003,C');
      assert.match(await field(page, 'message').textContent(), /1 ready · 7 skipped/);
      assert.match(await field(page, 'preview-table').textContent(), /Duplicate GTID/);
      await field(page, 'apply').click();
      assert.deepEqual(await page.evaluate(() => window.events), [{ grade: 'C', date: '' }]);
    } finally { await page.close(); }
  });
  await t.test('xlsx worksheets, numeric GTIDs and grade normalization', async () => {
    const page = await fixture();
    try {
      const bytes = await page.evaluate(() => {
        const book = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(book, XLSX.utils.aoa_to_sheet([['GTID', 'Grade'], [900000001, 'A']]), 'First');
        XLSX.utils.book_append_sheet(book, XLSX.utils.aoa_to_sheet([['GTID', 'Grade'], [900000003, 'i']]), 'Import this');
        return Array.from(new Uint8Array(XLSX.write(book, { type: 'array', bookType: 'xlsx' })));
      });
      await field(page, 'file').setInputFiles({ name: 'fictional-grades.xlsx', mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', buffer: Buffer.from(bytes) });
      await page.waitForFunction(() => document.querySelector('[data-import="message"]').textContent.startsWith('Loaded'));
      await field(page, 'sheet').selectOption('Import this');
      await field(page, 'preview').click();
      assert.match(await field(page, 'preview-table').textContent(), /900000003/);
      await field(page, 'apply').click();
      assert.deepEqual(await page.evaluate(() => window.events), [{ grade: 'I', date: '12/08/2026' }]);
    } finally { await page.close(); }
  });
  await t.test('attendance-only correction; non-F/I dates stay unchanged', async () => {
    const page = await fixture();
    try {
      await previewText(page, '900000001,F'); await field(page, 'apply').click();
      await page.locator('[data-action="upload"]').click(); await field(page, 'date').fill('2026-12-06');
      await previewText(page, '900000001,F\n900000002,A'); await field(page, 'apply').click();
      assert.equal(await page.locator('tr').nth(0).locator('[ng-model="row.lastAttendance"]').inputValue(), '12/06/2026');
      assert.equal(await page.locator('tr').nth(1).locator('[ng-model="row.lastAttendance"]').inputValue(), '11/01/2026');
      assert.equal(await page.evaluate(() => window.saveCalls), 0);
    } finally { await page.close(); }
  });
  await t.test('date changes invalidate preview; missing date blocks only F/I', async () => {
    const page = await fixture();
    try {
      await previewText(page, '900000001,F'); assert.equal(await field(page, 'apply').isEnabled(), true);
      await field(page, 'date').fill(''); assert.equal(await field(page, 'apply').isDisabled(), true);
      await field(page, 'preview').click(); assert.equal(await field(page, 'apply').isDisabled(), true);
      assert.match(await field(page, 'preview-table').textContent(), /Choose an attendance date/);
      await previewText(page, '900000001,A'); assert.equal(await field(page, 'apply').isEnabled(), true);
    } finally { await page.close(); }
  });
  await t.test('changed roster values require a renewed preview', async () => {
    const page = await fixture();
    try {
      await previewText(page, '900000001,F');
      await page.locator('grade select').first().selectOption('B');
      await field(page, 'apply').click();
      assert.match(await field(page, 'message').textContent(), /changed since your preview/);
      assert.equal(await page.locator('grade select').first().inputValue(), 'B');
      await field(page, 'apply').click(); assert.equal(await page.locator('grade select').first().inputValue(), 'F');
    } finally { await page.close(); }
  });
  await t.test('suggests the active grade column and allows a different column', async () => {
    const page = await fixture();
    try {
      await previewText(page, 'GTID,Midterm Grade,Final Grade\n900000001,F,A');
      assert.equal(await field(page, 'id-column').inputValue(), '0');
      assert.equal(await field(page, 'grade-column').inputValue(), '2');
      await field(page, 'grade-column').selectOption('1');
      assert.equal(await field(page, 'apply').isDisabled(), true);
      await field(page, 'preview').click(); await field(page, 'apply').click();
      assert.deepEqual(await page.evaluate(() => window.events), [{ grade: 'F', date: '12/08/2026' }]);
    } finally { await page.close(); }
  });
  await t.test('matches reordered columns by sample values and verifies samples', async () => {
    const page = await fixture();
    try {
      await previewText(page, 'Person,Result,Campus Number\nAlex Rivera,A,900000001');
      assert.equal(await field(page, 'id-column').inputValue(), '2');
      assert.equal(await field(page, 'grade-column').inputValue(), '1');
      assert.match(await field(page, 'mapping-samples').textContent(), /900000001/);
      assert.equal(await field(page, 'headers').isChecked(), true);
      await field(page, 'apply').click();
      assert.deepEqual(await page.evaluate(() => window.events), [{ grade: 'A', date: '' }]);
    } finally { await page.close(); }
  });
  await t.test('requires distinct, chosen mappings and permits header override', async () => {
    const page = await fixture();
    try {
      await previewText(page, '900000001,A');
      assert.equal(await field(page, 'headers').isChecked(), false);
      await field(page, 'grade-column').selectOption('0');
      await field(page, 'preview').click(); assert.match(await field(page, 'message').textContent(), /different columns/);
      await field(page, 'grade-column').selectOption('');
      await field(page, 'preview').click(); assert.match(await field(page, 'message').textContent(), /Choose and verify/);
      await field(page, 'headers').check();
      await field(page, 'preview').click(); assert.match(await field(page, 'message').textContent(), /headers but no student rows/);
      await field(page, 'headers').uncheck();
      await field(page, 'preview').click(); assert.equal(await field(page, 'apply').isEnabled(), true);
    } finally { await page.close(); }
  });
  await t.test('a malformed first GTID stays in data rather than being mistaken for a header', async () => {
    const page = await fixture();
    try {
      await previewText(page, 'invalid,A\n900000001,B');
      assert.equal(await field(page, 'headers').isChecked(), false);
      assert.match(await field(page, 'message').textContent(), /1 ready · 1 skipped/);
    } finally { await page.close(); }
  });
  await t.test('Not Gradable is neutral, excluded from missing counts, and skipped alongside other-section rows', async () => {
    const page = await fixture({ notGradable: true });
    try {
      assert.match(await page.locator('[data-role="class-context"]').textContent(), /v2\.2\.0/);
      const cards = page.locator('.ge-roster-table tbody tr');
      assert.equal(await cards.nth(5).getAttribute('data-ge-grade-state'), 'not-gradable');
      assert.match(await page.locator('[data-role="student-count"]').textContent(), /2 entered · 3 missing · 1 not gradable/);
      await previewText(page, 'GTID,Grade\n900000001,A\n999999999,B\n900000006,F');
      assert.match(await field(page, 'message').textContent(), /1 ready · 2 skipped/);
      assert.match(await field(page, 'preview-table').textContent(), /Not Gradable/);
      assert.match(await field(page, 'preview-table').textContent(), /not in this class/);
      await field(page, 'apply').click();
      await page.locator('.ge-importer').waitFor({ state: 'detached' });
      assert.deepEqual(await page.evaluate(() => window.events), [{ grade: 'A', date: '' }]);
      await page.locator('.ge-student-tools [data-action="missing-grades"]').click();
      assert.equal(await cards.nth(5).isHidden(), true);
      assert.equal(await page.locator('.ge-roster-table tr[data-ge-grade-state="missing"]:visible').count(), 2);
      assert.equal(await page.evaluate(() => window.saveCalls), 0);
    } finally { await page.close(); }
  });
  await t.test('locked empty grades are not counted as actionable missing grades', async () => {
    const page = await fixture();
    try {
      await field(page, 'close').click();
      await page.evaluate(() => { const row = document.querySelectorAll('.ge-roster-table tbody tr')[3]; const select = row.querySelector('select'); select.value = ''; select.dispatchEvent(new Event('change', { bubbles: true })); });
      await page.waitForFunction(() => document.querySelectorAll('.ge-roster-table tbody tr')[3].dataset.geGradeState === 'locked');
      await page.locator('.ge-student-tools [data-action="missing-grades"]').click();
      assert.equal(await page.locator('.ge-roster-table tbody tr').nth(3).isHidden(), true);
      assert.match(await page.locator('[data-role="student-count"]').textContent(), /1 locked/);
    } finally { await page.close(); }
  });
  await t.test('partial roster cannot import; cancel never writes', async () => {
    const page = await fixture();
    try {
      await page.evaluate(() => document.querySelector('.results-container').textContent = 'Records Found: 310');
      await previewText(page, '900000001,A'); assert.equal(await field(page, 'apply').isDisabled(), true);
      assert.match(await field(page, 'message').textContent(), /entire roster/);
      await field(page, 'close').click(); assert.deepEqual(await page.evaluate(() => window.events), []);
    } finally { await page.close(); }
  });
});
