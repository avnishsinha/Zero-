# Revival development
Use Node 22.16.0 and pnpm 8.15.9. From this directory:
```sh
pnpm install --frozen-lockfile --ignore-scripts
pnpm run test --runInBand
pnpm run build
```
The existing pnpm lock is authoritative. Install scripts are temporarily disabled because the legacy node-sass package is incompatible with Node 22; the webpack build no longer uses Sass. Remove obsolete packages and regenerate the lock in a network-enabled environment before release. The old OpenAI SDK is no longer used by the agent, but remains in the lock and manifest until that cleanup.

Load build/ as an unpacked extension in Chrome. Enter a session-only API key and test click, text entry, failure, cancellation and switching tabs on a local test page. Never use sensitive pages for smoke tests: page observations are sent to the model provider. The agent does not yet enforce approval gates or independently verify completion.

CI runs install, Jest and webpack. Lint, TypeScript checking, live model calls and browser integration are not yet validated.

Sprint 3: CI run 47181690877 passed all 19 existing tests after correcting pnpm argument forwarding; webpack then failed on a stray brace, fixed in 74079a8. Seven additional mocked task lifecycle cases were added. Removed the alternate Yarn lock, superseded TypeScript Jest config and unused Sass demo. Await CI on the latest revision before treating the build or new tests as passing.
