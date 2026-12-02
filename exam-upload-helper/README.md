# AIM Exam Upload and Download Helper — version 3.0

## Install or update

In Tampermonkey, create or edit the helper script, replace its contents with `exam-upload-helper.user.js` (the linked `.ts` copy contains the same code), save, and reload the Georgia Tech AIM Upcoming Exams page.

## Upload from a card

1. Find the course, exam date, and exam type.
2. Select the group, individual sections, or students. Section checkboxes keep other selections until you upload.
3. Choose an exam file and enter an optional title/note in that card.
4. Press **Upload to N selected exams** and review the recipients.

A card uploads only to its selected rows that match the current filters, excluding selections in other cards. Cancelling review keeps your current selections. Accepting replaces the page's selections with that card's recipients and passes the file and note to the site's existing upload controls and validation.

Only one card uploads at a time. The site refreshes after submission; check its success message and the attachment counts. File and note drafts survive filter and view changes during the current page session. A page refresh clears all unsubmitted drafts, including files chosen in other cards.

## Attachment status and filters

The large attachment count sits at the top right of each card. Section counts and expanded student rows show attachment details. Existing attachments trigger a warning in upload review.

**Show only exams missing files** hides completed groups and makes only missing-file rows selectable. Attachment totals still include completed rows matching the course/date/type/section filters. Changing filters keeps existing selections; the summary warns about hidden selections. A card's upload excludes those hidden selections.

## Original page

Use **Show original table** and **Show grouped view** to switch back and forth. The Step 2 area is hidden in the grouped view and restored with the original table, including the uploader for bulk selections across cards. It uses the same review and existing-attachment warnings. Disable the script in Tampermonkey and reload to remove the helper entirely.

Only rows loaded on the current page are included. Use the site's **Show per Page** control to load more before selecting. Counts are exam requests, not unique students; duplicate requests remain separate.

The helper adds no network calls or external dependencies. Files and notes stay in memory; only the view preference is stored. Uploads use the site's original form, file validation, and server response. Supported page layout and file size limit (30 MB) are based on the supplied October 2026 HTML.

Local browser tests verified native form file/note/recipient values, section isolation, cancellation, one review prompt, missing-file filtering, draft retention across filters, and switching views. Live server uploads were not performed.

Version 2.0.2 also hides the Important Message, overview panels, and original Step 1/Upcoming Exams Scheduled headings in grouped view. Original view restores them. The site’s success/error messages, download authentication, and page-size controls remain available.

## Completed Files cards

The same installed script also enhances **Completed Files**. Cards group completed exams by course, exam date, and type. Filter by course/date/type/section, select sections or students, and press the card’s download button. Only that card’s selected visible exams are passed to the site’s original bulk-download action. Up to 10 exams may be downloaded per batch; for larger groups, adjust the section/student selection. Expand **Students and individual downloads** to download one student’s exam using the site’s original link.

Email authentication remains controlled by AIM. When its **Authenticate to Download Exams** panel is present, it stays visible and card downloads are disabled. Use **Verify email to download** to reach the site’s existing Send Code/code-entry controls, complete verification, and return to Completed Files. If the site requires verification before showing any exam rows, its original authentication page stays unchanged until rows become available. The helper never sends codes or fills verification fields automatically. The server still enforces authentication when a download is requested.

**Show original table** restores the completed grid, Important Message, and native bulk-download tools. Page-size and term controls stay available in both views. Upload and download pages remember their view choices separately.

Local tests covered the supplied 14 completed exams, four date/course groups, individual downloads, section-only bulk recipients, the 10-exam limit, filters, original table restoration, and a simulated authentication-required panel. No real email or download request was sent during testing.

Version 3.1 adds **Search course or student** on both pages. Search accepts a course such as CS2050 or CS 2050, partial student names, or a course and name together. It ignores case, accents, and punctuation. Search combines with the dropdown filters and missing-files toggle, using loaded rows only. Hidden selections remain selected and are flagged; each card's action includes only its visible selected rows. Upload drafts survive search changes. Clear the search field to restore matching cards.

Version 3.1.1 fixes Completed Files startup when floatThead moves the headings or leaves an empty placeholder, and waits for tables that render after the script starts. It inspects complete header rows instead of relying on the first row and retries on DOM changes. If a populated Completed Files table still has unrecognized columns after four seconds, a visible diagnostic identifies the running version while leaving the original table intact.

Version 3.1.2 fixes the actual pre-verification Completed Files layout: AIM supplies exam rows but removes selection checkboxes and bulk-download controls. The helper now renders those rows using temporary in-memory selection controls. Cards, section selection, and search work before verification, but downloads remain disabled. No temporary controls are inserted into AIM's form. Complete email verification through the existing native controls; after the site refreshes, the helper uses AIM's real selection/download controls. Tests now include the exact newly provided pre-verification HTML as well as the authenticated layout.

Version 3.1.3 makes Enter in AIM's 6-Digit Code field click the native Confirm button. It prevents the unrelated default form action, ignores held-key repeats and composition input, respects disabled confirmation controls, and leaves Enter behavior in other fields unchanged. Authentication and code validation remain with AIM; the helper does not save or send codes independently.
