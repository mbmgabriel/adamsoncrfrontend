import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, Button, Form, Modal, Table } from 'react-bootstrap';
import { FiArrowRight, FiCheck, FiChevronLeft, FiChevronRight, FiClock, FiCopy, FiLink, FiMail, FiShield, FiUser, FiX } from 'react-icons/fi';
import AdminAPI from '../../api/AdminAPI';
const api = new AdminAPI();
const date = value => new Date(value).toLocaleString('en-PH');
export default function UrbInvitations() {
  const [data, setData] = useState(null);
  const [page, setPage] = useState(1);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [show, setShow] = useState(false);
  const [result, setResult] = useState(null);
  const [copied, setCopied] = useState(false);
  const linkInput = useRef(null);
  const load = useCallback(async () => {
    const response = await api.get('urb-invitations', { page });
    if (response.ok) setData(response.data);
    else setError(response.data?.message || 'Invitations could not be loaded.');
  }, [page]);
  useEffect(() => { load(); }, [load]);
  const mutate = async (path, body) => {
    setBusy(true);
    setError('');
    setCopied(false);
    try {
      const response = await api.invitationAction(path, body);
      if (response.ok) {
        if (response.data.link) { setResult(response.data); setShow(true); }
        await load();
      } else setError(response.data?.message || 'The invitation operation could not be completed.');
    } finally { setBusy(false); }
  };
  const close = () => { if (!busy) { setShow(false); setResult(null); setCopied(false); } };
  const total = data?.total || 0;
  const pageCount = data ? Math.max(1, Math.ceil(total / data.pageSize)) : 1;
  return <section className="admin-panel urb-invitations" aria-labelledby="urb-invitations-heading">
    <div className="urb-invitations__heading">
      <div className="urb-invitations__title">
        <span className="urb-invitations__icon"><FiMail aria-hidden="true" /></span>
        <div><div className="urb-invitations__title-line"><h2 id="urb-invitations-heading">URB invitations</h2>{data && <span className="urb-invitations__count">{total}</span>}</div><p>Invite board members to create their account securely.</p></div>
      </div>
      <Button className="urb-invitations__invite" variant="outline-primary" disabled={busy} onClick={() => { setError(''); setResult(null); setShow(true); }}><FiMail aria-hidden="true" />Invite URB member<FiArrowRight aria-hidden="true" /></Button>
    </div>
    <div className="urb-invitations__policy"><FiShield aria-hidden="true" /><span>Private, single-use links</span><span className="urb-invitations__separator" aria-hidden="true">·</span><FiClock aria-hidden="true" /><span>Valid for 72 hours</span></div>
    {error && <Alert variant="danger" className="urb-invitations__error">{error} <Button variant="link" onClick={load}>Reload invitations</Button></Alert>}
    {!data ? !error && <p className="urb-invitations__loading" role="status">Loading invitations…</p> : <>
      <Table responsive className="urb-invitations__table">
        <thead><tr><th scope="col">Recipient</th><th scope="col">Issued by</th><th scope="col">Expires</th><th scope="col">Status</th><th scope="col" className="urb-invitations__actions-heading">Actions</th></tr></thead>
        <tbody>{data.rows.length === 0 ? <tr><td colSpan={5}><div className="urb-invitations__empty"><span><FiMail aria-hidden="true" /></span><div><strong>No invitations yet</strong><p>Invite your first URB member to get started.</p></div></div></td></tr> : data.rows.map(row => <tr key={row.id}>
          <td data-label="Recipient"><div className="urb-invitations__recipient"><span className="urb-invitations__recipient-icon"><FiMail aria-hidden="true" /></span><span>{row.email}</span></div></td>
          <td data-label="Issued by"><span className="urb-invitations__issuer"><FiUser aria-hidden="true" />{row.issuer}</span></td>
          <td data-label="Expires"><time dateTime={row.expires_at} className="urb-invitations__date">{new Date(row.expires_at).toLocaleDateString('en-PH', { month: 'short', day: 'numeric', year: 'numeric' })}<small>{new Date(row.expires_at).toLocaleTimeString('en-PH', { hour: 'numeric', minute: '2-digit' })}</small></time></td>
          <td data-label="Status"><span className={`urb-invitations__status is-${String(row.status).toLowerCase()}`}>{row.status}</span></td>
          <td data-label="Actions"><div className="urb-invitations__actions">{row.status !== 'Accepted' && <Button size="sm" className="urb-invitations__replace" variant="outline-primary" disabled={busy} onClick={() => mutate(`${row.id}/replace`)}><FiLink aria-hidden="true" />Replace link</Button>}{row.status === 'Pending' && <Button size="sm" className="urb-invitations__revoke" variant="link" disabled={busy} onClick={() => mutate(`${row.id}/revoke`)}><FiX aria-hidden="true" />Revoke</Button>}{row.status === 'Accepted' && <span className="urb-invitations__registered"><FiCheck aria-hidden="true" />Registered</span>}</div></td>
        </tr>)}</tbody>
      </Table>
      <div className="urb-invitations__footer"><span>{total} {total === 1 ? 'invitation' : 'invitations'}<span aria-hidden="true"> · </span>Page {page} of {pageCount}</span><div className="urb-invitations__pagination"><Button size="sm" variant="outline-secondary" disabled={page === 1 || busy} onClick={() => setPage(value => value - 1)}><FiChevronLeft aria-hidden="true" />Previous</Button><Button size="sm" variant="outline-secondary" disabled={page >= pageCount || busy} onClick={() => setPage(value => value + 1)}>Next<FiChevronRight aria-hidden="true" /></Button></div></div>
    </>}
    <Modal className="admin-modal admin-invite-modal" show={show} onHide={close} centered backdrop="static" aria-labelledby="urb-invite-title"><Modal.Header closeButton={!busy}><div className="admin-modal-heading"><span className="admin-modal-icon"><FiMail aria-hidden="true" /></span><div><span className="admin-eyebrow">URB membership</span><Modal.Title id="urb-invite-title">{result ? 'Share invitation privately' : 'Invite URB member'}</Modal.Title><p>{result ? 'Copy this private link before closing.' : 'Give a board member secure access to the portal.'}</p></div></div></Modal.Header>
      {result ? <><Modal.Body><p>Recipient: <strong>{result.invitation.email}</strong></p><p>Expires: {date(result.invitation.expires_at)}</p><Alert variant="warning">Anyone with this link can register for this email. Send it privately to the intended member. This link is shown once; replacing it invalidates the previous link.</Alert><Form.Group controlId="urb-invite-link"><Form.Label>Private registration link</Form.Label><Form.Control ref={linkInput} value={result.link} readOnly onFocus={event => event.target.select()} /></Form.Group><Button className="mt-3" onClick={async () => { try { await navigator.clipboard.writeText(result.link); setCopied(true); } catch { linkInput.current?.focus(); linkInput.current?.select(); setCopied(false); } }}><FiCopy aria-hidden="true" /> Copy link</Button><p role="status">{copied ? 'Link copied.' : 'You can also select the link and copy it manually.'}</p></Modal.Body><Modal.Footer><Button onClick={close}>Done</Button></Modal.Footer></> : <Form onSubmit={event => { event.preventDefault(); mutate('', { email: new FormData(event.currentTarget).get('email') }); }}><Modal.Body>{error && <Alert variant="danger">{error}</Alert>}<Form.Group controlId="urb-invite-email"><Form.Label>Member email address</Form.Label><Form.Control name="email" type="email" required maxLength={254} autoComplete="email" disabled={busy} /></Form.Group><p className="mt-3">The member will choose their username and password. Existing accounts must be managed in Users.</p></Modal.Body><Modal.Footer><Button variant="outline-secondary" disabled={busy} onClick={close}>Cancel</Button><Button type="submit" disabled={busy}>{busy ? 'Generating…' : 'Generate invitation link'}</Button></Modal.Footer></Form>}
    </Modal>
  </section>;
}
