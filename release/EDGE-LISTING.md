# TLEscope 0.2.1 · Microsoft Edge Add-ons

Upload **TLEscope-Edge-0.2.1.zip** in [Microsoft Partner Center](https://partner.microsoft.com/dashboard/microsoftedge/public/login). Extract the separate **TLEscope-Edge-kit.zip** for the listing materials.

- English, Developer Tools, public and free
- [Website](https://dhruvbansal0728.github.io/leetcode_analyzer/)
- [Privacy policy](https://github.com/dhruvbansal0728/leetcode_analyzer/blob/main/PRIVACY.md)
- [Support](https://github.com/dhruvbansal0728/leetcode_analyzer/issues)
- Logo file icon-128.png, optional promo-440x280.png and screenshots in order of analysis, compare, chart and hints
- Search terms — C++17, time complexity, space complexity, algorithms, programming practice, timeout risk

## Description

See how your C++17 solution scales before you run it. TLEscope estimates time complexity, extra space and timeout risk in the Microsoft Edge sidebar.

Open a LeetCode practice problem, select C++ and click TLEscope. Choose Connect editor once to follow your C++ edits while the sidebar is open on an active practice page. TLEscope remembers this choice on your device. Select Manual to disconnect and paste code instead.

TLEscope recognizes the exercise from its URL. Paste constraints or enter input sizes when needed. You can also click TLEscope on an ordinary web page to explore the built-in Two Sum and Majority Element examples.

• Inspect which lines contribute the most work and see how the cost changes as inputs grow.
• Adjust the case count, time budget and processing rate to try different scenarios.
• Explore problem-specific techniques where available. Compare approaches, follow hints and reveal a C++ solution in the two guided examples.
• Keep your code on your device. No account, code execution, submissions or analytics. Save numeric input sizes locally if you choose.

The analyzer recognizes a subset of C++17. Its budget bands are illustrative estimates. Actual judge results vary. Unrecognized code or missing input sizes can prevent a prediction.

Use only for permitted practice. TLEscope is independent of LeetCode.

## Privacy and permissions

**Single purpose** — Help learners evaluate the efficiency of C++ practice solutions using local complexity and timeout estimates.

**activeTab** — A toolbar click grants temporary access to the current tab. TLEscope uses its host and path to identify the practice exercise, block restricted routes and limit optional editor access to the active practice page. Switching tabs resets the session.

**scripting** — After the user selects Connect editor, a bundled read-only script checks the visible Monaco C++ editor for edits while the sidebar is open on the active LeetCode practice page. It never reads problem descriptions, changes the editor, executes user code or submits solutions. Selecting Manual stops the reader and clears the saved preference.

**sidePanel** — Present the C++ editor, input settings and efficiency report alongside the exercise in the Microsoft Edge sidebar.

**Remote code** — None. All JavaScript, reference data and the worker are bundled locally.

**Data handling** — The active tab URL, connected or pasted C++ and user-entered constraints stay on the device. Only the connection preference and explicitly saved exercise slugs and numeric sizes persist locally. No ads, analytics, clipboard monitoring or account access.

## Notes for certification

No sign-in is needed. Open https://example.org/ and click the TLEscope extension. Two Sum loads in the sidebar. At the default size of 10,000, the pair search shows High risk. Select Compare to see 250,025,002 units for pair search and 650,002 for hashing. Select Majority Element and open Hints for the guided solution.

To test the new opt-in editor connection, open https://leetcode.com/problems/single-number/ and choose C++. Click the extension, paste `1 <= n <= 30000` under Paste constraints and choose Connect editor. Enter this function inside the Solution class on the practice page.

```cpp
int singleNumber(vector<int>& a) {
    int result = 0;
    for (int x : a) result ^= x;
    return result;
}
```

Expect O(n) time, O(1) extra space and Low risk. Edit the function to see the read-only preview update. Choose Manual to disconnect. Expand the settings to save or forget the sizes.
