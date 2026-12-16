# Better Faculty Grade Entry

A Tampermonkey userscript for Georgia Tech's Banner Faculty Grade Entry page. It adds a compact Classes → Grader workflow with course cards, student cards, full-roster loading, and group grade entry.

## Install

1. Install Tampermonkey in your browser.
2. Open [the userscript](https://raw.githubusercontent.com/rghoward/Scripts/main/grade-entry-redesign/grade-entry.user.js) and choose **Install**. If your browser displays the source, create a new Tampermonkey script, paste the file, and save.
3. Reload Faculty Grade Entry. If replacing a previous version, save any pending grades first and replace the existing script rather than installing a second copy.

The script runs on HTTPS Georgia Tech pages under `/FacultySelfService/`. Its update links point to this repository.

## Use

- **Classes:** the term defaults to the calendar semester: spring January–April, summer May–July, fall August–December. Change the term when grading another period. Search by course, title, section, or CRN, and filter by grading status. Click anywhere on a course card, or focus it and press Enter or Space, to open Grader.
- **Grader:** the script automatically requests the full roster using Banner's page-size controls, including class sizes over 100 when Banner supports them. The student cards scroll independently within the desktop workspace. Switching between Classes and Grader preserves the current roster and edits.
- **Class default:** choose a grade and fill blank grades, or explicitly choose to replace existing editable grades. This applies across the loaded class, regardless of search and visibility filters.
- **Group overrides:** type a name or ID, use the arrow keys to choose a result, and press Enter to add the student as a removable chip. Repeat to build a group, or check student cards. Choose a group grade and apply it. This replaces existing grades for the selected group, including members hidden by a filter.
- **Student cards:** show Banner's displayed column fields and retain its grade dropdowns and attendance inputs. Green means a grade is entered; red means it is blank. **Missing grades only** filters the roster to blank grades for the active final or midterm grading mode. Group search can still find graded students for overrides.
- **Import:** opens Banner's existing grade import workflow when available.
- **Save:** the pinned **Save grades** button invokes Banner's existing Save control and validation. Entering a grade or turning a card green does not itself save it.

## Behavior and limits

Bulk entry remains disabled until the whole class is loaded and Banner's own roster search is clear. Unsupported grades and disabled inputs are skipped. Automatic loading does not reload a roster with detected unsaved edits. If Banner caps the returned roster, retry loading or use its import workflow.

The script keeps its selections in page memory and does not store student records, grades, passwords, or tokens. Reloading still follows Banner's normal unsaved-edit behavior. Banner controls attendance requirements, incomplete-grade processing, and the final save result.

Validated against supplied Banner HTML and a fictional browser fixture, including a simulated 310-student roster, group selection and overrides, grade filters, keyboard course selection, dropdown containment, and desktop window sizing. Live behavior depends on the institution's Banner version and settings.

## Previews

These previews use fictional courses and students.

![Course cards](course-cards-preview.png)

![Compact grader and student cards](desktop-preview.png)
