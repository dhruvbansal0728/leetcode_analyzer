# TLEscope · offline C++17 practice

**[Install on Microsoft Edge](https://microsoftedge.microsoft.com/addons/detail/tlescope/kfgdhpmhpfcnaodggipfpjjbinibpbhj)** · **[Open the web analyzer](https://dhruvbansal0728.github.io/leetcode_analyzer/)** · [Download the extension ZIP](https://github.com/dhruvbansal0728/leetcode_analyzer/releases/download/v0.2.0/TLEscope-0.2.0.zip) · [Release notes](https://github.com/dhruvbansal0728/leetcode_analyzer/releases/tag/v0.2.0) · [Privacy](PRIVACY.md)

Estimate C++17 time, extra space and timeout risk locally. The website and the Manifest V3 extension share the analyzer and the offline problem index. Use permitted practice exercises. Estimates depend on the input limits and the illustrative processing rate.

## Use the free versions

- **Microsoft Edge** — Open the install link above in Edge, select **Get**, then **Add extension**. On a LeetCode practice problem, select C++ and open TLEscope from the Extensions menu. Version 0.2.0 requires pasting your code. Version 0.2.1 adds optional editor sync. Version 0.2.2 adds highlighted limits. Check your installed version at `edge://extensions`.
- **Web** — Open the analyzer and try Two Sum. Select **Find problem** to search by name, number or practice URL. Use **Custom code** for an independent exercise. Paste a C++ function and constraints or enter your own input sizes. Once loaded, the tab can analyze code and switch exercises offline. Reloading or switching problems clears the draft.
- **Extension preview** — Extract the prebuilt ZIP to a folder you will keep. Open `chrome://extensions` or `edge://extensions`, enable **Developer mode**, choose **Load unpacked** and select the folder containing `manifest.json`. Only load trusted code. This preview needs manual updates. The release ZIP uses the manual-entry edition described below.

### Connect your C++ editor in Edge 0.2.1 or later

Choose **Connect editor** once in the sidebar. TLEscope remembers this setting on your device. While the sidebar is open on the active practice problem, edits update the read-only preview and analysis automatically. Select **Manual** to disconnect and turn off future automatic connections. The extension never saves or submits your code.

Keep the Code pane visible. If the connection stalls, focus your C++ editor and click the TLEscope toolbar icon again. Use Manual if the page does not expose a supported Monaco editor. You can also paste constraints or enter the limits under the editor. Choose **Save sizes** to reuse them later.

### Highlight limits in Edge 0.2.2

1. With **Connect editor** active, turn on **Auto-save highlighted limits**. Edge remembers this choice.
2. In the practice problem, highlight the complete constraint lines together, including both dimensions and any combined cap. Leave the selection in place for about a second. Check the sizes shown under the editor.
3. On later visits, TLEscope reuses the saved sizes automatically. To replace them, expand the size settings, choose **Forget saved sizes** and make a fresh selection. You can also edit the fields and choose **Update sizes**.

The reader skips existing selections when it starts. Saved sizes, pasted limits and edited size fields pause detection. Ambiguous dimensions and unsupported formulas may require manual input. Selecting **Manual** stops both readers. Uncheck **Auto-save highlighted limits** to stop selection processing while keeping the editor connected.

To try a local Edge build, disable any other TLEscope copy, open `edge://extensions`, enable **Developer mode** and **Load unpacked** from `build/edge` after running the release command below.

## Build and verify the website and Edge edition

Use Node 24 and run `npm.cmd ci --no-audit --no-fund` once. The website checks need Chrome for Testing (see Additional checks). Edge checks need an installed Microsoft Edge.

```powershell
npm.cmd run build:web
npm.cmd run smoke:web
npm.cmd run smoke:web -- --live
npm.cmd run release:edge
npm.cmd run smoke:edge
# Optional signed-out Two Sum editor test with local examples
npm.cmd run smoke:edge -- --live-editor
npm.cmd run screenshots:edge
```

The website output is `build/web/`. GitHub Pages serves the root of the separate `gh-pages` branch. For a site update, publish only the tested contents of that directory, including `.nojekyll` and both license notices. The live test checks the deployed site and switches the browser offline after loading the app. The page uses a local worker and no extension APIs. The web and extension release scripts reject private bounds imports.

Microsoft Partner Center takes `release/TLEscope-Edge-0.2.2.zip`. The [Edge listing](release/EDGE-LISTING.md) and `release/TLEscope-Edge-kit.zip` supply the separate metadata and artwork. The Edge build adds `scripting` to `activeTab` and `sidePanel` for opt-in editor and selection access. It has no persistent host permissions or background content scripts. To reproduce the original public GitHub extension ZIP, use the `v0.2.0` tag and the Chrome release command below.

## Chrome Web Store edition

Click TLEscope on a supported practice URL to match the exercise locally. Paste your C++17 solution and either paste the constraints under **Paste constraints** or enter the maximum sizes under the editor. Check the inferred sizes before relying on a risk band. Use **Save sizes** to remember numeric bounds for that slug, or **Forget saved sizes** to remove them. On an ordinary web page the panel offers standalone examples.

This edition requests only `activeTab` and `sidePanel`. It includes no content scripts or editor reader. See the [privacy policy](PRIVACY.md) and [listing and reviewer instructions](release/STORE-LISTING.md).

Run from the repository root with Node 24 and Chrome for Testing. The browser installation can be skipped if `CHROME_PATH` points to a compatible executable.

```powershell
npm.cmd ci --no-audit --no-fund
npm.cmd test
npm.cmd run release
npx.cmd playwright-core install chromium
npm.cmd run smoke:store
npm.cmd run screenshots
# Optional, opens 20 practice pages online in a fresh Chrome profile
npm.cmd run test:live
```

Load unpacked from `build/store` or upload **`release/TLEscope-0.2.2.zip`**. Release packaging checks the file list, worker, permissions and bundled code. The browser tests extract the actual ZIP. Screenshots also produce `release/TLEscope-store-kit.zip` with separate listing materials.

In Chrome for Testing, 20/20 live page checks matched the expected URL slug, entered bounds, time, extra space and budget band. The [test scenarios](scripts/store-trials.mjs) supply original code and explicit sizes to the panel. They cover all three bands and include DP, graph, matrix, tree and linked list cases. These checks do not measure automatic page extraction, recommendation quality, judge accuracy or coverage across the full catalog.

## Local developer edition

The remaining setup and permission details describe the separate `npm.cmd run build` output in `dist`. It includes experimental automatic reading. Use it only where you have permission. Review the [site terms](https://leetcode.com/terms/) before use. Keep this build out of the store submission.

### Load the build

1. Use Chrome 116 or newer. Open `chrome://extensions`, enable **Developer mode** and click **Load unpacked**.
2. Select **`D:\projects\extension\dist`** on this machine. In another checkout, select the generated `dist` folder containing `manifest.json`.
3. Open a standard LeetCode practice problem with the Description and Code panes visible. Select C++ and click TLEscope in the extensions menu. **LeetCode** mode mirrors the solution and reads the problem statement and constraints. Edit in LeetCode and watch the panel update within about a second.
4. Expand **LeetCode constraints** to see the source text and dimension mapping. The extension automatically remembers recognized input sizes when you view a practice description, even with the panel closed. Open the scenario under the editor to check **Auto-saved locally**, adjust sizes or select **Forget saved sizes and pause**. **Resume auto-save** re-enables it for this problem. After loading or reloading the extension, refresh any already open practice tabs and allow Chrome site access for LeetCode.
5. Use **Manual** to pause editor sync and edit a separate draft. The first switch copies the current solution if available. Later switches restore your draft. Nothing is written back to LeetCode. On ordinary unrelated pages the extension offers standalone examples.
6. Two Sum and Majority Element also have original practice examples, comparisons, progressive hints, dry runs and revealable C++17 solutions. For Majority Element, clear **Majority guaranteed** in the facts section to require verification.

After rebuilding, reload the extension on the extensions page and reopen its panel. A tab change locks the panel until the next toolbar click. Switching problems, navigating, or closing the panel can discard drafts. Keep a separate copy of code you need.

### If the editor does not connect

Live mode accepts standard HTTPS paths on `leetcode.com` and `www.leetcode.com` of the form `/problems/<slug>/` and `/problems/<slug>/description/`, including previously unseen slugs. Solution, submission and discussion routes do not activate reading. Keep the Code pane visible. If several editors are visible, focus your solution. The reader uses the full public Monaco model, including lines outside the viewport. If the site does not expose that model, switch to **Manual**. TLEscope withholds code estimates when the editor is missing, ambiguous, empty, over the size limit or set to a different language. Problem guidance may still appear independently.

### How to interpret a report

- **Your code** uses recognized source operations for time complexity, extra space and risk. When a size is unknown, recognized complexity can still be shown symbolically. Unsupported code gets a diagnostic. The extension does not automatically run, submit or change a solution.
- **Recommended approach** uses local strategies for 72 named exercises. Next, **Solution reference** matches a problem slug to the offline index. These are independently reported topics, time and space bounds. Space conventions and variable names may differ from the analyzer. Some topics are broad categories. **Candidate from the problem wording** uses conditional patterns for remaining exercises. Check preconditions against the full task. The extension cannot prove the best algorithm for every problem. With no reliable match it shows a complexity target and a budget comparison when possible.
- For a simple single-variable reference such as O(n), the panel can show a break-even coefficient. For a hypothetical cost of c × f(n) per case, divide the total budget in weighted units by cases × f(n). This gives the largest c that fits. Logarithms here use base two. Only recognized operations in the editor determine the code's TLE band.
- A recommendation's **reference workload** is a separate illustrative implementation with its displayed formula, using the same case count, rate and budget. Some approaches depend on additional quantities such as the number of edges, tree height or output size. In those cases the panel may show complexity without a reference time. A reference risk never measures the code in the editor.
- The English constraint reader understands ordinary inequalities, length aliases, superscripts, scientific notation, matrix dimensions, node counts and explicit time limits in seconds or milliseconds. It ignores element and target ranges as size limits. Check the displayed mapping when there are multiple sequences. The model supports two independent sizes. A recognized combined cap that conflicts with independent maxima requires smaller inputs before showing a numeric estimate. If the description is hidden, its markup changes, or a formula cannot be resolved, enter the sizes manually. Two Sum and Majority Element have catalog defaults.

## Offline data and authorization

[The pinned solution index](https://github.com/kamyu104/LeetCode-Solutions/tree/5fca6ffcdb3d447ed3406906496c95b737d89243) by kamyu104 supplies independent solution annotations under the [MIT license](public/LeetCode-Solutions-LICENSE.txt). The notice ships with the extension. The license covers the contributor's work. It does not establish redistribution rights for LeetCode's question bank. [LeetCode's terms](https://leetcode.com/terms/) restrict scraping and reserve rights in the content. No complete authorized dataset of question text and numeric constraints was verified. This build includes no bulk copy of statements, third-party solution code or judge data. The existing Alfa sample JSON is excluded.

- `data/practice.sqlite` stores 4,138 unique problem IDs and slugs, categories, technique notes, reported complexity, source files and a revision. 3,690 entries link to C++ solutions. The Vite build converts 3,729 algorithmic entries to a read-only JS lookup, including 39 with language-independent guidance from other implementations. SQL, JS, pandas and shell tracks are excluded. Curated guidance takes priority. New, renamed and incorrectly indexed problems can miss or misidentify a reference. Check the problem number.
- The SQLite `bounds` table has **two** built-in numeric records from TLEscope's original Two Sum and Majority Element examples. Other solution references do not supply constraints. In practice mode, explicit edits override detected page sizes. If no sizes are detected, the panel uses a saved size, then an optional imported record, then the built-in example. It keeps the dimensions of a detected record together. Unknown sizes suppress numeric predictions. A saved size can become outdated. Check it when the description is unavailable.
- Auto-save uses a writable per-problem cache in Chrome's local extension storage. The bundled SQLite snapshot stays read-only. Two matching reads of a visible description are required. The capture script skips unresolved or ambiguous dimensions and preserves existing records on partial renders. It stores a slug key, positive n, optional m and any resolved combined size cap. Forgetting the record leaves only a pause flag for that slug. The extension never saves a draft, statement, account identifier, budget, rate or timing history. Standalone examples use their own defaults.
- Scenario edits stay temporary unless you select **Save manual sizes**. **Reset to detected values** removes temporary overrides. Previously saved manual sizes remain the preferred fallback when the page has no sizes. Automatic records update separately. When a visible description changes, its current values still take priority over both saved sources.
- A normal build reads the checked-in SQLite snapshot offline. The optional maintainer command `npm.cmd run db:refresh` downloads four pinned Markdown indexes and the license from GitHub, checks SHA-256 hashes, rebuilds SQLite, and replaces the snapshot after integrity checks. It does not contact LeetCode. Use Node 24 for built-in SQLite support.

### Optional licensed size import

Only use a file whose terms permit this use and bundling. Verify the grant manually. `scripts/bounds.ts` checks structure and attribution, and cannot verify legal rights. Supply a JSON object like this synthetic example, using the practice URL slug and independent positive integer sizes. Omit m for a single size. Exclude aggregate caps and unresolved formulas from this simple format.

```json
{
  "source": "Synthetic example",
  "permission": "Original test fixture",
  "records": [{ "slug": "synthetic-example", "n": 20000, "m": 4 }]
}
```

```powershell
$env:TLESCOPE_BOUNDS = "D:\licensed-data\sizes.json"
try { npm.cmd run build } finally { Remove-Item Env:TLESCOPE_BOUNDS }
```

The build imports the batch into a temporary SQLite table. Duplicate keys, extra record fields and invalid sizes fail the import. The source label and numeric entries are readable in the unpacked extension. Keep private grant details in the permission field or a separate record. Building again without the variable omits this overlay. The on-disk snapshot remains unchanged.

## Reproduce

Tested with Node 24.17.0 and npm 11.13.0 on Windows. Run from this directory in PowerShell. The install needs package access or a populated npm cache. Production analysis runs entirely offline.

```powershell
npm.cmd ci --no-audit --no-fund
npm.cmd run typecheck
npm.cmd test
npm.cmd run build
```

`npm run build` also runs the type checker. `npm run dev` is an optional standalone UI preview without the extension APIs. Vite may warn about Lucide's React `use client` directives. The panel is client-only.

### Additional checks

```powershell
# Optional, requires g++ on PATH or CXX pointing to a compatible compiler.
npm.cmd run test:cpp

# Chrome for Testing executable used for the local run
$env:CHROME_PATH = "$env:LOCALAPPDATA\ms-playwright\chromium-1259\chrome-win64\chrome.exe"
npm.cmd run smoke
```

For a fresh installation of the Playwright-managed Chrome for Testing binary, run `npx.cmd playwright-core install chromium`, leave `CHROME_PATH` unset, and run `npm.cmd run smoke` after the production build. The smoke harness uses a recent Chrome DevTools Protocol action command and an isolated, disposable profile with extension debugging enabled. It loads the unpacked build, intercepts synthetic practice-page navigations, triggers the toolbar action, and reloads the actual side panel with networking disabled. It checks worker results, keyboard focus, theme switching, a 300 px layout, comparison, hints, unsupported edits, missing timing, changed inputs, swapped problems, contest blocking and tab reset.

The optional C++ harness compiles **only the five repository fixtures** from the two JSON files. It checks duplicate values, original indices, single-element inputs and the failure of unverified voting without a majority. Neither the harness nor a compiler ships with the extension.

## Model and scope

- The editor and analysis worker use the Lezer C++ grammar. The analyzer accepts one function or snippet of up to 30,000 characters, with an exception for a recognized four-neighbor flood-fill helper. It does not establish C++ correctness or resolve overloaded operators, full C++ scope, aliases or arbitrary types.
- Supported patterns include increasing unit-step loops with constant starts, descending scans to zero, triangular starts `j = i` and `j = i + 1`, range loops, rectangular matrix scans and a standard inclusive binary search. Bounds include n, optional m, constants, input sizes and simple size aliases. The first two sequence parameters correspond to n and m. Independent nested work multiplies and consecutive blocks add. String and vector copies, set operations, simple stack and queue operations and selected standard library scans are also recognized.
- Full-vector comparison sorting, integer map scans, vector copies and sized vectors have explicit models. Referenced input and fixed-size output are excluded from extra space. The sort stack is a typical implementation assumption. A map may hold one distinct key per element. Hash costs are expected and collision-sensitive. Full traversal and summed branches can overstate early-return costs. Unsupported recursion, unknown helpers and unresolved bounds produce a diagnostic without timing.
- For rectangular DP tables, initialization includes padded dimensions and the temporary row used by the nested vector constructor. Loops count separately. List models cover forward scans, reversal through a saved successor, middle-node scans and slow/fast cycle detection. Linear scans and reversal assume an acyclic list.
- A null-guarded tree traversal with one recursive call per child uses five units per node, one per null base case and one per scalar setup. Its stack uses O(h) space for height h. The timing model does not predict stack overflow. A four-neighbor grid traversal that marks cells before recursion charges at most one expansion per cell and four neighbor probes, plus the outer grid scan.
- For edge-list problems with a vertex count, n counts vertices and m counts edges. The two endpoint fields are fixed width. The BFS model requires a marked seed and marking before each enqueue. It charges for adjacency construction, visited storage initialization, vertices and directed adjacency entries.
- Each scalar declaration and syntactic loop index setup costs one unit. Loop control and simple arithmetic cost five per iteration. A hash access adds 20. A tree access adds five per level, using at least one level and rounding log₂(size) up. Sorting uses 8n log₂ n and vector initialization uses three units per element. Arithmetic uses floating-point estimates, so extremely large totals can lose precision.
- The n field and case count require positive integers. m is optional until the code needs it. Accepted forms include `10000`, `10,000`, `1e4` and `10^4`. The editable rate is in **millions of weighted units per second**. Clearing seconds or rate suppresses timing and risk. The initial one-second limit is a scenario.
- Work for one maximum case is multiplied by the case count once, divided by the rate in units/s and divided by the shared limit. Low is below 0.5, Medium includes 0.5 and 1, and High exceeds 1. The crossing search brackets and bisects the first n strictly over budget, holding other inputs fixed. These uncalibrated bands describe budget consumption. They cannot predict a judge verdict or supply probabilities.

### Reference checks

One case, one second, 100 million units/s. Pair work is `2 + 5n + 5n(n−1)/2`. Complement hashing uses `2 + 65n`, including three modeled table accesses per iteration.

| Method | n | Weighted units | Band |
| --- | ---: | ---: | --- |
| Pair search | 1,000 | 2,502,502 | Low |
| Pair search | 5,000 | 62,512,502 | Medium |
| Pair search | 6,324 | 99,998,252 | Medium |
| Pair search | 6,325 | 100,029,877 | High |
| Pair search | 10,000 | 250,025,002 | High |
| Complement hashing | 10,000 | 650,002 | Low |

## Developer build privacy and boundaries

The extension requests `activeTab`, `sidePanel`, `scripting` and `storage`. Automatic saving uses a persistent content-script declaration scoped to HTTPS `/problems/*` on leetcode.com and www.leetcode.com. The isolated top-frame script checks the practice path and document visibility before reading the rendered description. It never opens other pages or accesses the editor. If a single-page navigation starts outside the matched paths, reload the practice URL to activate the script. Hidden descriptions, unrecognized markup or very brief visits can leave sizes unsaved.

The service worker classifies the active URL locally and sends the panel a mode, tab ID and revision. While the live panel is visible, it checks the granted active tab roughly every 650 ms. The editor reader checks the origin and practice path before reading the current C++ model through Monaco. Query strings and fragments do not supply facts. Recognized contest, live assessment and interview routes are blocked. Route detection cannot identify every restricted setting, especially custom domains or embedded assessments. Use only for permitted practice.

There are no automatic clipboard reads, persistent drafts, account access, submissions, analytics, network services or execution of editor input. The panel passes source to its local worker in memory. The extension policy denies network connections. Paid AI, remote execution, publishing and full HackerRank support are outside this milestone.

## Files and verification limits

- `public/` contains the manifest and toolbar icons. Vite emits the panel, service worker and dedicated worker into `dist/`.
- `vite.content.config.ts` bundles `src/capture.ts` as an independent content script. `src/description.ts` reads the visible description, and `src/sizes.ts` validates and serializes numeric bounds. The offline smoke test checks automatic saving before opening the panel, updates, navigation, fallback, pause and resume.
- `scripts/build-database.mjs`, `scripts/bounds.ts` and `vite.config.ts` prepare the offline data. `src/database.ts` resolves sizes and records, `src/reference.ts` explains techniques, and `tests/database.test.ts` checks the source, index, fallback rules and optional imports.
- `src/background.ts` and `src/context.ts` handle activation and navigation. `src/leetcode.ts` handles read-only editor sync. `src/main.tsx`, `Editor.tsx`, `Report.tsx` and `style.css` implement the panel.
- `src/constraints.ts` parses visible problem bounds. `src/strategies.ts` contains the local approaches and conditional matching rules. `src/inputs.ts`, `recognize.ts`, `model.ts`, `analysis.ts`, `worker.ts` and `src/catalog/` implement validation, analysis and fixtures.
- `tests/analysis.test.ts`, `tests/practice.test.ts` and `tests/leetcode.test.ts` cover the rules and reader guards. `scripts/` contains the optional Chrome and C++ checks, including constraint extraction, size overrides, solution changes and a practice problem absent from the catalog.

Verified with headless Chrome for Testing 160.0.8195.19 against offline fixture pages running Monaco Editor 0.52.2. Monaco is a development dependency used by the smoke test only. The test exercises offscreen code, live edits, extra editors, missing models, language switches and manual draft isolation. Separate live checks used signed-out Chrome for Testing on 30 LeetCode practice pages. Each check compared an original C++ implementation in Monaco with the mirrored source, the detected sizes and the panel's risk band. The user's regular browser profile, Chrome 116 itself, screen readers and judge runtime calibration remain unverified.
