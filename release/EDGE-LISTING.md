# TLEscope 0.2.2 · Microsoft Edge Add-ons

Upload **TLEscope-Edge-0.2.2.zip** in [Microsoft Partner Center](https://partner.microsoft.com/dashboard/microsoftedge/public/login). Extract the separate **TLEscope-Edge-kit.zip** for the listing materials.

- English, Developer Tools, public and free
- [Website](https://dhruvbansal0728.github.io/leetcode_analyzer/)
- [Privacy policy](https://github.com/dhruvbansal0728/leetcode_analyzer/blob/main/PRIVACY.md)
- [Support](https://github.com/dhruvbansal0728/leetcode_analyzer/issues)
- Logo file icon-128.png, optional promo-440x280.png and screenshots in order of analysis, compare, chart and hints
- Search terms — C++17, time complexity, space complexity, algorithms, programming practice, timeout risk

## Description

See how your C++17 solution scales before you run it. TLEscope estimates time complexity, extra space and timeout risk in the Microsoft Edge sidebar.

Open a LeetCode practice problem, select C++ and click TLEscope. Choose Connect editor once to follow your C++ edits while the sidebar is open on an active practice page. TLEscope remembers this choice on your device. Select Manual to disconnect and paste code instead.

Turn on Auto-save highlighted limits and highlight the constraint lines together on a practice problem. TLEscope fills in recognized sizes and remembers them locally for that exercise. Use Forget saved sizes to replace them with a new selection. You can also paste limits, edit the size fields or open the built-in examples on an ordinary web page.

• Inspect which lines contribute the most work and see how the cost changes as inputs grow.
• Adjust the case count, time budget and processing rate to try different scenarios.
• Explore problem-specific techniques where available. Compare approaches, follow hints and reveal a C++ solution in the two guided examples.
• Keep your code on your device. No account, code execution, submissions or analytics. Save numeric input sizes locally if you choose.

The analyzer recognizes a subset of C++17. Its budget bands are illustrative estimates. Actual judge results vary. Unrecognized code or missing input sizes can prevent a prediction.

Use only for permitted practice. TLEscope is independent of LeetCode.

## Privacy and permissions

**Single purpose** — Help learners evaluate the efficiency of C++ practice solutions using local complexity and timeout estimates.

**activeTab** — A toolbar click grants temporary access to the current tab. TLEscope uses its host and path to identify the practice exercise, block restricted routes and limit optional editor access to the active practice page. Switching tabs resets the session.

**scripting** — Connect editor reads the visible Monaco C++ solution while the sidebar is open on an active LeetCode practice page. A separate opt-in checks user-highlighted text for numeric limits on the same page. Neither script scans the full description, changes the page, runs code or submits solutions. Manual stops both readers.

**sidePanel** — Present the C++ editor, input settings and efficiency report alongside the exercise in the Microsoft Edge sidebar.

**Remote code** — None. All JavaScript, reference data and the worker are bundled locally.

**Data handling** — Tab context, C++ and selected or pasted text stay on the device. Only the two opt-in preferences, saved exercise slugs and numeric sizes including combined limits persist locally. No ads, analytics, clipboard monitoring or account access.

## Notes for certification

No sign-in is needed. Open https://example.org/ and click the TLEscope extension. Two Sum loads in the sidebar. At the default size of 10,000, the pair search shows High risk. Select Compare to see 250,025,002 units for pair search and 650,002 for hashing. Select Majority Element and open Hints for the guided solution.

To test highlights, open https://leetcode.com/problems/single-number/ and choose C++. Click the extension, choose Connect editor, enable Auto-save highlighted limits and highlight the complete input length constraint on the page. Confirm n = 30,000 is saved. Enter this function inside the Solution class on the practice page.

```cpp
int singleNumber(vector<int>& a) {
    int result = 0;
    for (int x : a) result ^= x;
    return result;
}
```

Expect O(n) time, O(1) extra space and Low risk. Edit the function to see the read-only preview update. Choose Manual to disconnect. Expand the settings to save or forget the sizes.
