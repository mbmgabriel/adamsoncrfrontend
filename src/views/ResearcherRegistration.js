import React, { useEffect, useState } from 'react';
import { Alert, Button, Form } from 'react-bootstrap';
import { FaEye, FaEyeSlash } from 'react-icons/fa';
import { Link } from 'react-router-dom';
import Auth from '../api/Auth';
import AuthLayout from './AuthLayout';

const profileFields = [
  { name: 'first_name', label: 'First name', autoComplete: 'given-name', maxLength: 100, required: true },
  { name: 'last_name', label: 'Last name', autoComplete: 'family-name', maxLength: 100, required: true },
  { name: 'email', label: 'Email address', autoComplete: 'email', type: 'email', maxLength: 254, required: true },
  { name: 'contact_number', label: 'Mobile number (optional)', autoComplete: 'tel', type: 'tel', maxLength: 32 },
];

function RegistrationPasswordField({ id, name, label, minLength, help }) {
  const [visible, setVisible] = useState(false);
  const helpId = help ? `${id}-help` : undefined;

  return (
    <Form.Group controlId={id}>
      <Form.Label>{label}</Form.Label>
      <div className="registration_password">
        <Form.Control
          name={name}
          type={visible ? 'text' : 'password'}
          autoComplete="new-password"
          minLength={minLength}
          maxLength={72}
          aria-describedby={helpId}
          required
        />
        <button
          type="button"
          className="show_password_icon"
          aria-controls={id}
          aria-label={`${visible ? 'Hide' : 'Show'} ${label.toLowerCase()}`}
          onClick={() => setVisible(current => !current)}
        >
          {visible ? <FaEyeSlash aria-hidden="true" /> : <FaEye aria-hidden="true" />}
        </button>
      </div>
      {help && <Form.Text id={helpId}>{help}</Form.Text>}
    </Form.Group>
  );
}

export default function ResearcherRegistration() {
  const [options, setOptions] = useState(null);
  const [loadError, setLoadError] = useState('');
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [college, setCollege] = useState('');
  const [department, setDepartment] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    let current = true;
    new Auth().registrationOptions().then(response => {
      if (!current) return;
      if (response.ok && Array.isArray(response.data?.colleges) && Array.isArray(response.data?.departments)) {
        setOptions(response.data);
      } else {
        setLoadError('Colleges and departments could not be loaded.');
      }
    });
    return () => { current = false; };
  }, [loadAttempt]);

  const submit = async event => {
    event.preventDefault();
    if (submitting || !options) return;

    const { confirm_password, ...data } = Object.fromEntries(new FormData(event.currentTarget));
    if (data.password !== confirm_password) {
      setError('The passwords do not match.');
      return;
    }
    if (new TextEncoder().encode(data.password).length > 72) {
      setError('Use a password that is at most 72 bytes.');
      return;
    }

    setError('');
    setSubmitting(true);
    try {
      const response = await new Auth().registerResearcher(data);
      if (response.ok && response.status === 201) {
        setSubmitted(true);
      } else {
        setError(response.data?.message || 'Registration could not be submitted. Please try again.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthLayout>
      {submitted ? (
        <section className="login_form" aria-labelledby="registration-complete">
          <div className="login_form_heading" role="status">
            <h2 id="registration-complete">Account created</h2>
            <p>Your researcher account is ready. Sign in with the username and password you just created.</p>
          </div>
          <Button as={Link} to="/" className="primary">Sign in</Button>
        </section>
      ) : (
        <Form className="login_form registration_form" onSubmit={submit}>
          <div className="login_form_heading">
            <h2>Researcher registration</h2>
            <p>Create an account to submit research applications.</p>
          </div>
          {loadError && (
            <Alert variant="danger">
              {loadError}{' '}
              <button type="button" className="btn btn-link p-0" onClick={() => {
                setLoadError('');
                setLoadAttempt(attempt => attempt + 1);
              }}>Retry</button>
            </Alert>
          )}
          {options?.colleges.length === 0 && (
            <Alert variant="warning">There are no departments available for registration. Contact CRD for help.</Alert>
          )}
          {error && <Alert variant="danger">{error}</Alert>}

          <fieldset className="registration_fields" disabled={submitting}>
            {profileFields.map(({ name, label, ...attributes }) => (
              <Form.Group key={name} controlId={`registration-${name}`}>
                <Form.Label>{label}</Form.Label>
                <Form.Control name={name} {...attributes} />
              </Form.Group>
            ))}
            <Form.Group controlId="registration-college">
              <Form.Label>College</Form.Label>
              <Form.Select required disabled={!options} value={college} onChange={event => {
                setCollege(event.target.value);
                setDepartment('');
              }}>
                <option value="">{options || loadError ? 'Select college' : 'Loading colleges…'}</option>
                {options?.colleges.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
              </Form.Select>
            </Form.Group>
            <Form.Group controlId="registration-department">
              <Form.Label>Department</Form.Label>
              <Form.Select name="dept_id" required disabled={!college} value={department} onChange={event => setDepartment(event.target.value)}>
                <option value="">Select department</option>
                {options?.departments.filter(item => String(item.college_id) === college).map(item => (
                  <option key={item.id} value={item.id}>{item.dept_name}</option>
                ))}
              </Form.Select>
            </Form.Group>
            <Form.Group className="registration_full_width" controlId="registration-username">
              <Form.Label>Username</Form.Label>
              <Form.Control name="username" autoComplete="username" minLength={3} maxLength={64}
                pattern={'[a-zA-Z0-9_.\\-]{3,64}'} aria-describedby="registration-username-help" required />
              <Form.Text id="registration-username-help">Use 3–64 letters, numbers, dots, underscores, or hyphens.</Form.Text>
            </Form.Group>
            <RegistrationPasswordField
              id="registration-password"
              name="password"
              label="Password"
              minLength={8}
              help="At least 8 characters."
            />
            <RegistrationPasswordField
              id="registration-confirm-password"
              name="confirm_password"
              label="Confirm password"
            />
          </fieldset>

          <Button className="primary" type="submit" disabled={submitting || !department}>
            {submitting ? 'Submitting…' : 'Submit registration'}
          </Button>
          <p className="login_registration">Already have an account? <Link to="/">Sign in</Link></p>
        </Form>
      )}
    </AuthLayout>
  );
}
