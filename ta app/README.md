# GT TA Hiring Toolkit

Install `gt-ta-hiring-toolkit.user.js` in Tampermonkey. It is a generated file;
make changes under `src/` instead of editing the bundle directly.

## Source layout

```text
src/
├── core/
│   └── runtime.js              Feature registration and safe startup
├── theme/
│   └── shared.js               Shared design tokens and global styles
└── features/
    ├── page-enhancer/
    ├── landing-page/
    ├── instructor-home/
    ├── my-courses/
    ├── instructor-dashboard/
    └── power-tools/
```

Each feature owns its page detection, behavior, and component-specific styles.
The runtime starts features independently, so an error in one feature is logged
without preventing the others from starting.

## Build and validate

From this directory, run:

```sh
python3 build_toolkit.py
node --check gt-ta-hiring-toolkit.user.js
node tests/head-ta-allocation.test.cjs
```

After rebuilding, update the installed Tampermonkey script with the generated
`gt-ta-hiring-toolkit.user.js`. Do not enable old individual scripts alongside
the toolkit.

## Add a feature

1. Create `src/features/<feature-name>/index.js`.
2. Give the feature its own narrow page guard and duplicate-initialization guard.
3. Add one `Feature(...)` entry to `FEATURES` in `build_toolkit.py`.
4. Rebuild and run the syntax check.

Keep shared infrastructure small. UI or behavior used by only one feature should
stay inside that feature until a second feature genuinely needs it.

## Staffing policy assumptions

Authorized Head UTAs are tracked separately from regular allocation on the ranking
page, dashboard checks, and reports. SCI policy excludes them from staffing ratios
for courses with at least 120 students. These views do not have enrollment and
verified instructor inputs to validate Head UTA eligibility or the permitted count;
they assume the program authorizes Head selections separately. Senior UTAs remain
in the regular allocation.

The existing returning/new estimates assume returning means paid, new means unpaid,
and allocation is the full 1:20 staffing level for a UTA-only course. The policy
defines paid/unpaid ratios, not returning/new quotas. These estimates do not verify
paid status, mixed GTA/UTA course rules, enrollment projections, the 90% initial
hiring phase, or integer rounding. Confirm those inputs with the program before
treating the estimates as hiring limits.
