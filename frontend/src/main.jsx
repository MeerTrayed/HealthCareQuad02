import { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import './style.css';
import Dashboard from './Dashboard.jsx';

async function api(path, body, method = body ? 'POST' : 'GET') {
  const res = await fetch('/api/auth/' + path, { method,
    headers: { ...(body && { 'Content-Type': 'application/json' }), 'X-CSRF-Token': document.cookie.match(/(?:^|; )csrf=([^;]+)/)?.[1] ?? '' },
    body: body && JSON.stringify(body) });
  const data = res.status === 204 ? {} : await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Cannot reach the server.');
  return data;
}

function App() {
  const [user, setUser] = useState(null);
  const [mode, setMode] = useState('login');
  const [note, setNote] = useState('');

  useEffect(() => { api('me').then(setUser).catch(() => {}); }, []);

  async function submit(e) {
    e.preventDefault();
    const form = Object.fromEntries(new FormData(e.target));
    setNote('');
    try {
      const data = await api(mode, form);
      if (mode === 'login') setUser(data);
      else { setMode('login'); setNote(data.message); }
    } catch (err) { setNote(err.message); }
  }

  async function logout() {
    try { await api('logout', undefined, 'POST'); setUser(null); setNote(''); }
    catch (err) { setNote(err.message); }
  }

  if (user) return (
    <main className={`card ${user.role.toLowerCase()}`}>
      <div className="pane">
      <h1>Welcome, {user.name}</h1>
      <p>You are signed in as {user.role.toLowerCase()}.</p>
      <button className="logout" onClick={logout}>Log out</button>
      <Dashboard user={user} />
      <p role="status">{note}</p>
      </div>
      <div className="photo" aria-hidden="true" />
    </main>
  );

  const register = mode === 'register';
  return (
    <main className="card">
      <div className="pane">
      <h1>{register ? 'Create your patient account' : 'Log in to your clinic'}</h1>
      <form key={mode} onSubmit={submit}>
        {register && <label>Full name<input name="name" required minLength="2" autoComplete="name" /></label>}
        <label>Email<input name="email" type="email" required autoComplete="email" /></label>
        <label>Password<input name="password" type="password" required maxLength="72"
          minLength={register ? 10 : 1} autoComplete={register ? 'new-password' : 'current-password'} /></label>
        {register && <small>At least 10 characters with upper case, lower case and a number.</small>}
        <button>{register ? 'Create account' : 'Log in'}</button>
      </form>
      <p role="status">{note}</p>
      <button className="link" onClick={() => { setMode(register ? 'login' : 'register'); setNote(''); }}>
        {register ? 'I already have an account' : 'Create a patient account'}
      </button>
      </div>
      <div className="photo" aria-hidden="true" />
    </main>
  );
}

createRoot(document.getElementById('root')).render(<App />);
