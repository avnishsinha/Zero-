import type { TokenUsage } from '../helpers/determineNextAction';
import { attachDebugger, detachDebugger } from '../helpers/chromeDebugger';
import { callDOMAction } from '../helpers/domActions';
import {
  ParsedResponse,
  ParsedResponseSuccess,
} from '../helpers/parseResponse';
import { determineNextAction } from '../helpers/determineNextAction';
import templatize from '../helpers/shrinkHTML/templatize';
import { getSimplifiedDom } from '../helpers/simplifyDom';
import { sleep, truthyFilter } from '../helpers/utils';
import { MyStateCreator } from './store';

export type TaskHistoryEntry = {
  prompt: string;
  response: string;
  action: ParsedResponse;
  usage: TokenUsage;
};

export type CurrentTaskSlice = {
  tabId: number;
  instructions: string | null;
  history: TaskHistoryEntry[];
  status: 'idle' | 'running' | 'success' | 'error' | 'interrupted';
  actionStatus:
    | 'idle'
    | 'attaching-debugger'
    | 'pulling-dom'
    | 'transforming-dom'
    | 'performing-query'
    | 'performing-action'
    | 'waiting';
  actions: {
    runTask: (onError: (error: string) => void, approve?: (message: string) => boolean, expectedText?: string) => Promise<void>;
    interrupt: () => void;
  };
};
export const createCurrentTaskSlice: MyStateCreator<CurrentTaskSlice> = (
  set,
  get
) => {
  let controller: AbortController | undefined;
  return ({
  tabId: -1,
  instructions: null,
  history: [],
  status: 'idle',
  actionStatus: 'idle',
  actions: {
    runTask: async (onError, approve = () => false, expectedText = '') => {
      const wasStopped = () => get().currentTask.status !== 'running';
      const setActionStatus = (status: CurrentTaskSlice['actionStatus']) => {
        set((state) => {
          state.currentTask.actionStatus = status;
        });
      };

      const instructions = get().ui.instructions;

      if (!instructions || get().currentTask.actionStatus !== 'idle' || get().currentTask.status === 'running') return;

      set((state) => {
        state.currentTask.tabId = -1;
        state.currentTask.instructions = instructions;
        state.currentTask.history = [];
        state.currentTask.status = 'running';
        state.currentTask.actionStatus = 'attaching-debugger';
      });

      controller = new AbortController();
      const signal = controller.signal;
      let attached = false;
      try {
        const activeTab = (
          await chrome.tabs.query({ active: true, currentWindow: true })
        )[0];

        if (activeTab?.id == null) throw new Error('No active tab found');
        const tabId = activeTab.id;
        set((state) => {
          state.currentTask.tabId = tabId;
        });

        if (wasStopped()) return;
        await attachDebugger(tabId);
        attached = true;

        // eslint-disable-next-line no-constant-condition
        while (true) {
          if (wasStopped()) break;

          setActionStatus('pulling-dom');
          const pageDOM = await getSimplifiedDom();
          if (wasStopped()) break;
          if (!pageDOM) {
            set((state) => {
              state.currentTask.status = 'error';
            });
            break;
          }
          const html = pageDOM.outerHTML;

          if (wasStopped()) break;
          setActionStatus('transforming-dom');
          const currentDom = templatize(html);

          const previousActions = get()
            .currentTask.history.map((entry) => entry.action)
            .filter(truthyFilter);

          setActionStatus('performing-query');

          const query = await determineNextAction(
            instructions,
            previousActions.filter(
              (pa) => !('error' in pa)
            ) as ParsedResponseSuccess[],
            currentDom,
            3,
            onError,
            signal
          );

          if (wasStopped()) break;
          if (!query) {
            set((state) => {
              state.currentTask.status = 'error';
            });
            break;
          }

          if (wasStopped()) break;

          setActionStatus('performing-action');
          const action = query.action;

          set((state) => {
            state.currentTask.history.push({
              prompt: query.prompt,
              response: query.response,
              action,
              usage: query.usage,
            });
          });
          if ('error' in action) {
            onError(action.error);
            set((state) => { state.currentTask.status = 'error'; });
            break;
          }
          if (action.parsedAction.name === 'finish') {
            const observed = await getSimplifiedDom();
            if (wasStopped()) break;
            const verified = !!observed && (expectedText.trim()
              ? (observed.textContent || '').includes(expectedText.trim())
              : approve('The model reports completion. Inspect the target page and confirm the task is actually complete.'));
            if (wasStopped()) break;
            set(state => { state.currentTask.status = verified ? 'success' : 'error'; });
            if (!verified) onError('Completion could not be verified');
            break;
          }
          if (action.parsedAction.name === 'fail') {
            set((state) => {
              state.currentTask.status = 'error';
            });
            break;
          }

          const target = await chrome.tabs.get(tabId);
          if (wasStopped()) break;
          const description = action.parsedAction.name === 'setValue'
            ? 'Enter text: ' + action.parsedAction.args.value
            : 'Click element #' + action.parsedAction.args.elementId;
          if (!approve('Approve browser action on ' + (target.url || 'unknown URL') + '?\n' + description)) {
            set(state => { state.currentTask.status = 'interrupted'; });
            break;
          }
          if (wasStopped()) break;
          const confirmedTarget = await chrome.tabs.get(tabId);
          if (wasStopped()) break;
          if (!target.url || confirmedTarget.url !== target.url) throw new Error('Target URL changed or unavailable during approval');
          if (action.parsedAction.name === 'click') {
            await callDOMAction('click', action.parsedAction.args);
          } else if (action.parsedAction.name === 'setValue') {
            await callDOMAction(
              action?.parsedAction.name,
              action?.parsedAction.args
            );
          }

          if (wasStopped()) break;

          // While testing let's automatically stop after 50 actions to avoid
          // infinite loops
          if (get().currentTask.history.length >= 50) {
            onError('Task exceeded the 50-action limit');
            set((state) => { state.currentTask.status = 'error'; });
            break;
          }

          setActionStatus('waiting');
          // sleep 2 seconds. This is pretty arbitrary; we should figure out a better way to determine when the page has settled.
          await sleep(2000);
        }

      } catch (e: any) {
        if (!wasStopped()) {
          onError(e instanceof Error ? e.message : String(e));
          set((state) => { state.currentTask.status = 'error'; });
        }
      } finally {
        try {
          const tabId = get().currentTask.tabId;
          if (attached) await detachDebugger(tabId);
        } catch (error) {
          if (get().currentTask.status !== 'interrupted') {
            set((state) => { state.currentTask.status = 'error'; });
          }
          onError('Debugger cleanup failed');
        } finally {
          controller = undefined;
          set((state) => { state.currentTask.actionStatus = 'idle'; });
        }
      }
    },
    interrupt: () => {
      controller?.abort();
      set((state) => {
        if (state.currentTask.status === 'running') state.currentTask.status = 'interrupted';
      });
    },
  },
});
};
