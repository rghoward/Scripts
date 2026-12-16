const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
let browser;
before(async () => { browser = await chromium.launch({ headless: true }); });
after(async () => { await browser?.close(); });
async function fixture(width, height) {
 const page = await browser.newPage({ viewport: { width, height } });
 const names = ['Alex Rivera','Jordan Lee','Morgan Chen','Sam Taylor','Casey Patel','Riley Brooks'];
 await page.setContent(`<html><head><style>body{margin:0;background:#edf1f5;font:14px system-ui;color:#142e40}header{background:#142e40;color:white;padding:18px 36px}main{max-width:1150px;margin:28px auto;padding:0 20px}xe-data-table{display:block}table{width:100%;border-collapse:collapse;background:white}td,th{text-align:left;padding:12px}button,select{font:inherit}#saveButton{padding:12px 28px;background:#173f59;color:white;border:0;border-radius:6px;margin-top:20px}.fixture-course{display:block}</style></head><body><header>FACULTY GRADE ENTRY <span style="float:right;color:#bfcbd3">Design preview · fictional students</span></header><main><div class="preview-workflow"><div class="component-top"><div class="app-header" style="padding:12px">Final grades</div><div class="component-content fixture-course"><xe-data-table table-id="finalCourseDetailGrid"><div class="table-main"><table><tbody><tr><td data-name="courseTitle">Introduction to Design</td><td data-name="term">202608 - Fall 2026</td><td data-name="courseReferenceNumber">12345</td><td data-name="subject">DES · Design</td><td data-name="courseDisplayValue">1101</td><td data-name="sequenceNumber">A</td><td data-name="rolledStatus">Not Started</td><td data-name="gradedStatus">Not Started</td></tr></tbody></table></div></xe-data-table></div></div><div class="component-bottom"><form class="component-content"><xe-data-table table-id="finalGradeCourseRosterDetail"><div class="table-head" style="min-height:90px"><div class="caption">Enter Grades</div><div class="filters"><div class="column-filter-container"><button type="button" class="column-filter-button" aria-label="Columns">⋮</button></div><div class="search-container"><input aria-label="Banner roster search" placeholder="Search"></div></div></div><div class="table-main"><table><thead><tr><th>Student</th><th>Student ID</th><th>Final grade</th></tr></thead><tbody>${names.map((name,i)=>`<tr><td data-name="personFullName"><span class="ng-hide" style="display:none">${name}</span><a class="personNameLink" data-crn="12345" data-term="202608">${name}</a></td><td data-name="bannerId">90000000${i}</td><td data-name="grade"><grade gradetype="final"><dropdown><div class="dropdown-container" style="width:350px"><select class="select-dropdown" ng-model="row.grade"><option value=""></option>${['A','B','C','D','F','I'].map(g=>`<option>${g}</option>`).join('')}</select></div></dropdown></grade></td><td data-name="gradeMidTerm">S</td><td data-name="rolled"><span role="img" aria-label="Not Rolled"></span></td><td data-name="lastAttendance"><input aria-label="Last attendance date" placeholder="MM/DD/YYYY"></td></tr>`).join('')}</tbody></table></div><div class="results-container" style="display:none">Records Found: 6</div></xe-data-table><div class="component-footer"><button type="button" id="saveButton" disabled>Save</button></div></form></div></div></main></body></html>`);
 await page.evaluate(() => { window.originalSearch = document.querySelector('.search-container input'); window.searchEvents = 0; window.originalSearch.addEventListener('input', () => window.searchEvents++); });
 await page.addScriptTag({ content: fs.readFileSync(path.join(__dirname, 'grade-entry.user.js'), 'utf8') });
 await page.locator('[table-id="finalCourseDetailGrid"] tbody tr').click();
 await page.locator('.ge-grader-pane').waitFor({ state: 'visible' });
 await page.waitForTimeout(200);
 return page;
}
for (const [width, height] of [[1366,768], [1280,800], [1440,900], [1024,768]]) {
 test(`complete student cards fit at ${width}×${height}`, async () => {
  const page = await fixture(width, height);
  try {
   const frame = await page.locator('.ge-student-cards .table-main').boundingBox();
   const card = await page.locator('.ge-student-cards tbody tr').first().boundingBox();
   assert(frame.height >= card.height + 20, `Roster height ${frame.height} must show full card height ${card.height}`);
   assert(frame.y + frame.height <= height - 58, 'Roster ends above pinned Save');
   assert(await page.evaluate(() => document.documentElement.scrollHeight <= innerHeight + 2), 'Desktop fits without page scrolling');
   assert.equal(await page.locator('.ge-student-cards .table-head').isHidden(), true);
   const toolbar = await page.locator('.ge-student-tools').boundingBox(); assert(toolbar.height <= 42, 'Roster toolbar is one compact line');
   await page.locator('[data-role="banner-controls"] input').fill('Alex');
   assert.equal(await page.evaluate(() => window.originalSearch === document.querySelector('[data-role="banner-controls"] input')), true);
   assert.equal(await page.evaluate(() => window.searchEvents), 1, 'Original search handler survives moving');
   await page.locator('[data-action="upload"]').click();
   await page.locator('[data-import="preview"]').click();
   assert.match(await page.locator('[data-import="message"]').textContent(), /clear Banner/);
  } finally { await page.close(); }
 });
}
