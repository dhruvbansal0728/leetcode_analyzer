# TLEscope privacy policy

Effective December 22, 2026 · Chrome Web Store edition 0.2.0

TLEscope helps you analyze C++ practice solutions in Chrome. It processes information on your device. The developer receives no code, browsing activity, saved sizes or analytics from the extension.

## What the extension uses

- **Active tab.** Clicking the toolbar button grants temporary access to the current tab. TLEscope uses the site and path to identify supported practice exercises, select local examples and disable assistance on recognized restricted pages. Chrome supplies tab and window identifiers so the panel can reset when you switch tabs or navigate. Matching ignores URL queries and fragments.
- **Your inputs.** The panel processes C++ and constraint text you enter, along with input sizes, case count, processing rate, budget and problem settings. A local worker estimates time, memory and timeout risk. Your source code is analyzed as text. You control what goes into the editor.
- **Optional saved sizes.** Selecting **Save sizes** stores the exercise slug, numeric input sizes and any recognized combined size limit in this extension's local storage in your Chrome profile. This lets the panel reuse those values when you return to that problem. A saved slug can reveal which exercise you practiced.

## Retention and deletion

Drafts, pasted text, results and scenario edits are held in memory for the current panel session. Closing the panel or changing tabs or exercises discards that session. Chrome can retain temporary tab context until navigation, closing the tab or stopping the extension worker.

Saved sizes persist across sessions. Open the matching practice page, click TLEscope, expand the size settings and select **Forget saved sizes** to remove that record. Removing the extension clears its local records.

## Sharing and security

The store edition uses bundled code and data. Its extension pages block network connections. It has no backend, tracking, advertising, account access, clipboard monitoring or automatic page-content reader. The extension does not transmit, sell or share personal information. Your browser profile and device access controls protect local records. Anyone with access to your profile may see saved sizes.

This policy covers the Chrome Web Store package. The separately built developer version supports automatic editor and description reading and has different site permissions.

## Contact and updates

Changes will appear here with an updated effective date. For privacy questions, [open a project issue](https://github.com/dhruvbansal0728/leetcode_analyzer/issues). Issues are public. Omit personal information, private code and account details.
