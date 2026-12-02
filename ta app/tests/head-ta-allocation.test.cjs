const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.resolve(__dirname, '..');
function source(feature) {
  return fs.readFileSync(path.join(root, 'src/features', feature, 'index.js'), 'utf8');
}
function extract(text, name, next) {
  return text.slice(text.indexOf(`    function ${name}(`), text.indexOf(`    function ${next}(`));
}

// Exercise the actual ranking-page DOM counting and summary rendering.
const power = source('power-tools');
const candidate = isNew => ({ querySelector: () => isNew ? {} : null });
const lists = { headTAList: [candidate(false), candidate(true)] };
const summary = {};
const document = { getElementById(id) {
  if (id === 'allocation') return { querySelector: () => null };
  if (id === 'taPlacementSummary') return summary;
  return lists[id] ? { querySelectorAll: () => lists[id] } : null;
}};
const ranking = vm.createContext({ document, allocationCapacity: 15 });
vm.runInContext('function isNewTA(li) { return !!li.querySelector(".newTA"); }' +
  extract(power, 'countIn', 'refreshInlineButtons'), ranking);
function refresh() { vm.runInContext('updateAllocationSummary()', ranking); }
function card(label, value) {
  assert.ok(summary.innerHTML.replace(/>\s+</g, "><").includes(`<span>${label}</span><strong>${value}</strong>`), label);
}
refresh();
card('Regular TAs placed', 0);
card('Spots remaining', 15);
assert.ok(!summary.innerHTML.includes('undefined') && !summary.innerHTML.includes('NaN'));
lists.acceptedList = Array.from({length: 10}, () => candidate(false));
lists.offeredList = Array.from({length: 5}, () => candidate(true));
refresh();
card('Regular TAs placed', 15);
card('Spots remaining', 0);
assert.equal(summary.className, '');
lists.preferredList = [candidate(true)];
refresh();
card('Over allocation', 1);
assert.equal(summary.className, 'taAllocationOver');

// Both manager surfaces must agree: 15 regular TAs plus 2 heads is full, not over.
const records = [
  ...Array.from({length: 10}, () => ({status: 'Accepted', taType: 'Returning'})),
  ...Array.from({length: 5}, () => ({status: 'Offered', taType: 'New'})),
  {status: 'Head TA', taType: 'Returning'}, {status: 'Head TA', taType: 'New'}
].map(row => ({course: 'CS2050', ...row}));
const reportContext = vm.createContext({ courseKey: value => value });
vm.runInContext(extract(source('manager-reports'), 'summarizeCourses', 'courseKey'), reportContext);
assert.equal(typeof reportContext.summarizeCourses, 'function');
const allocations = new Map([['CS2050', {course: 'CS2050', allocation: 15}]]);
let result = reportContext.summarizeCourses(records, allocations)[0];
assert.equal(result.headTAs, 2);
assert.equal(result.committed, 15);
assert.equal(result.remaining, 0);
assert.equal(result.level, 'OK');
records.push({course: 'CS2050', status: 'Offered', taType: 'New'});
result = reportContext.summarizeCourses(records, allocations)[0];
assert.equal(result.level, 'Problem');
assert.match(result.issues, /Possible over-hire: 16/);

const dashboard = vm.createContext({
  clean: value => value, courseKey: value => value, newestSemester: 'Spring 2027',
  courses: [{id: 1, semester: 'Spring 2027', courseName: 'CS2050', capacity: 15}]
});
vm.runInContext(extract(source('my-courses'), 'buildStaffingChecks', 'courseKey'), dashboard);
const statuses = {'Accepted': 'ACCEPT', 'Offered': 'OFFER', 'Head TA': 'HEADTA'};
const rows = records.slice(0, -1).map(row => ({
  Semester: 'Spring 2027', Course: row.course, Status: statuses[row.status],
  TABefore: row.taType === 'Returning' ? 'YES' : 'NO'
}));
result = dashboard.buildStaffingChecks(rows).get(1);
assert.equal(result.headTAs, 2);
assert.equal(result.committed, 15);
assert.equal(result.remaining, 0);
assert.equal(result.level, 'ok');
rows.push({Semester: 'Spring 2027', Course: 'CS2050', Status: 'OFFER', TABefore: 'NO'});
result = dashboard.buildStaffingChecks(rows).get(1);
assert.equal(result.level, 'problem');
assert.match(result.issues.join('; '), /Possible over-hire: 16/);
console.log('Head TA allocation regression checks passed for ranking, reports, and dashboard.');
