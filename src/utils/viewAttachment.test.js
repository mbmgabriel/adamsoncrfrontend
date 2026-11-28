import { viewAttachment } from './viewAttachment';

let viewer;
beforeEach(() => {
  jest.useFakeTimers();
  localStorage.setItem('token', 'test-token');
  viewer = { opener: {}, location: { replace: jest.fn() }, close: jest.fn() };
  jest.spyOn(window, 'open').mockReturnValue(viewer);
  global.fetch = jest.fn().mockResolvedValue({ ok: true, blob: async () => new Blob(['%PDF-1.4'], { type: 'application/pdf' }) });
  URL.createObjectURL = jest.fn().mockReturnValue('blob:preview');
  URL.revokeObjectURL = jest.fn();
});
afterEach(() => {
  jest.restoreAllMocks();
  jest.useRealTimers();
  localStorage.clear();
});

test('opens an authenticated attachment in a separate viewer', async () => {
  await viewAttachment('/attachment');
  expect(fetch).toHaveBeenCalledWith(expect.stringContaining('/attachment'), { headers: { Authorization: 'Bearer test-token' } });
  expect(viewer.opener).toBeNull();
  expect(viewer.location.replace).toHaveBeenCalledWith('blob:preview');
  expect(URL.revokeObjectURL).not.toHaveBeenCalled();
  jest.runAllTimers();
  expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:preview');
});

test('closes the empty viewer when access fails', async () => {
  fetch.mockResolvedValue({ ok: false });
  await expect(viewAttachment('/attachment')).rejects.toThrow('could not be opened');
  expect(viewer.close).toHaveBeenCalled();
  expect(URL.createObjectURL).not.toHaveBeenCalled();
});

test('reports a blocked viewer before fetching', async () => {
  window.open.mockReturnValue(null);
  await expect(viewAttachment('/attachment')).rejects.toThrow('Allow pop-ups');
  expect(fetch).not.toHaveBeenCalled();
});
