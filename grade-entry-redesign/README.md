# Better Faculty Grade Entry

A Tampermonkey userscript for Georgia Tech's Banner Faculty Grade Entry page. It adds a compact Classes → Grader workflow with course cards, student cards, full-roster loading, and group grade entry.

## Install

1. Install Tampermonkey in your browser.
2. Open [the userscript](https://raw.githubusercontent.com/rghoward/Scripts/main/grade-entry-redesign/grade-entry.user.js) and choose **Install**. If your browser displays the source, create a new Tampermonkey script, paste the file, and save.
3. Reload Faculty Grade Entry. If replacing a previous version, save any pending grades first and replace the existing script rather than installing a second copy.

The workspace shows its script version beside the heading or course details. If an older behavior persists, check that version after updating the existing script in the browser where Tampermonkey is installed, then reload Banner.

The script runs on HTTPS Georgia Tech pages under `/FacultySelfService/`. Its update links point to this repository.

## Use

- **Classes:** a compact left panel holds course search, term, and grading-status filters; course cards use the full-height area to the right. The term defaults to the calendar semester: spring January–April, summer May–July, fall August–December. Change the term when grading another period. Search by course, title, section, or CRN, and filter by grading status. Click anywhere on a course card, or focus it and press Enter or Space, to open Grader.
- **Grader:** the script automatically requests the full roster using Banner's page-size controls, including class sizes over 100 when Banner supports them. On desktop, grading tools occupy a narrow, independently scrollable left panel, leaving the full height beside it for student cards. Banner’s search and column controls share the compact student-count/filter toolbar instead of a separate Enter Grades header. The student cards scroll independently within the desktop workspace. **Use original view** in the Grader toolbar restores Banner’s table, search, and grade controls; **Use card view** returns to the redesigned workspace. Switching views or switching between Classes and Grader preserves the current roster and edits. Midterm/Final/Gradebook and Classes/Grader share one compact navigation row. Repeated Banner title and breadcrumb rows are hidden on the grading workspace, while Banner’s main account/tools header remains available; native titles return on other Banner views.
- **Class default:** choose a grade and fill blank grades, or explicitly choose to replace existing editable grades. This applies across the loaded class, regardless of search and visibility filters.
- **Group overrides:** type a name or ID, use the arrow keys to choose a result, and press Enter to add the student as a removable chip. Repeat to build a group, or check student cards. Choose a group grade and apply it. This replaces existing grades for the selected group, including members hidden by a filter.
- **Student cards:** show Banner's displayed column fields and retain its grade dropdowns and attendance inputs. Green means a grade is entered; red means an editable grade is blank. Banner’s **Not Gradable** students have neutral gray cards and their own label. They are excluded from entered and missing counts. Empty locked grades also have a separate gray state. **Missing grades only** filters the roster to blank grades for the active final or midterm grading mode. Group search can still find graded students for overrides.
- **Import grades:** opens the two-column importer described below. **Banner importer…** inside that dialog still opens the original workflow when available.
- **Save:** the pinned **Save grades** button invokes Banner's existing Save control and validation. Entering a grade or turning a card green does not itself save it.

## Import by GTID

Click **Import grades** in Grader. Upload `.xlsx`, `.xls`, `.csv`, or `.tsv`, or paste two columns from Excel. Choose the worksheet if the workbook contains more than one.

```csv
GTID,Grade
900000001,A
900000002,F
900000003,I
```

Only GTID and grade are needed; extra columns can stay in the sheet. The importer suggests matches from headers and sample values. Verify or change **GTID column** and **Grade column** using their dropdowns and sample values, and adjust **First row contains column headers** when necessary. For a final-grade roster, an explicitly named Final Grade column takes precedence over Midterm Grade; you can select either yourself. A column must be chosen for each field, and they must be different. The header row is optional. GTIDs must contain nine digits. Grades are normalized to uppercase and must be offered in that student's Banner dropdown.

The editable **Attendance date for F and I** picker defaults to **December 8, 2026** for Fall 2026, the last instructional day. Other terms require a chosen date. Preview shows the actual date that will be written. For F and I rows, the chosen date replaces the current last attendance date before the grade is entered. Attendance dates for other grades remain unchanged. Use the selected date for students who attended through that date and adjust individual dates before Save when needed.

Click **Preview import** to review names, old and new grades, dates, and ready/skipped results. Only ready rows are applied. One CSV can contain multiple sections: GTIDs not present in the selected class are shown as skipped, while valid matches are applied. Open each section and import the same file there. Students marked Not Gradable are also skipped. Duplicate GTIDs, unknown students, unavailable grades, locked records, and F/I rows without an editable attendance date are skipped. Uncertain mappings can be selected manually; changing either mapping invalidates the old preview. If roster values change after preview, the importer asks you to review an updated preview before applying.

Click **Apply ready rows**, review the student cards, and click **Save grades**. Importing never automatically saves. Files are read in the browser; student data is not uploaded to a separate service or stored by the script. Tampermonkey loads the pinned SheetJS 0.20.3 Excel reader as a script dependency.

## Behavior and limits

Bulk entry remains disabled until the whole class is loaded and Banner's own roster search is clear. Unsupported grades and disabled inputs are skipped. Automatic loading does not reload a roster with detected unsaved edits. If Banner caps the returned roster, retry loading or use its import workflow.

The script keeps its selections in page memory and does not store student records, grades, passwords, or tokens. Reloading still follows Banner's normal unsaved-edit behavior. Banner controls attendance requirements, incomplete-grade processing, and the final save result.

Validated against supplied Banner HTML and a fictional browser fixture, including a simulated 310-student roster, group selection and overrides, grade filters, keyboard course selection, dropdown containment, and desktop window sizing. Live behavior depends on the institution's Banner version and settings.

## Importer checks

```sh
npm ci
npx playwright install chromium
npm test
```

Tests use fictional student records and fetch the same pinned Excel reader used by the script. Layout checks verify complete student and course cards remain visible at common laptop window sizes, the redundant header stays hidden, and moving Banner’s controls preserves its search handler and import filtering guard. Importer checks cover XLSX worksheets and numeric IDs, pasted CSV/TSV, date overrides, F/I attendance entry before grade changes, duplicate/unknown/locked records, automatic and manual column mapping, header overrides, stale previews, partial rosters, and explicit Save behavior.

## Previews

These previews use fictional courses and students.

![Course cards](course-cards-preview.png)

![Compact grader and student cards](desktop-preview.png)

![Two-column grade importer](importer-preview.png)
