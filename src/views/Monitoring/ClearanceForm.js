import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { FiArrowLeft, FiDownload, FiPrinter, FiCheckCircle, FiFileText, FiLoader, FiSave } from 'react-icons/fi';
import MainContainer from '../../components/Layout/MainContainer';
import Loader from '../../components/Loader/Loader';
import MonitoringAPI from '../../api/MonitoringAPI';
import { createClearancePdf, printClearance, clearanceOffices } from '../../utils/monitoringDocuments';
import './monitoring.scss';

const api = new MonitoringAPI();
export default function ClearanceForm() {
  const { id } = useParams();
  const role = Number(localStorage.getItem('role_id')), allowed = [1, 2, 6, 7].includes(role), editor = role === 2;
  const [data, setData] = useState(null), [form, setForm] = useState(null), [error, setError] = useState(''), [saveFeedback, setSaveFeedback] = useState(null);
  const [loading, setLoading] = useState(true), [operation, setOperation] = useState(null), [refresh, setRefresh] = useState(0);
  const busy = operation !== null;
  const saving = operation === 'save';
  const dirty = !!data && JSON.stringify(form) !== JSON.stringify(data.clearance.form);
  useEffect(() => {
    let active = true; setLoading(true); setData(null); setError(''); setSaveFeedback(null);
    if (!allowed) { setLoading(false); return () => { active = false; }; }
    api.clearance(id).then(response => {
      if (!active) return;
      if (!response.ok) { setError(response.data?.message || 'Cannot load the clearance form.'); return; }
      setData(response.data); setForm(response.data.clearance.form);
    }).catch(() => { if (active) setError('Cannot connect to the clearance form. Please retry.'); }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [id, allowed, refresh]);
  async function save(event) {
    event.preventDefault();
    if (busy) return;
    setOperation('save'); setError(''); setSaveFeedback(null);
    try {
      const response = await api.saveClearance(id, { ...form, revision: data.clearance.revision });
      if (!response.ok) {
        setSaveFeedback({ error: true, message: response.data?.message || 'The form could not be saved.' });
        return;
      }
      setData(response.data); setForm(response.data.clearance.form);
      setSaveFeedback({ message: response.data.message || 'Clearance details saved.' });
    } catch {
      setSaveFeedback({ error: true, message: 'The form could not be saved. Please retry.' });
    } finally { setOperation(null); }
  }
  async function output(print) {
    setOperation('output'); setError('');
    try {
      const response = print && !data.clearance.saved ? await api.clearance(id) : await api.exportClearance(id);
      if (!response.ok) { setError(response.data?.message || 'The form is unavailable.'); return; }
      if (response.data.clearance.revision !== data.clearance.revision) { setError('This form changed in another session. Reload before printing or downloading.'); return; }
      if (print) await printClearance(response.data);
      else createClearancePdf(response.data).save(`research-clearance-${data.project.research_id}.pdf`);
    } catch { setError('The form could not be prepared. Please retry.'); } finally { setOperation(null); }
  }
  const editDetails = next => {
    setForm(next);
    setSaveFeedback(null);
  };
  const changeName = (key, index, value) => editDetails({ ...form, [key]: form[key].map((name, i) => i === index ? value : name) });
  return <MainContainer compactHeader activeHeader="Project monitoring"><main className="monitoring-page clearance-page">
    <Link className="monitoring-back" to={`${role === 1 ? '/admin/monitoring' : '/project-monitoring'}/${id}`}><FiArrowLeft /> Project monitoring</Link>
    <header className="monitoring-heading"><div><span className="monitoring-eyebrow">F-CRD-006 · Final research clearance</span><h1>Researcher clearance form</h1><p>{editor ? 'Fill out your research details, save, and print for office clearance.' : 'View the researcher’s saved details and print for office clearance.'}</p></div></header>
    {!allowed ? <p role="alert">Only researchers, CRD staff, and directors can access clearance forms.</p> : loading ? <div className="monitoring-loading"><Loader label="Loading clearance form…" /></div> : <>
      {error && <p className="monitoring-error" role="alert">{error}</p>}
      {data && form ? <>
        <section className="clearance-toolbar" aria-label="Clearance documents">
          <div className="clearance-toolbar-info">
            <span className="clearance-document-icon" aria-hidden="true"><FiFileText /></span>
            <div><div className="clearance-toolbar-title"><h2>Clearance documents</h2><span className={`clearance-save-status ${dirty || !data.clearance.saved ? 'is-draft' : 'is-saved'}`}>{dirty ? 'Unsaved changes' : data.clearance.saved ? 'Saved' : 'Not saved yet'}</span></div>
              <p>{dirty ? 'Save your changes to print or download the updated form.' : data.clearance.saved ? 'Your saved form is ready to download or print for office clearance.' : 'Print a blank copy, or save researcher details for a completed form.'}</p>
            </div>
          </div>
          <div className="clearance-actions"><button disabled={busy || dirty || !data.clearance.saved} onClick={() => output(false)}><FiDownload /> Download PDF</button><button className="monitoring-primary" disabled={busy || dirty} onClick={() => output(true)}><FiPrinter /> {data.clearance.saved ? 'Print form' : 'Print blank form'}</button></div>
        </section>
        <form onSubmit={save} aria-label="Researcher clearance details" className="clearance-details"><fieldset disabled={busy || !editor}>
          <h2>Research details</h2>
          <dl className="clearance-fields clearance-project-details">
            <div>
              <dt>Research title</dt>
              <dd className="clearance-readonly">{data.project.snapshot.title}</dd>
            </div>
            <div>
              <dt>Approved researcher(s)</dt>
              <dd className="clearance-readonly">{data.project.snapshot.researchers?.join(', ') || '—'}</dd>
            </div>
          </dl>
          <div className="clearance-fields"><label>Date of completion<input required type="date" value={form.date_completed} onChange={e => editDetails({ ...form, date_completed: e.target.value })} /></label><label>College and department<input required maxLength="500" value={form.college_department} onChange={e => editDetails({ ...form, college_department: e.target.value })} /></label></div>
          <p className="monitoring-muted">Enter at least one researcher. Leave unused name fields blank.</p>
          <div className="clearance-fields">{[['faculty_researchers','Faculty researcher / co-researcher'],['student_researchers','Student researcher']].map(([key, label]) => <section key={key}><h3>{key === 'faculty_researchers' ? 'Faculty researchers (for faculty-led)' : 'Student researchers'}</h3>{form[key].map((name, index) => <label key={index}>{label} {index + 1}<input maxLength="150" value={name} onChange={e => changeName(key, index, e.target.value)} /></label>)}</section>)}</div>
          {editor && (
            <div className="clearance-save-actions">
              {saveFeedback && (
                <p className={saveFeedback.error ? 'monitoring-error' : 'monitoring-notice'} role={saveFeedback.error ? 'alert' : 'status'}>
                  {!saveFeedback.error && <FiCheckCircle aria-hidden="true" />}
                  {saveFeedback.message}
                </p>
              )}
              <button type="submit" className="monitoring-primary monitoring-submit" disabled={busy} aria-busy={saving}>
                <span className="monitoring-submit-icon" aria-hidden="true">
                  {saving ? <FiLoader className="monitoring-submit-spinner" /> : <FiSave />}
                </span>
                <span>{saving ? 'Saving…' : 'Save clearance details'}</span>
              </button>
            </div>
          )}
        </fieldset></form>
        <section className="clearance-offices"><h2>Office clearance</h2><p className="monitoring-muted">These sections will be blank on the printed form for office checks, signatures, and dates. Completing monitoring does not sign or certify clearance.</p><div className="clearance-office-grid">{clearanceOffices.map(([text], index) => <article key={index}><h3>{text.split('\n')[0]}</h3><p>{text.split('\n').slice(1).join('\n')}</p><span>Signature above printed name · Date</span></article>)}</div><p className="monitoring-muted">Cleared / noted by the College Research Coordinator, Department Chair / Dean, CRD Staff, and CRD Director.</p></section>
      </> : <button onClick={() => setRefresh(n => n + 1)}>Retry</button>}
    </>}
  </main></MainContainer>;
}
