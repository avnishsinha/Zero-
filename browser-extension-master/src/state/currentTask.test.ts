import { create } from 'zustand';
import { immer } from 'zustand/middleware/immer';
import { createCurrentTaskSlice } from './currentTask';
import type { StoreType } from './store';
import { attachDebugger, detachDebugger } from '../helpers/chromeDebugger';
import { determineNextAction } from '../helpers/determineNextAction';
import { getSimplifiedDom } from '../helpers/simplifyDom';
import { callDOMAction } from '../helpers/domActions';

jest.mock('../helpers/chromeDebugger', () => ({ attachDebugger: jest.fn(), detachDebugger: jest.fn() }));
jest.mock('../helpers/determineNextAction', () => ({ determineNextAction: jest.fn() }));
jest.mock('../helpers/simplifyDom', () => ({ getSimplifiedDom: jest.fn() }));
jest.mock('../helpers/domActions', () => ({ callDOMAction: jest.fn() }));
jest.mock('../helpers/shrinkHTML/templatize', () => ({ __esModule: true, default: () => '<button/>' }));
jest.mock('../helpers/utils', () => ({ sleep: async () => {}, truthyFilter: Boolean }));

const makeStore = () => create<StoreType>()(immer((...a) => ({
  currentTask: createCurrentTaskSlice(...a),
  ui: { instructions: 'test', actions: { setInstructions: jest.fn() } },
  settings: { selectedModel: 'test', openAIKey: null, actions: { update: jest.fn() } },
})));
const query = (name: string) => ({
  prompt: '', response: '', usage: { prompt_tokens: 0, completion_tokens: 0, total_tokens: 0 },
  action: { thought: '', action: name, parsedAction: { name, args: name === 'click' ? { elementId: 1 } : {} } },
});
const model = determineNextAction as jest.Mock;
beforeEach(() => {
  jest.resetAllMocks();
  Object.defineProperty(globalThis, 'chrome', { configurable: true, value: { tabs: { query: jest.fn().mockResolvedValue([{ id: 7 }]), get: jest.fn().mockResolvedValue({ url: 'http://localhost/' }) } } });
  (getSimplifiedDom as jest.Mock).mockResolvedValue({ outerHTML: '<button/>' });
});
it.each([['finish', 'success'], ['fail', 'error']])('handles %s as %s', async (name, status) => {
  const store = makeStore();
  model.mockResolvedValue(query(name));
  await store.getState().currentTask.actions.runTask(jest.fn(), () => true);
  expect(store.getState().currentTask).toMatchObject({ status, actionStatus: 'idle' });
  expect(detachDebugger).toHaveBeenCalledWith(7);
});
it('does not detach when attach fails', async () => {
  const store = makeStore();
  (attachDebugger as jest.Mock).mockRejectedValue(new Error('attach failed'));
  await store.getState().currentTask.actions.runTask(jest.fn(), () => true);
  expect(store.getState().currentTask.status).toBe('error');
  expect(detachDebugger).not.toHaveBeenCalled();
});
it('fails on missing DOM', async () => {
  const store = makeStore();
  (getSimplifiedDom as jest.Mock).mockResolvedValue(null);
  await store.getState().currentTask.actions.runTask(jest.fn(), () => true);
  expect(store.getState().currentTask.status).toBe('error');
  expect(model).not.toHaveBeenCalled();
});
it('stops after 50 actions', async () => {
  const store = makeStore();
  model.mockResolvedValue(query('click'));
  await store.getState().currentTask.actions.runTask(jest.fn(), () => true);
  expect(store.getState().currentTask.status).toBe('error');
  expect(callDOMAction).toHaveBeenCalledTimes(50);
});
it('does not execute a model response after cancellation', async () => {
  const store = makeStore();
  model.mockImplementation(async () => {
    store.getState().currentTask.actions.interrupt();
    return query('click');
  });
  await store.getState().currentTask.actions.runTask(jest.fn(), () => true);
  expect(store.getState().currentTask).toMatchObject({ status: 'interrupted', actionStatus: 'idle' });
  expect(callDOMAction).not.toHaveBeenCalled();
});
it('reports debugger cleanup failure', async () => {
  const store = makeStore();
  model.mockResolvedValue(query('finish'));
  (detachDebugger as jest.Mock).mockRejectedValue(new Error('detach failed'));
  await store.getState().currentTask.actions.runTask(jest.fn(), () => true);
  expect(store.getState().currentTask).toMatchObject({ status: 'error', actionStatus: 'idle' });
});

it('denies browser actions by default', async () => {
  const store = makeStore();
  model.mockResolvedValue(query('click'));
  await store.getState().currentTask.actions.runTask(jest.fn());
  expect(store.getState().currentTask.status).toBe('interrupted');
  expect(callDOMAction).not.toHaveBeenCalled();
});
it('rejects finish without expected evidence', async () => {
  const store = makeStore();
  model.mockResolvedValue(query('finish'));
  await store.getState().currentTask.actions.runTask(jest.fn(), () => true, 'Saved');
  expect(store.getState().currentTask.status).toBe('error');
});
it('accepts finish with expected page text', async () => {
  const store = makeStore();
  model.mockResolvedValue(query('finish'));
  (getSimplifiedDom as jest.Mock).mockResolvedValue({ outerHTML: '<p>Saved</p>', textContent: 'Saved' });
  await store.getState().currentTask.actions.runTask(jest.fn(), () => false, 'Saved');
  expect(store.getState().currentTask.status).toBe('success');
});
it('aborts model signal on stop', async () => {
  const store = makeStore();
  model.mockImplementation(async (...args) => {
    store.getState().currentTask.actions.interrupt();
    expect(args[5].aborted).toBe(true);
    return query('click');
  });
  await store.getState().currentTask.actions.runTask(jest.fn(), () => true);
  expect(callDOMAction).not.toHaveBeenCalled();
});
