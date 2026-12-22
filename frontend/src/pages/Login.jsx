import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ email: '', password: '' });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await login(form.email, form.password);
      navigate('/');
    } catch (err) {
      setError(err.response?.data?.message || 'Login failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto flex min-h-[70vh] max-w-md flex-col justify-center px-6 py-16">
      <h1 className="font-display text-3xl font-semibold text-ink">Welcome back</h1>
      <p className="mt-2 text-sm text-ink/50">Log in to manage your bookings.</p>

      <form onSubmit={submit} className="mt-8 space-y-4">
        <div>
          <label className="mb-1 block text-xs font-semibold text-ink/50">Email</label>
          <input type="email" required value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
            className="w-full rounded-lg border border-jade-100 px-3 py-2 text-sm focus:border-jade-400 focus:outline-none" />
        </div>
        <div>
          <label className="mb-1 block text-xs font-semibold text-ink/50">Password</label>
          <input type="password" required value={form.password}
            onChange={(e) => setForm({ ...form, password: e.target.value })}
            className="w-full rounded-lg border border-jade-100 px-3 py-2 text-sm focus:border-jade-400 focus:outline-none" />
        </div>
        {error && <p className="text-sm text-red-600">{error}</p>}
        <button disabled={loading} type="submit"
          className="w-full rounded-lg bg-jade-500 py-2.5 text-sm font-semibold text-white transition hover:bg-jade-600 disabled:opacity-60">
          {loading ? 'Logging in...' : 'Log in'}
        </button>
      </form>

      <p className="mt-6 text-sm text-ink/50">
        New here? <Link to="/register" className="font-medium text-jade-700">Create an account</Link>
      </p>

      <div className="mt-8 rounded-xl border border-jade-100 bg-jade-50/60 p-4 text-xs text-ink/50">
        <p className="font-semibold text-ink/70">Demo accounts (after running the seed script)</p>
        <p className="mt-1">Hotel admin: owner@hotel.com / password123</p>
        <p>Platform admin: admin@platform.com / password123</p>
      </div>
    </div>
  );
}
