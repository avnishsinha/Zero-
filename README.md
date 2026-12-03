# zer0

An experimental AI browser agent that turns natural-language instructions into browser actions, originally built at Cal Hacks.

**Status:** v2 revival — development preview on `v2/revival`. Not production-ready. [Draft PR #1](https://github.com/avnishsinha/Zero-/pull/1).

## What works in the current implementation

- Structured OpenAI tool calls for clicking and entering text.
- Explicit approval before each browser action.
- Task history, cancellation and error reporting.
- Completion checks using user-supplied page text or manual confirmation.
- Session-only API keys and filtering of password/hidden inputs.

These features have automated coverage, but real Chrome behavior and live API requests still require validation. Voice input and Azure integration are not supported in the current revival workflow.

## Quick start (macOS / Chrome)

Requirements: Node.js 22.16.0, pnpm 8.15.9, Git, Chrome, Python 3 for the smoke fixture, and an OpenAI API key with API billing/model access.

If using nvm:

```sh
nvm install 22.16.0
nvm use 22.16.0
npm install -g pnpm@8.15.9
```

```sh
git clone -b v2/revival https://github.com/avnishsinha/Zero-.git
cd Zero-/browser-extension-master
pnpm install --frozen-lockfile --ignore-scripts
pnpm run test --runInBand
pnpm run build
```

Use the committed pnpm lockfile. Install scripts are temporarily disabled because legacy native Sass dependencies remain.

1. Open `chrome://extensions`.
2. Enable Developer mode and select **Load unpacked**.
3. Select `browser-extension-master/build`.
4. Pin zer0 and open it on a test webpage.
5. Enter an OpenAI API key in the extension and select GPT-4.1 mini or GPT-4.1.

API usage is billed separately from ChatGPT. Never commit your key.

## Local browser smoke test

From `browser-extension-master`, run:

```sh
python3 -m http.server 8765 --bind 127.0.0.1
```

Open http://127.0.0.1:8765/fixtures/browser-smoke.html in Chrome. With that tab active, open zer0.

- Instruction: Fill the display name field with Demo and click Save locally.
- Expected completion text: `Fixture saved: Demo`.

Approve each intended action and inspect the result. Repeat with a rejected action, Stop during a model request, an incorrect completion marker, and the fake password field. Use only dummy data. See [development and smoke-test notes](browser-extension-master/REVIVAL.md).

## Architecture

React 18, TypeScript, Chakra UI, Zustand/Immer, Manifest V3, Chrome debugger API, native HTTP requests to OpenAI Chat Completions, Webpack/Babel and Jest.

```text
browser-extension-master/
  src/common/       Extension UI
  src/helpers/      Model tools, validation and browser actions
  src/pages/        Extension pages and content scripts
  src/state/        Task lifecycle and settings
  fixtures/         Local browser smoke fixture
  utils/            Build scripts
  pnpm-lock.yaml    Reproducible dependency lock
  REVIVAL.md        Development notes
.github/workflows/  CI
```

The agent observes the page, requests a structured action, validates arguments, asks for approval, executes the action and checks completion. Available tools: `click`, `setValue`, `finish`, `fail`.

## Privacy and security

Page observations, instructions and relevant action history are sent to OpenAI; processing is not entirely local. Filtering is incomplete and other page content may contain sensitive data. API keys are held in extension memory for the session. Broad page access and debugger permissions remain. Approval prompts are basic and cannot guarantee target identity. Stop cannot undo actions already dispatched. Text matching is not semantic proof of completion. Prompt injection remains an open risk. Do not use on sensitive or real financial/account workflows.

## Validation and roadmap

[Verified Sprint 4 CI](https://github.com/avnishsinha/Zero-/actions/runs/47182415657) at commit `8350c65`: 31 tests across five suites passed; production build succeeded with three performance warnings. This is a historical CI result, not a claim that subsequent revisions or real browsers have been tested.

Next: real Chrome smoke tests, live model validation, stronger target-aware approvals, dependency cleanup, lint/typechecking, UI redesign and beta readiness.

## 👨‍💻 Team Members and Contributions

### 1. **Avnish**
   - Led the architecture and development of the AI agent system
   - Implemented OpenAI/Azure OpenAI integration
   - Designed the task execution pipeline

### 2. **Armann**
   - Developed the DOM interaction and manipulation system
   - Built the content script injection mechanism
   - Optimized the browser automation engine

### 3. **Utkarsh**
   - Implemented testing framework and wrote unit tests
   - Focused on debugging and error handling
   - Enhanced the deployment and build pipeline

### 4. **Agam**
   - Created the UI components and user interface
   - Developed the responsive layout using Chakra UI
   - Implemented the task history and status displays

---

## Contributing

Use a feature branch based on `v2/revival` during the revival. Run the frozen install, tests and build before opening a PR. Keep generated output, credentials and local files out of Git; commit the pnpm lockfile when dependencies change.

