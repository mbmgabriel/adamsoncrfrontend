import React, { useEffect, useState } from 'react';
import { Alert, Button, Form } from 'react-bootstrap';
import { Link } from 'react-router-dom';
import Auth from '../api/Auth';
import AuthLayout from './AuthLayout';

// Memory only; shared briefly across StrictMode's initial double render.
let initialToken = '';
function readToken() {
  const fragment = new URLSearchParams(window.location.hash.slice(1));
  if (fragment.has('token')) {
    initialToken = fragment.get('token') || '';
    window.history.replaceState(window.history.state, '', window.location.pathname + window.location.search);
  }
  return initialToken;
}
const api = new Auth();
export default function UrbRegistration() {
  const [token, setToken] = useState(readToken);
  const [signedIn, setSignedIn] = useState(Boolean(localStorage.getItem('token')));
  const [invitation, setInvitation] = useState(null);
  const [options, setOptions] = useState(null);
  const [college, setCollege] = useState('');
  const [department, setDepartment] = useState('');
  const [error, setError] = useState('');
  const [unavailable, setUnavailable] = useState(false);
  const [busy, setBusy] = useState(false);
  const [complete, setComplete] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => { initialToken = ''; }, []);
  useEffect(() => {
    const changed = () => setSignedIn(Boolean(localStorage.getItem('token')));
    const replacementLink = () => {
      if (!new URLSearchParams(window.location.hash.slice(1)).has('token')) return;
      setToken(readToken());
      initialToken = '';
      setInvitation(null);
      setCollege('');
      setDepartment('');
      setUnavailable(false);
      setComplete(false);
      setError('');
      setAttempt(value => value + 1);
      changed();
    };
    window.addEventListener('storage', changed);
    window.addEventListener('hashchange', replacementLink);
    return () => {
      window.removeEventListener('storage', changed);
      window.removeEventListener('hashchange', replacementLink);
    };
  }, []);
  useEffect(() => {
    if (signedIn || complete) return;
    if (!token) { setUnavailable(true); return; }
    let current = true;
    setError('');
    setInvitation(null);
    api.validateUrbInvitation(token).then(response => {
      if (!current) return;
      if (response.ok) setInvitation(response.data);
      else if (response.status === 410) setUnavailable(true);
      else setError(response.data?.message || 'The invitation could not be checked. Please retry.');
    });
    api.registrationOptions().then(response => {
      if (current) setOptions(response.ok ? response.data : { colleges: [], departments: [] });
    });
    return () => { current = false; };
  }, [token, signedIn, attempt, complete]);
  const submit = async event => {
    event.preventDefault();
    if (busy || !invitation || localStorage.getItem('token')) return;
    const data = Object.fromEntries(new FormData(event.currentTarget));
    if (data.password !== data.confirm_password) { setError('The passwords do not match.'); return; }
    if (new TextEncoder().encode(data.password).length > 72) { setError('Use a password that is at most 72 bytes.'); return; }
    setBusy(true);
    setError('');
    try {
      const response = await api.registerUrb({ ...data, token });
      if (response.ok) { setComplete(true); setToken(''); }
      else if (response.status === 410) { setUnavailable(true); setToken(''); }
      else setError(response.data?.message || 'Registration could not be completed. Please try again.');
    } finally { setBusy(false); }
  };
  const field = (name, label, props = {}) => <Form.Group controlId={`urb-${name}`} key={name}><Form.Label>{label}</Form.Label><Form.Control name={name} maxLength={100} {...props} /></Form.Group>;
  let content;
  if (complete) content = <section className="login_form" role="status"><h2>Account created</h2><p>Your URB member account is ready. Sign in with your new username and password.</p><Button as={Link} to="/" className="primary">Sign in</Button></section>;
  else if (signedIn) content = <section className="login_form"><h2>URB invitation</h2><p>An account is already signed in. Sign out to register the invited member. Your invitation will remain available on this page.</p><Button onClick={() => { localStorage.clear(); setSignedIn(false); window.dispatchEvent(new Event('notifications:refresh')); }}>Sign out and continue</Button></section>;
  else if (unavailable) content = <section className="login_form"><h2>Invitation unavailable</h2><Alert variant="warning">This invitation is missing, expired, revoked, or already used. Contact the administrator for a new invitation.</Alert><Link to="/">Back to sign in</Link></section>;
  else content = <Form className="login_form registration_form" onSubmit={submit}>
    <div className="login_form_heading"><h2>URB member registration</h2><p>Complete your account using your private invitation.</p></div>
    {error && <Alert variant="danger">{error} {!invitation && <Button variant="link" onClick={() => setAttempt(value => value + 1)}>Retry</Button>}</Alert>}
    {!invitation ? !error && <p role="status">Checking invitation…</p> : <>
      <p>Role: <strong>URB Member</strong> · Invitation expires {new Date(invitation.expires_at).toLocaleString('en-PH')}</p>
      <fieldset className="registration_fields" disabled={busy}>
        <Form.Group controlId="urb-email" className="registration_full_width"><Form.Label>Invited email</Form.Label><Form.Control type="email" value={invitation.email} readOnly /></Form.Group>
        {field('first_name', 'First name', { required: true, autoComplete: 'given-name' })}
        {field('last_name', 'Last name', { required: true, autoComplete: 'family-name' })}
        {field('middle_name', 'Middle name (optional)', { autoComplete: 'additional-name' })}
        {field('contact_number', 'Contact number (optional)', { type: 'tel', maxLength: 32, autoComplete: 'tel' })}
        <Form.Group controlId="urb-college"><Form.Label>College (optional)</Form.Label><Form.Select value={college} onChange={event => { setCollege(event.target.value); setDepartment(''); }}><option value="">No college affiliation</option>{options?.colleges?.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</Form.Select></Form.Group>
        <Form.Group controlId="urb-dept"><Form.Label>Department (optional)</Form.Label><Form.Select name="dept_id" value={department} onChange={event => setDepartment(event.target.value)} disabled={!college}><option value="">No department affiliation</option>{options?.departments?.filter(item => String(item.college_id) === college).map(item => <option key={item.id} value={item.id}>{item.dept_name}</option>)}</Form.Select></Form.Group>
        {field('username', 'Username', { required: true, minLength: 3, maxLength: 64, pattern: '[a-zA-Z0-9_.\\-]{3,64}', autoComplete: 'username' })}
        {field('password', 'Password', { type: 'password', required: true, minLength: 8, maxLength: 72, autoComplete: 'new-password' })}
        {field('confirm_password', 'Confirm password', { type: 'password', required: true, maxLength: 72, autoComplete: 'new-password' })}
      </fieldset>
      <p>Use at least 8 characters for your password. Usernames use 3–64 letters, numbers, dots, underscores, or hyphens.</p>
      <Button className="primary" type="submit" disabled={busy}>{busy ? 'Creating account…' : 'Create URB account'}</Button>
    </>}
  </Form>;
  return <AuthLayout>{content}</AuthLayout>;
}
