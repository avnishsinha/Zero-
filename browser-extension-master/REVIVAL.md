# Revival development
Use Node 22.16.0 and pnpm 8.15.9. From this directory:
```sh
pnpm install --frozen-lockfile --ignore-scripts
pnpm run test --runInBand
pnpm run build
```
The existing pnpm lock is authoritative. Install scripts are temporarily disabled because the legacy node-sass package is incompatible with Node 22; the webpack build no longer uses Sass. Remove obsolete packages and regenerate the lock in a network-enabled environment before release. The old OpenAI SDK is no longer used by the agent, but remains in the lock and manifest until that cleanup.

Load build/ as an unpacked extension in Chrome. Enter a session-only API key and test click, text entry, failure, cancellation and switching tabs on a local test page. Never use sensitive pages for smoke tests: page observations are sent to the model provider. The agent requires action approval and checks completion using page text or manual confirmation; semantic verification remains incomplete.

CI runs install, Jest and webpack. Lint, TypeScript checking, live model calls and browser integration are not yet validated.

Sprint 3: CI run 47181690877 passed all 19 existing tests after correcting pnpm argument forwarding; webpack then failed on a stray brace, fixed in 74079a8. Seven additional mocked task lifecycle cases were added. Removed the alternate Yarn lock, superseded TypeScript Jest config and unused Sass demo. Sprint 4 commit 8350c65 subsequently passed 31 tests across five suites and compiled successfully with three performance warnings (CI run 47182415657).

## Sprint 4 browser smoke test
Run `python3 -m http.server 8765 --bind 127.0.0.1` from this directory and open http://127.0.0.1:8765/fixtures/browser-smoke.html in Chrome. Load build/ unpacked, use a test API key, request saving display name Demo, and enter expected completion text "Fixture saved: Demo". Approve each action; repeat and reject the simulated destructive action, test Stop during a request, and test a missing completion marker. Never test on sensitive pages. All actions require confirmation; without a marker, completion requires manual confirmation. Marker matching is not semantic proof and may match preexisting or malicious text. Native confirmation dialogs, target identity across navigation, and in-flight CDP actions require real Chrome testing. Voice is disabled pending secure redesign. Password/hidden fields and executable nodes are filtered but other page text may contain secrets. No real browser test has been executed.
