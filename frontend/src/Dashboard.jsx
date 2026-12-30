import { useEffect, useState } from 'react';

async function api(path, method = 'GET', body) {
  const isForm = body instanceof FormData;
  const res = await fetch('/api/' + path, { method,
    headers: { ...(body && !isForm && { 'Content-Type': 'application/json' }), 'X-CSRF-Token': document.cookie.match(/(?:^|; )csrf=([^;]+)/)?.[1] ?? '' },
    body: isForm ? body : body && JSON.stringify(body) });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Service unavailable.');
  return data;
}
function useLoad(path) {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const load = () => api(path).then(setData, e => setError(e.message));
  useEffect(() => { load(); }, [path]);
  return [data, load, error];
}
function Form({ path, method, after, button, children }) {
  const [note, setNote] = useState('');
  async function submit(e) {
    e.preventDefault();
    const data = new FormData(e.target);
    try {
      const r = await api(path, method, path === 'files' ? data : Object.fromEntries(data));
      setNote(r.message); after?.();
    } catch (err) { setNote(err.message); }
  }
  return <form onSubmit={submit}>{children}<button>{button}</button><p role="status">{note}</p></form>;
}
function Record() {
  const [r, load] = useLoad('patients/me');
  if (!r) return null;
  const field = (name, label, type = 'text') =>
    <label>{label}<input name={name} type={type} defaultValue={r[name]} required={name === 'dob'} /></label>;
  return <section><h2>My record</h2><Form path="patients/me" method="PUT" after={load} button="Save record">
    {field('phone', 'Phone')}{field('dob', 'Date of birth', 'date')}{field('bloodType', 'Blood type')}{field('allergies', 'Allergies')}
  </Form></section>;
}
function Files({ patient }) {
  const [list, load, error] = useLoad(patient ? `files?patient=${patient}` : 'files');
  return <section><h2>Medical documents</h2><p>{error}</p>
    <ul>{list?.map(f => <li key={f.id}><a href={`/api/files/${f.id}/download`}>{f.name}</a></li>)}</ul>
    {!patient && <Form path="files" method="POST" after={load} button="Upload file">
      <label>PDF, PNG or JPG, up to 2 MB<input name="file" type="file" required /></label></Form>}
  </section>;
}
function PatientView({ id }) {
  const [r, , error] = useLoad(`patients/${id}`);
  return <><p>{error}</p>{r && <p>Phone: {r.phone || '-'}, born: {r.dob || '-'}, blood: {r.bloodType || '-'}, allergies: {r.allergies || '-'}</p>}<Files patient={id} /></>;
}
function Appointments({ doctor }) {
  const [list, load] = useLoad('appointments');
  const [doctors] = useLoad('doctors');
  const [note, setNote] = useState('');
  const cancel = id => api(`appointments/${id}`, 'DELETE').then(load, e => setNote(e.message));
  return <section><h2>Appointments</h2><p role="status">{note}</p>
    {list?.length === 0 && <p>No appointments yet.</p>}
    <ul>{list?.map(a => <li key={a.id}>{a.date} {a.hour}:00, {doctor ? a.patientName : `Dr. ${a.doctorName}`}{' '}
      {doctor && <a href={`/patient/${a.patientId}`} target="_blank" rel="noreferrer">View patient</a>}{' '}
      <button onClick={() => cancel(a.id)}>Cancel</button></li>)}</ul>
    {!doctor && <Form path="appointments" method="POST" after={load} button="Book appointment">
      <label>Doctor<select name="doctorId" required>{doctors?.map(d =>
        <option key={d.userId} value={d.userId}>{d.name}, {d.specialty} ({d.startHour}:00 to {d.endHour}:00)</option>)}</select></label>
      <label>Date<input name="date" type="date" required /></label>
      <label>Hour (24-hour)<input name="hour" type="number" min="8" max="17" required /></label>
    </Form>}
  </section>;
}
function Audit() {
  const [list, load, error] = useLoad('audit');
  return <section><h2>Audit log</h2><button onClick={load}>Refresh</button><p>{error}</p>
    <ul>{list?.map(e => <li key={e.id}>{new Date(e.at).toLocaleString()}: {e.action}, user {e.userId.slice(0, 8) || 'unknown'} {e.target.slice(0, 8)}</li>)}</ul></section>;
}
export default function Dashboard({ user }) {
  // any logged-in user can open this address: the server decides who may see the data
  const id = location.pathname.match(/^\/patient\/([\w-]+)$/)?.[1];
  if (id) return <section><h2>Patient record</h2><p><a href="/">Back to dashboard</a></p><p><small>Patient ID: {id}</small></p><PatientView id={id} /></section>;
  if (user.role === 'ADMIN') return <Audit />;
  if (user.role === 'DOCTOR') return <>
    <section><h2>My schedule</h2><Form path="doctors/me" method="PUT" button="Save schedule">
      <label>Specialty<input name="specialty" required /></label>
      <label>Start hour<input name="startHour" type="number" min="8" max="17" defaultValue="9" /></label>
      <label>End hour<input name="endHour" type="number" min="9" max="18" defaultValue="17" /></label>
    </Form></section><Appointments doctor /></>;
  return <><Appointments /><Record /><Files /></>;
}
