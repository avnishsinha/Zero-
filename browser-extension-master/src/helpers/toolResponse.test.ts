import { describe, it, expect } from '@jest/globals';
import { parseToolCall } from './toolResponse';

describe('structured tool validation', () => {
  it('preserves punctuation and multiline text', () => {
    const value = 'hello, (world)\n"quoted"';
    expect(parseToolCall('setValue', JSON.stringify({ elementId: 12, value }))).toMatchObject({
      parsedAction: { name: 'setValue', args: { elementId: 12, value } },
    });
  });
  it.each([
    ['unknown', '{}'], ['click', 'bad json'], ['click', 'null'],
    ['click', '{"elementId":"1"}'], ['click', '{"elementId":1.5}'],
    ['click', '{"elementId":-1}'], ['click', '{"elementId":1,"extra":true}'],
    ['setValue', '{"elementId":1}'], ['finish', '[]'],
  ])('rejects invalid call %s %s', (name, args) => {
    expect(parseToolCall(name, args)).toHaveProperty('error');
  });
  it.each(['finish', 'fail'])('accepts terminal tool %s', name => {
    expect(parseToolCall(name, '{}')).toMatchObject({ parsedAction: { name, args: {} } });
  });
});
