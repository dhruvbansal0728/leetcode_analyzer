# TLEscope 0.2.0 · Microsoft Edge Add-ons

Upload **TLEscope-Edge-0.2.0.zip** in [Microsoft Partner Center](https://partner.microsoft.com/dashboard/microsoftedge/public/login). Extract the separate **TLEscope-Edge-kit.zip** for the listing materials.

- English, Developer Tools, public and free
- [Website](https://dhruvbansal0728.github.io/leetcode_analyzer/)
- [Privacy policy](https://github.com/dhruvbansal0728/leetcode_analyzer/blob/main/PRIVACY.md)
- [Support](https://github.com/dhruvbansal0728/leetcode_analyzer/issues)
- Logo file icon-128.png, optional promo-440x280.png and screenshots in order of analysis, compare, chart and hints
- Search terms — C++17, time complexity, space complexity, algorithms, programming practice, timeout risk

## Description

See how your C++17 solution scales before you run it. TLEscope estimates time complexity, extra space and timeout risk in the Microsoft Edge sidebar.

Open a LeetCode practice problem and click TLEscope. The extension recognizes the exercise from its URL. Paste your code and constraints, or enter input sizes manually. You can also click TLEscope on an ordinary web page to explore the built-in Two Sum and Majority Element examples.

• Inspect which lines contribute the most work and see how the cost changes as inputs grow.
• Adjust the case count, time budget and processing rate to try different scenarios.
• Explore problem-specific techniques where available. Compare approaches, follow hints and reveal a C++ solution in the two guided examples.
• Keep your code on your device. No account, code execution, automatic page reading, submissions or analytics. Save numeric input sizes locally if you choose.

The analyzer recognizes a subset of C++17. Its budget bands are illustrative estimates. Actual judge results vary. Unrecognized code or missing input sizes can prevent a prediction.

Use only for permitted practice. TLEscope is independent of LeetCode.

## Privacy and permissions

**Single purpose** — Help learners evaluate the efficiency of C++ practice solutions using local complexity and timeout estimates.

**activeTab** — On a toolbar click, identify the practice exercise using the active host and path, disable assistance on recognized restricted routes and reset the panel when the tab changes. No code is injected into the page.

**sidePanel** — Present the C++ editor, input settings and efficiency report alongside the exercise in the Microsoft Edge sidebar.

**Remote code** — None. All JavaScript, reference data and the worker are bundled locally.

**Data handling** — Uses the active tab URL and user-entered code and constraints on the device. No data is sent to the developer or third parties. Only an explicit save retains the problem slug and numeric sizes in the local browser profile. No ads, analytics, clipboard monitoring or account access.

## Notes for certification

No sign-in is needed. Open https://example.org/ and click the TLEscope extension. Two Sum loads in the sidebar. At the default size of 10,000, the pair search shows High risk. Select Compare to see 250,025,002 units for pair search and 650,002 for hashing. Select Majority Element and open Hints for the guided solution.

To try URL matching, open https://leetcode.com/problems/single-number/ and click the extension. Paste `1 <= n <= 30000` under Paste constraints. Paste the following code into the editor.

```cpp
int singleNumber(vector<int>& a) {
    int result = 0;
    for (int x : a) result ^= x;
    return result;
}
```

Expect O(n) time, O(1) extra space and Low risk. Expand the settings to save or forget the sizes.
