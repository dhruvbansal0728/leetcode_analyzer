# TLEscope 0.2.0 · Chrome Web Store submission

Upload **TLEscope-0.2.0.zip** as the extension. Extract **TLEscope-store-kit.zip** separately for listing materials. The developer build in `dist/` has different permissions and behavior.

## Listing

- Name — TLEscope
- Language — English
- Suggested category — Developer Tools
- Summary — Analyze C++17 practice code, estimate timeout risk and compare algorithms in a local side panel. Paste code and input limits.
- [Privacy policy](https://github.com/dhruvbansal0728/leetcode_analyzer/blob/main/PRIVACY.md)
- [Support](https://github.com/dhruvbansal0728/leetcode_analyzer/issues)
- Use icon-128.png and promo-440x280.png. Suggested screenshot order is analysis, compare, chart, hints. Each image is 1280 × 800.

## Detailed description

Will your nested loop fit a one-second budget? TLEscope estimates how your C++17 solution scales and shows which lines contribute to the work.

Open the extension on a LeetCode practice problem. TLEscope uses the URL to select the problem. Paste your code, then paste constraints or enter the maximum input sizes yourself. You can also open TLEscope on an ordinary web page to try the built-in Two Sum and Majority Element examples.

• Check time complexity, extra space and weighted operations for supported code patterns.
• Change the time budget, processing rate or case count. Follow the chart to see when the estimate goes over budget.
• Explore available problem-specific approaches and their trade-offs. In the two examples, compare implementations, reveal hints, follow a dry run and study a C++ solution.
• Keep your work local. TLEscope has no sign-in, automatic editor access, code execution, submissions or analytics. Save input sizes for a problem only when you choose.

Risk bands use an illustrative model. Judge results depend on hardware, inputs and implementation details. Unsupported code or missing bounds can prevent an estimate. Guidance varies by problem and cannot establish optimality for every solution.

For permitted practice only. TLEscope is independent of LeetCode.

## Privacy and permissions

**Single purpose** — Help learners evaluate the efficiency of C++ practice solutions using local complexity and timeout estimates.

**activeTab** — After a toolbar click, use the current host and path to match a problem to the offline index, block recognized restricted routes and reset the panel when navigation changes the context. No page scripts are injected.

**sidePanel** — Display the editor, input controls and efficiency report alongside the practice page.

**Remote code** — None. Scripts, the analysis worker and reference data ship in the package.

**Data handling** — Review the dashboard disclosures against the linked policy. The extension processes active-tab URL context and user-entered code, constraints and settings locally. It sends no data to the developer or third parties. Only an explicit save persists the problem slug and numeric limits in the Chrome profile. There are no ads, analytics, account access or clipboard monitoring.

## Reviewer instructions

1. No credentials are needed. Open https://example.org/ and click TLEscope. Standalone practice opens with Two Sum.
2. With n = 10,000, one case, one second and 100 million units per second, the pair search shows High risk. Select Compare to see 250,025,002 units versus 650,002 for complement hashing.
3. Select Majority Element and open Hints. Reveal the hints, dry run and solution.
4. To test URL matching, open https://leetcode.com/problems/single-number/ and click TLEscope. Paste `1 <= n <= 30000` under Paste constraints. Enter the following in the code editor.

```cpp
int singleNumber(vector<int>& a) {
    int result = 0;
    for (int x : a) result ^= x;
    return result;
}
```

5. Expect O(n) time, O(1) extra space and Low risk. Expand the size settings to save or forget sizes.

## Before submitting

Use the publisher account to confirm contact information, distribution regions, pricing, data disclosures and required certifications. Check the listing preview and public policy link. Submit for review when ready. Store acceptance and publication require Google's review.
