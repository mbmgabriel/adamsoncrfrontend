import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import UrbRegistration from './UrbRegistration';
const mockValidate = jest.fn();
const mockRegister = jest.fn();
jest.mock('../api/Auth', () => class {
  validateUrbInvitation(...args) { return mockValidate(...args); }
  registerUrb(...args) { return mockRegister(...args); }
  registrationOptions() { return Promise.resolve({ ok: true, data: { colleges: [], departments: [] } }); }
});
beforeAll(() => { global.TextEncoder = require('util').TextEncoder; });
beforeEach(() => {
  localStorage.clear();
  window.history.replaceState({}, '', '/register/urb#token=private-token');
  mockValidate.mockReset().mockResolvedValue({ ok: true, data: { email: 'member@example.test', expires_at: '2030-01-01T00:00:00Z' } });
  mockRegister.mockReset().mockResolvedValue({ ok: true, status: 201 });
});
const open = () => render(<React.StrictMode><MemoryRouter><UrbRegistration /></MemoryRouter></React.StrictMode>);
async function fill() {
  await screen.findByLabelText('Invited email');
  for (const [label, value] of [['First name', 'First'], ['Last name', 'Last'], ['Username', 'urb_member'], ['Password', 'password123'], ['Confirm password', 'password123']]) fireEvent.change(screen.getByLabelText(label), { target: { value } });
}
test('removes the secret fragment and submits a fixed-role invitation without editable email', async () => {
  open(); await fill();
  expect(window.location.hash).toBe('');
  expect(screen.getByLabelText('Invited email').readOnly).toBe(true);
  fireEvent.click(screen.getByRole('button', { name: 'Create URB account' }));
  await screen.findByText('Account created');
  const data = mockRegister.mock.calls[0][0];
  expect(data.token).toBe('private-token');
  expect(data.email).toBeUndefined(); expect(data.role_id).toBeUndefined();
  expect(data.confirm_password).toBe('password123');
  expect(data.dept_id).toBeUndefined();
});
test('keeps the invitation in memory while the existing user signs out', async () => {
  localStorage.setItem('token', 'existing-session'); open();
  expect(mockValidate).not.toHaveBeenCalled();
  expect(window.location.hash).toBe('');
  fireEvent.click(screen.getByRole('button', { name: 'Sign out and continue' }));
  await screen.findByLabelText('Invited email');
  expect(mockValidate).toHaveBeenCalledWith('private-token');
  expect(localStorage.getItem('token')).toBeNull();
});
test('unavailable invitations do not show the registration form', async () => {
  mockValidate.mockResolvedValue({ ok: false, status: 410 }); open();
  await screen.findByText('Invitation unavailable');
  expect(screen.queryByLabelText('Password')).toBeNull();
});
test('password mismatch does not submit or consume an invitation', async () => {
  open(); await fill();
  fireEvent.change(screen.getByLabelText('Confirm password'), { target: { value: 'different' } });
  fireEvent.click(screen.getByRole('button', { name: 'Create URB account' }));
  expect(screen.getByText('The passwords do not match.')).toBeTruthy();
  expect(mockRegister).not.toHaveBeenCalled();
});
test('rate-limit errors remain retryable', async () => {
  mockValidate.mockResolvedValueOnce({ ok: false, status: 429, data: { message: 'Try again in 60 seconds.' } });
  // Avoid StrictMode's intentional second effect consuming the mocked retry.
  render(<MemoryRouter><UrbRegistration /></MemoryRouter>);
  await screen.findByText('Try again in 60 seconds.');
  fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
  await screen.findByLabelText('Invited email');
});
test('missing tokens ask the visitor to contact the administrator', async () => {
  window.history.replaceState({}, '', '/register/urb'); open();
  await screen.findByText('Invitation unavailable');
  await waitFor(() => expect(mockValidate).not.toHaveBeenCalled());
});

test('accepts a replacement link opened in the same page without persisting its token', async () => {
  open(); await screen.findByLabelText('Invited email');
  window.history.replaceState({}, '', '/register/urb#token=replacement-token');
  fireEvent(window, new Event('hashchange'));
  await waitFor(() => expect(mockValidate).toHaveBeenCalledWith('replacement-token'));
  expect(window.location.hash).toBe('');
});
