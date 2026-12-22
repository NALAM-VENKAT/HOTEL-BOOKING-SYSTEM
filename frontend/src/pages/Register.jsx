import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function Register() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const from = useLocation().state?.from;
  const [accountType, setAccountType] = useState('customer'); // 'customer' | 'hotel_admin'
  const [form, setForm] = useState({ name: '', email: '', password: '', phone: '' });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await register({ ...form, role: accountType });
      navigate(accountType === 'hotel_admin' ? '/hotel-admin' : from || '/', { replace: true });
    } catch (err) {
      setError(err.response?.data?.message || 'Registration failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto flex min-h-[70vh] max-w-md flex-col justify-center px-6 py-16">
      <h1 className="font-display text-3xl font-semibold text-ink">Create your account</h1>
      <p className="mt-2 text-sm text-ink/50">Book stays, or list your property and manage it yourself.</p>

      {/* account type toggle */}
      <div className="mt-6 grid grid-cols-2 gap-2 rounded-xl border border-jade-100 bg-white p-1">
        <button
          type="button"
          onClick={() => setAccountType('customer')}
          className={`rounded-lg py-2 text-sm font-medium transition ${
            accountType === 'customer' ? 'bg-jade-500 text-white' : 'text-ink/60 hover:bg-jade-50'
          }`}
        >
          I'm travelling
        </button>
        <button
          type="button"
          onClick={() => setAccountType('hotel_admin')}
          className={`rounded-lg py-2 text-sm font-medium transition ${
            accountType === 'hotel_admin' ? 'bg-jade-500 text-white' : 'text-ink/60 hover:bg-jade-50'
          }`}
        >
          I own a property
        </button>
      </div>
      {accountType === 'hotel_admin' && (
        <p className="mt-2 text-xs text-ink/40">
          You'll be able to register your property, set room prices and availability right after signing up.
          Your property goes live once a platform admin approves it.
        </p>
      )}

      <form onSubmit={submit} className="mt-6 space-y-4">
        <div>
          <label className="mb-1 block text-xs font-semibold text-ink/50">Full name</label>
          <input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })}
            className="w-full rounded-lg border border-jade-100 px-3 py-2 text-sm focus:border-jade-400 focus:outline-none" />
        </div>
        <div>
          <label className="mb-1 block text-xs font-semibold text-ink/50">Email</label>
          <input type="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })}
            className="w-full rounded-lg border border-jade-100 px-3 py-2 text-sm focus:border-jade-400 focus:outline-none" />
        </div>
        <div>
          <label className="mb-1 block text-xs font-semibold text-ink/50">Phone (optional)</label>
          <input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })}
            className="w-full rounded-lg border border-jade-100 px-3 py-2 text-sm focus:border-jade-400 focus:outline-none" />
        </div>
        <div>
          <label className="mb-1 block text-xs font-semibold text-ink/50">Password</label>
          <input type="password" required minLength={6} value={form.password}
            onChange={(e) => setForm({ ...form, password: e.target.value })}
            className="w-full rounded-lg border border-jade-100 px-3 py-2 text-sm focus:border-jade-400 focus:outline-none" />
        </div>
        {error && <p className="text-sm text-red-600">{error}</p>}
        <button disabled={loading} type="submit"
          className="w-full rounded-lg bg-jade-500 py-2.5 text-sm font-semibold text-white transition hover:bg-jade-600 disabled:opacity-60">
          {loading ? 'Creating account...' : accountType === 'hotel_admin' ? 'Sign up as property owner' : 'Sign up'}
        </button>
      </form>

      <p className="mt-6 text-sm text-ink/50">
        Already have an account? <Link to="/login" className="font-medium text-jade-700">Log in</Link>
      </p>
    </div>
  );
}
