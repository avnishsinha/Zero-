import { availableActions, ActionPayload } from './availableActions';
import { ParsedResponse } from './parseResponse';

export function parseToolCall(name: unknown, raw: unknown): ParsedResponse {
  const tool = availableActions.find(a => a.name === name);
  if (!tool || typeof raw !== 'string') return { error: 'Unknown or malformed tool call' };
  let args: Record<string, unknown>;
  try {
    args = JSON.parse(raw);
    if (!args || typeof args !== 'object' || Array.isArray(args)) throw new Error();
  } catch {
    return { error: 'Invalid tool arguments JSON' };
  }
  if (Object.keys(args).length !== tool.args.length ||
      !tool.args.every(a => Object.prototype.hasOwnProperty.call(args, a.name) &&
        (a.type === 'number' ? Number.isSafeInteger(args[a.name]) && Number(args[a.name]) >= 0 :
          typeof args[a.name] === 'string'))) {
    return { error: 'Invalid tool argument schema' };
  }
  return {
    thought: tool.description,
    action: tool.name + ' ' + JSON.stringify(args),
    parsedAction: { name: tool.name, args } as ActionPayload,
  };
}
