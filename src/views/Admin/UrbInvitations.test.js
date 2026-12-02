import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import UrbInvitations from './UrbInvitations';
const mockGet = jest.fn();
const mockAction = jest.fn();
jest.mock('../../api/AdminAPI', () => class { get(...args) { return mockGet(...args); } invitationAction(...args) { return mockAction(...args); } });
beforeEach(() => {
  mockGet.mockReset().mockResolvedValue({ ok: true, data: { rows: [{ id: 9, email: 'member@example.test', issuer: 'admin', expires_at: '2030-01-01', status: 'Pending' }], total: 1, pageSize: 20 } });
  mockAction.mockReset().mockResolvedValue({ ok: true, data: { invitation: { email: 'member@example.test', expires_at: '2030-01-01' }, link: 'https://portal.example/register/urb#token=private' } });
  Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: jest.fn().mockResolvedValue() } });
});
test('generates and copies a link once, then clears it when closed', async () => {
  render(<UrbInvitations />);
  await screen.findByText('member@example.test');
  fireEvent.click(screen.getByRole('button', { name: 'Invite URB member' }));
  fireEvent.change(screen.getByLabelText('Member email address'), { target: { value: 'member@example.test' } });
  fireEvent.click(screen.getByRole('button', { name: 'Generate invitation link' }));
  await screen.findByLabelText('Private registration link');
  expect(mockAction).toHaveBeenCalledWith('', { email: 'member@example.test' });
  fireEvent.click(screen.getByRole('button', { name: 'Copy link' }));
  await screen.findByText('Link copied.');
  expect(navigator.clipboard.writeText).toHaveBeenCalledWith('https://portal.example/register/urb#token=private');
  fireEvent.click(screen.getByRole('button', { name: 'Done' }));
  await waitFor(() => expect(screen.queryByLabelText('Private registration link')).toBeNull());
  fireEvent.click(screen.getByRole('button', { name: 'Invite URB member' }));
  expect(screen.getByLabelText('Member email address')).toBeTruthy();
});
test('replacement uses the invitation action and shows the new link', async () => {
  render(<UrbInvitations />);
  fireEvent.click(await screen.findByRole('button', { name: 'Replace link' }));
  await screen.findByLabelText('Private registration link');
  expect(mockAction).toHaveBeenCalledWith('9/replace', undefined);
});
