const { test } = require('node:test');
const assert = require('node:assert/strict');
const { eligible, fingerprint, makePlan, payload, safeURL, hasContent, canEditComment, commentVersion } = require('./canvas-team-grader.user.js');
const assignment = { group_category_id: 5, grade_group_students_individually: true, grading_type: 'points' };
const users = [{ id: 1, display_name: 'Alice' }, { id: 2, display_name: 'Bob' }, { id: 3, display_name: 'Carol' }];
const submissions = () => new Map(users.map(u => [String(u.id), { user_id: u.id, score: 80, excused: false, submission_comments: [] }]));
const draft = () => ({ team: '70', teamMax: '80', shared: 'Good team work', rows: {
  1: { selected: true, points: '20', comment: 'Good presentation' },
  2: { selected: true, points: '', comment: 'Please contribute more' },
  3: { selected: false, points: '10', comment: 'Do not send' }
} });

test('accepts only individual-graded group assignments with numeric grading', () => {
  eligible(assignment);
  for (const patch of [{ group_category_id: null }, { grade_group_students_individually: false }, { anonymous_grading: true }, { moderated_grading: true }, { grading_type: 'pass_fail' }]) {
    assert.throws(() => eligible({ ...assignment, ...patch }));
  }
});
test('combines points and shared feedback without leaking individual comments', () => {
  const plan = makePlan(draft(), users, submissions(), 100);
  assert.deepEqual(plan.map(p => [p.id, p.score]), [['1', 90], ['2', 70]]);
  assert.match(plan[0].comment, /Good team work/);
  assert.match(plan[0].comment, /Good presentation/);
  assert.doesNotMatch(plan[0].comment, /contribute more/);
  assert.doesNotMatch(plan[1].comment, /Good presentation/);
});
test('derives the individual maximum from the assignment total and supports zero and decimals', () => {
  const d = draft(); d.teamMax = '80.5'; d.team = '70.1'; d.rows[1].points = '19.2';
  assert.equal(makePlan(d, users, submissions(), 100)[0].score, 89.3);
  d.team = '0'; d.rows[1].points = '0';
  assert.equal(makePlan(d, users, submissions(), 100)[0].score, 0);
  d.rows[1].points = '20';
  assert.throws(() => makePlan(d, users, submissions(), 100), /between 0 and 19.5/);
});
test('feedback-only writes omit the grade and force individual comment scope', () => {
  const d = draft(); d.team = ''; d.rows[1].points = '';
  const p = makePlan(d, users, submissions(), 100)[0], body = payload(p);
  assert.equal(body.has('submission[posted_grade]'), false);
  assert.equal(body.get('comment[group_comment]'), 'false');
  assert.equal(body.get('comment[text_comment]'), p.comment);
});
test('grade-only writes do not append empty comments and explicitly use points', () => {
  const d = draft(); d.shared = ''; d.rows[1].comment = ''; d.includeBreakdown = false;
  const body = payload(makePlan(d, users, submissions(), 100)[0]);
  assert.equal(body.get('submission[posted_grade]'), '90');
  assert.equal(body.get('prefer_points_over_scheme'), 'true');
  assert.equal(body.has('comment[text_comment]'), false);
});
test('never grades excused, unassigned, missing, or deselected submissions', () => {
  const s = submissions(); s.get('1').excused = true; s.get('2').assignment_visible = false;
  assert.throws(() => makePlan(draft(), users, s, 100), /at least one/);
  s.delete('1'); s.delete('2'); assert.throws(() => makePlan(draft(), users, s, 100), /at least one/);
});
test('rejects malformed scores, negative totals and out-of-range portions before writes', () => {
  for (const value of ['80%', 'NaN', 'Infinity', '1e3', 'abc', '-20']) {
    const d = draft(); d.rows[1].points = value;
    assert.throws(() => makePlan(d, users, submissions(), 100));
  }
  const d = draft(); d.teamMax = '101';
  assert.throws(() => makePlan(d, users, submissions(), 100), /team maximum/);
  d.teamMax = '60';
  assert.throws(() => makePlan(d, users, submissions(), 100), /team score/);
  d.team = ''; d.rows[1].points = '10'; assert.throws(() => makePlan(d, users, submissions(), 100), /team score/);
});
test('detects concurrent grades, attempts, comments, excusal and assignment visibility changes', () => {
  const sub = submissions().get('1'), before = fingerprint(sub);
  for (const patch of [{ score: 90 }, { attempt: 2 }, { excused: true }, { assignment_visible: false }, { submission_comments: [{ id: 1, comment: 'new' }] }]) {
    assert.notEqual(fingerprint({ ...sub, ...patch }), before);
  }
});

test('score breakdown matches each student and can be switched off', () => {
  const d = draft(), plan = makePlan(d, users, submissions(), 100);
  assert.match(plan[0].comment, /Team: 70\/80 · Individual: 20\/20 · Total: 90\/100/);
  assert.match(plan[1].comment, /Individual: 0\/20 · Total: 70\/100/);
  d.includeBreakdown = false;
  assert.doesNotMatch(makePlan(d, users, submissions(), 100)[0].comment, /Score breakdown/);
  d.team = ''; d.rows[1].points = ''; d.includeBreakdown = true;
  assert.doesNotMatch(makePlan(d, users, submissions(), 100)[0].comment, /Score breakdown/);
});
test('preview links allow web URLs and reject executable URLs', () => {
  assert.equal(safeURL('/courses/1/files/2', 'https://canvas.example'), 'https://canvas.example/courses/1/files/2');
  assert.equal(safeURL('https://example.com/work', 'https://canvas.example'), 'https://example.com/work');
  for (const value of ['javascript:alert(1)', 'data:text/html,hi', 'file:///etc/passwd', 'blob:https://canvas.example/id']) assert.equal(safeURL(value, 'https://canvas.example'), '');
});
test('progress treats maxima alone as untouched and scores or comments as draft content', () => {
  assert.equal(hasContent({ teamMax: '80', rows: {} }), false);
  assert.equal(hasContent({ team: '0', rows: {} }), true);
  assert.equal(hasContent({ shared: 'A comment', rows: {} }), true);
  assert.equal(hasContent({ rows: { 1: { comment: 'Feedback' } } }), true);
});

test('only the verified author gets comment editing controls', () => {
  const own = { id: 101, author_id: 42, comment: 'Feedback' };
  assert.equal(canEditComment(own, '42'), true);
  assert.equal(canEditComment(own, '1'), false);
  assert.equal(canEditComment(own, ''), false);
  assert.equal(canEditComment({ ...own, id: 'bad/id' }, '42'), false);
  assert.equal(canEditComment({ ...own, comment: null }, '42'), false);
  assert.equal(canEditComment({ id: 101, author: { id: 42 }, comment: 'Feedback' }, '42'), true);
});
test('comment conflict checks include identity, author, text and edit timestamp', () => {
  const own = { id: 101, author_id: 42, comment: 'Feedback' }, before = commentVersion(own);
  for (const patch of [{ id: 102 }, { author_id: 1 }, { comment: 'Revised' }, { edited_at: '2026-11-17T10:00:00Z' }]) assert.notEqual(commentVersion({ ...own, ...patch }), before);
  assert.equal(commentVersion({ ...own, id: '101', author_id: '42', edited_at: null }), before);
});
