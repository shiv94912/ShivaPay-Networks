import React, { useEffect, useMemo, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { createClient } from '@supabase/supabase-js';
import './style.css';

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL || '';
const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY || '';
const supabase = SUPABASE_URL && SUPABASE_ANON_KEY ? createClient(SUPABASE_URL, SUPABASE_ANON_KEY) : null;
const money = (n) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 }).format(Number(n || 0));
const dateText = (d) => d ? new Date(`${d}T00:00:00`).toLocaleDateString('en-IN') : '—';

function App() {
  const [session, setSession] = useState(null);
  const [profile, setProfile] = useState(null);
  const [customerCode, setCustomerCode] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [transactions, setTransactions] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [form, setForm] = useState({ customer_id: '', transaction_date: new Date().toISOString().slice(0,10), reference_no: '', card_type: 'RuPay', swipe_amount: '', settlement_status: 'Pending', notes: '' });
  const [notice, setNotice] = useState('');

  useEffect(() => {
    if (!supabase) return;
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data: listener } = supabase.auth.onAuthStateChange((_event, next) => setSession(next));
    return () => listener.subscription.unsubscribe();
  }, []);

  useEffect(() => { if (session) loadProfile(); else { setProfile(null); setTransactions([]); } }, [session]);
  useEffect(() => { if (profile) loadData(); }, [profile]);

  async function loadProfile() {
    const { data, error: e } = await supabase.from('profiles').select('id, customer_code, full_name, role, active').eq('id', session.user.id).single();
    if (e) { setError('Your login exists, but its profile is not set up yet. Ask the administrator to finish account setup.'); return; }
    if (!data.active) { await supabase.auth.signOut(); setError('This account is inactive. Contact ShivaPay Networks.'); return; }
    setProfile(data); setError('');
  }

  async function loadData() {
    const { data, error: e } = await supabase.from('transactions').select('*').order('transaction_date', { ascending: false }).order('created_at', { ascending: false });
    if (e) { setError(e.message); return; }
    setTransactions(data || []);
    if (profile.role === 'admin') {
      const { data: people, error: pe } = await supabase.from('profiles').select('id, customer_code, full_name, active').eq('role', 'customer').order('customer_code');
      if (!pe) setCustomers(people || []);
    }
  }

  async function signIn(e) {
    e.preventDefault(); setLoading(true); setError('');
    if (!supabase) { setError('Website setup is incomplete. Add the Supabase URL and anon key in Cloudflare environment variables.'); setLoading(false); return; }
    const code = customerCode.trim().toUpperCase();
    // Customer IDs are mapped to internal sign-in aliases; no real email is required for customer logins.
    const email = `${code.toLowerCase()}@login.shivapay.network`;
    const { error: e1 } = await supabase.auth.signInWithPassword({ email, password });
    if (e1) setError('Login failed. Check your Customer ID and password, or contact the administrator.');
    setLoading(false);
  }

  async function addTransaction(e) {
    e.preventDefault(); setNotice('');
    const amount = Number(form.swipe_amount);
    const rate = ({ RuPay: 1.7, Visa: 2, Mastercard: 2.2 })[form.card_type];
    if (!form.customer_id || !(amount > 0)) { setNotice('Select a customer and enter a valid swipe amount.'); return; }
    const row = { customer_id: form.customer_id, transaction_date: form.transaction_date, reference_no: form.reference_no.trim() || null, card_type: form.card_type, swipe_amount: amount, rate, charge_amount: Number((amount * rate / 100).toFixed(2)), net_amount: Number((amount - amount * rate / 100).toFixed(2)), settlement_status: form.settlement_status, notes: form.notes.trim() || null, created_by: profile.id };
    const { error: e1 } = await supabase.from('transactions').insert(row);
    if (e1) { setNotice(`Could not save: ${e1.message}`); return; }
    setNotice('Transaction saved.'); setForm({ ...form, reference_no: '', swipe_amount: '', notes: '' }); loadData();
  }

  async function signOut() { await supabase.auth.signOut(); setProfile(null); }
  const totals = useMemo(() => transactions.reduce((a, t) => ({ amount: a.amount + Number(t.swipe_amount), charges: a.charges + Number(t.charge_amount), net: a.net + Number(t.net_amount), count: a.count + 1 }), { amount: 0, charges: 0, net: 0, count: 0 }), [transactions]);

  if (!SUPABASE_URL || !SUPABASE_ANON_KEY) return <main className="shell"><header className="brand"><div className="mark">S</div><div><b>SHIVAPAY NETWORKS</b><small>TRANSACTION PORTAL</small></div></header><section className="panel"><h1>Website setup in progress</h1><p>The website files are ready. Before login can work, the administrator must add the Supabase project URL and public anon key to the hosting settings.</p><p>Do not enter your database password or service-role key in the website.</p></section></main>;

  if (!session || !profile) return <main className="shell"><header className="brand"><div className="mark">S</div><div><b>SHIVAPAY NETWORKS</b><small>SECURE CUSTOMER PORTAL</small></div></header><section className="login panel"><span className="eyebrow">WELCOME BACK</span><h1>Sign in to your account</h1><p>Use the Customer ID and password provided by ShivaPay Networks.</p><form onSubmit={signIn}><label>Customer ID<input value={customerCode} onChange={e=>setCustomerCode(e.target.value)} placeholder="e.g. SHV001" autoCapitalize="characters" required /></label><label>Password<input type="password" value={password} onChange={e=>setPassword(e.target.value)} placeholder="Enter your password" required /></label><button disabled={loading}>{loading ? 'Signing in…' : 'Sign in securely'}</button></form>{error && <p className="error">{error}</p>}<p className="muted tiny">Need access? Contact your ShivaPay Networks administrator.</p></section><footer>© {new Date().getFullYear()} ShivaPay Networks</footer></main>;

  return <main className="shell"><header className="topbar"><div className="brand"><div className="mark">S</div><div><b>SHIVAPAY NETWORKS</b><small>{profile.role === 'admin' ? 'ADMIN CONSOLE' : 'CUSTOMER PORTAL'}</small></div></div><button className="secondary smallbtn" onClick={signOut}>Sign out</button></header><section className="welcome"><div><span className="eyebrow">{profile.role === 'admin' ? 'ADMINISTRATOR' : 'CUSTOMER ACCOUNT'}</span><h1>Hello, {profile.full_name}</h1><p>{profile.customer_code}</p></div></section><section className="stats"><Stat label="Total swipe" value={money(totals.amount)} /><Stat label="Total charges" value={money(totals.charges)} /><Stat label="Net amount" value={money(totals.net)} /><Stat label="Transactions" value={totals.count} /></section>
    {profile.role === 'admin' && <section className="panel"><h2>Add a transaction</h2><p className="muted">Rates are applied automatically and saved with each transaction.</p><form className="transaction-form" onSubmit={addTransaction}><label>Customer<select value={form.customer_id} onChange={e=>setForm({...form,customer_id:e.target.value})} required><option value="">Select customer</option>{customers.map(c=><option key={c.id} value={c.id}>{c.customer_code} — {c.full_name}</option>)}</select></label><label>Date<input type="date" value={form.transaction_date} onChange={e=>setForm({...form,transaction_date:e.target.value})} required /></label><label>Card type<select value={form.card_type} onChange={e=>setForm({...form,card_type:e.target.value})}><option>RuPay</option><option>Visa</option><option>Mastercard</option></select></label><label>Swipe amount (₹)<input type="number" min="0.01" step="0.01" value={form.swipe_amount} onChange={e=>setForm({...form,swipe_amount:e.target.value})} placeholder="0.00" required /></label><label>Reference number (optional)<input value={form.reference_no} onChange={e=>setForm({...form,reference_no:e.target.value})} /></label><label>Settlement status<select value={form.settlement_status} onChange={e=>setForm({...form,settlement_status:e.target.value})}><option>Pending</option><option>Settled</option></select></label><label className="wide">Notes (optional)<input value={form.notes} onChange={e=>setForm({...form,notes:e.target.value})} /></label><div className="wide"><button>Save transaction</button>{notice && <p className="notice">{notice}</p>}</div></form><h3>Customer accounts</h3>{customers.length ? <div className="tablewrap"><table><thead><tr><th>Customer ID</th><th>Name</th><th>Status</th></tr></thead><tbody>{customers.map(c=><tr key={c.id}><td>{c.customer_code}</td><td>{c.full_name}</td><td>{c.active ? 'Active' : 'Inactive'}</td></tr>)}</tbody></table></div> : <p className="muted">Customer accounts will appear here after they are created.</p>}</section>}
    <section className="panel"><div className="sectionhead"><div><h2>Transaction history</h2><p className="muted">{profile.role === 'admin' ? 'All customer transactions' : 'Your transactions only'}</p></div><button className="secondary smallbtn" onClick={loadData}>Refresh</button></div>{transactions.length ? <div className="tablewrap"><table><thead><tr>{profile.role === 'admin' && <th>Customer</th>}<th>Date</th><th>Reference</th><th>Card</th><th>Swipe</th><th>Charge</th><th>Net</th><th>Status</th></tr></thead><tbody>{transactions.map(t=><tr key={t.id}>{profile.role === 'admin' && <td>{customers.find(c=>c.id===t.customer_id)?.customer_code || '—'}</td>}<td>{dateText(t.transaction_date)}</td><td>{t.reference_no || '—'}</td><td>{t.card_type}</td><td>{money(t.swipe_amount)}</td><td>{money(t.charge_amount)}</td><td>{money(t.net_amount)}</td><td><span className={`status ${t.settlement_status.toLowerCase()}`}>{t.settlement_status}</span></td></tr>)}</tbody></table></div> : <div className="empty">No transactions recorded yet.</div>}</section><footer>ShivaPay Networks · Secure transaction records</footer></main>;
}
function Stat({label,value}) { return <div className="stat"><span>{label}</span><strong>{value}</strong></div>; }

createRoot(document.getElementById('root')).render(<App />);
