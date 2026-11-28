import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter, Route } from 'react-router-dom';
import URBReviewBoard from './URBReviewBoard';

const mockWorkflow = jest.fn();
const mockMembers = jest.fn();
const mockAssign = jest.fn();
jest.mock('../../components/Layout/MainContainer', () => ({ children }) => <div>{children}</div>);
jest.mock('../../api/ResearchApplicationAPI', () => class {
  fetchWorkflow(id) { return mockWorkflow(id); }
  fetchUrbMembers() { return mockMembers(); }
  assignUrbMembers(...args) { return mockAssign(...args); }
});
const members = [{ id: 11, first_name: 'Reviewer', last_name: 'One' }, { id: 12, first_name: 'Reviewer', last_name: 'Two' }];
beforeEach(() => {
  localStorage.setItem('role_id', '6');
  localStorage.setItem('role', 'CRD staff');
  mockWorkflow.mockReset(); mockMembers.mockReset(); mockAssign.mockReset();
  mockWorkflow.mockResolvedValue({ ok: true, data: { research: { title: 'URB proposal' }, workflow: { can_assign_urb: true, assigned_urb: [] } } });
  mockMembers.mockResolvedValue({ ok: true, data: { members } });
  mockAssign.mockResolvedValue({ ok: true });
});
afterEach(() => localStorage.clear());
const open = () => render(<MemoryRouter initialEntries={['/urb-review?research_id=81']}><Route path="/urb-review"><URBReviewBoard /></Route><Route path="/review-form/:id"><p>Research review</p></Route></MemoryRouter>);

test('starts with one reviewer slot and can save one assigned member', async () => {
  open();
  const select = await screen.findByRole('combobox');
  expect(screen.getAllByRole('combobox')).toHaveLength(1);
  fireEvent.change(select, { target: { value: '11' } });
  fireEvent.click(screen.getByRole('button', { name: 'Save reviewers' }));
  await waitFor(() => expect(mockAssign).toHaveBeenCalledWith('81', [11]));
  await screen.findByText('Research review');
});

test('preserves existing assignments and allows reducing to one slot', async () => {
  mockWorkflow.mockResolvedValue({ ok: true, data: { research: { title: 'URB proposal' }, workflow: { can_assign_urb: true, assigned_urb: [{ user_id: 11, status_id: 4 }, { user_id: 12, status_id: 4 }] } } });
  open();
  await screen.findByDisplayValue('Reviewer Two');
  expect(screen.getAllByRole('combobox').map(select => select.value)).toEqual(['11', '12']);
  fireEvent.click(screen.getByRole('button', { name: 'Remove reviewer 2' }));
  expect(screen.getAllByRole('combobox')).toHaveLength(1);
  expect(screen.getByRole('button', { name: 'Remove reviewer 1' }).disabled).toBe(false);
  fireEvent.click(screen.getByRole('button', { name: 'Add reviewer' }));
  expect(screen.getAllByRole('combobox')).toHaveLength(2);
});

test('permits saving when only one active URB member exists', async () => {
  mockMembers.mockResolvedValue({ ok: true, data: { members: members.slice(0, 1) } });
  open();
  await screen.findByRole('combobox');
  expect(screen.getByRole('button', { name: 'Save reviewers' }).disabled).toBe(false);
  expect(screen.getByRole('button', { name: 'Add reviewer' }).disabled).toBe(true);
});

test('staff can remove an approved reviewer and clear the last assignment', async () => {
  mockWorkflow.mockResolvedValue({ ok: true, data: { research: { title: 'URB proposal' }, workflow: { can_assign_urb: true, assigned_urb: [{ user_id: 11, status_id: 6 }] } } });
  open();
  await screen.findByDisplayValue('Reviewer One');
  expect(screen.getByRole('combobox').disabled).toBe(true);
  fireEvent.click(screen.getByRole('button', { name: 'Remove reviewer 1' }));
  expect(screen.queryByRole('combobox')).toBeNull();
  expect(screen.getByText(/No URB reviewers selected/)).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Save reviewers' }));
  await waitFor(() => expect(mockAssign).toHaveBeenCalledWith('81', []));
});

test('staff can save the default blank selection without URB review', async () => {
  open();
  await screen.findByRole('combobox');
  fireEvent.click(screen.getByRole('button', { name: 'Save reviewers' }));
  await waitFor(() => expect(mockAssign).toHaveBeenCalledWith('81', []));
});

test('staff can skip URB review when no active reviewer accounts exist', async () => {
  mockMembers.mockResolvedValue({ ok: true, data: { members: [] } });
  open();
  await screen.findByRole('combobox');
  expect(screen.getByRole('button', { name: 'Save reviewers' }).disabled).toBe(false);
  fireEvent.click(screen.getByRole('button', { name: 'Save reviewers' }));
  await waitFor(() => expect(mockAssign).toHaveBeenCalledWith('81', []));
});
