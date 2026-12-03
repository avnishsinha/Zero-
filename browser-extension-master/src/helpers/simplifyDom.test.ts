import { getSimplifiedDom } from './simplifyDom';
import { callRPC } from './pageRPC';
jest.mock('./pageRPC', () => ({ callRPC: jest.fn() }));
it('excludes sensitive inputs and scripts while retaining visible status', async () => {
  (callRPC as jest.Mock).mockResolvedValue('<html data-visible="true"><body data-visible="true"><input data-visible="true" data-interactive="true" type="password" value="secret"><input data-visible="true" data-interactive="true" type="hidden" value="hidden-secret"><script data-visible="true">script-secret</script><p data-visible="true" role="status">Fixture saved</p></body></html>');
  const result = await getSimplifiedDom();
  expect(result?.textContent).toContain('Fixture saved');
  expect(result?.outerHTML).not.toContain('secret');
});
