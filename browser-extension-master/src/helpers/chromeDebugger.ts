export async function attachDebugger(tabId: number) {
  await chrome.debugger.attach({ tabId }, '1.2');
  try {
    await chrome.debugger.sendCommand({ tabId }, 'DOM.enable');
    await chrome.debugger.sendCommand({ tabId }, 'Runtime.enable');
  } catch (error) {
    await chrome.debugger.detach({ tabId }).catch(() => undefined);
    throw error;
  }
}

export async function detachDebugger(tabId: number) {
  await chrome.debugger.detach({ tabId });
}
