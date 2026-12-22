import React, { useEffect, useState } from 'react';
import { listHotels, setHotelStatus, setHotelFeatured, listUsers, setUserActive, getPlatformReport } from '../api/platformAdmin';

const TABS = ['Overview', 'Hotels', 'Users'];

export default function PlatformAdminDashboard() {
  const [tab, setTab] = useState('Overview');
  const [report, setReport] = useState(null);
  const [hotels, setHotels] = useState([]);
  const [users, setUsers] = useState([]);
  const [statusFilter, setStatusFilter] = useState('pending');

  useEffect(() => {
    getPlatformReport().then((res) => setReport(res.data)).catch(() => {});
  }, []);

  useEffect(() => {
    if (tab === 'Hotels') listHotels(statusFilter).then((res) => setHotels(res.data)).catch(() => {});
  }, [tab, statusFilter]);

  useEffect(() => {
    if (tab === 'Users') listUsers().then((res) => setUsers(res.data)).catch(() => {});
  }, [tab]);

  const changeStatus = async (hotelId, status) => {
    await setHotelStatus(hotelId, status);
    listHotels(statusFilter).then((res) => setHotels(res.data));
  };

  const toggleFeatured = async (hotelId, current) => {
    await setHotelFeatured(hotelId, !current);
    listHotels(statusFilter).then((res) => setHotels(res.data));
  };

  const toggleActive = async (userId, current) => {
    await setUserActive(userId, !current);
    listUsers().then((res) => setUsers(res.data));
  };

  return (
    <div className="mx-auto max-w-5xl px-6 py-12">
      <h1 className="font-display text-3xl font-semibold text-ink">Admin console</h1>

      <div className="mt-6 flex gap-2 border-b border-jade-100">
        {TABS.map((t) => (
          <button key={t} onClick={() => setTab(t)}
            className={`px-4 py-2 text-sm font-medium ${tab === t ? 'border-b-2 border-jade-500 text-jade-700' : 'text-ink/50'}`}>
            {t}
          </button>
        ))}
      </div>

      {tab === 'Overview' && report && (
        <div className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-4">
          {[
            ['Platform revenue', `₹${report.totalRevenue}`],
            ['Total bookings', report.totalBookings],
            ['Customers', report.totalCustomers],
            ['Hotels pending', report.hotelsByStatus?.pending || 0],
          ].map(([label, val]) => (
            <div key={label} className="rounded-2xl border border-jade-100 bg-white p-4">
              <p className="text-xs text-ink/40">{label}</p>
              <p className="mt-1 font-display text-xl font-semibold text-jade-700">{val}</p>
            </div>
          ))}
        </div>
      )}

      {tab === 'Hotels' && (
        <div className="mt-6">
          <div className="mb-4 flex gap-2">
            {['pending', 'approved', 'suspended', 'rejected'].map((s) => (
              <button key={s} onClick={() => setStatusFilter(s)}
                className={`rounded-full border px-3 py-1 text-xs font-medium ${statusFilter === s ? 'border-jade-500 bg-jade-500 text-white' : 'border-jade-100 text-ink/60'}`}>
                {s}
              </button>
            ))}
          </div>
          <div className="space-y-3">
            {hotels.length === 0 ? (
              <p className="text-ink/40">No hotels in this status.</p>
            ) : (
              hotels.map((h) => (
                <div key={h._id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-jade-100 bg-white p-4">
                  <div>
                    <p className="font-medium text-ink">{h.name}</p>
                    <p className="text-xs text-ink/40">{h.location?.city} · owner: {h.owner?.email}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    {h.status === 'pending' && (
                      <>
                        <button onClick={() => changeStatus(h._id, 'approved')}
                          className="rounded-full bg-jade-500 px-3 py-1.5 text-xs font-medium text-white hover:bg-jade-600">Approve</button>
                        <button onClick={() => changeStatus(h._id, 'rejected')}
                          className="rounded-full border border-red-200 px-3 py-1.5 text-xs font-medium text-red-600 hover:bg-red-50">Reject</button>
                      </>
                    )}
                    {h.status === 'approved' && (
                      <>
                        <button onClick={() => toggleFeatured(h._id, h.isFeatured)}
                          className="rounded-full border border-marigold-500 px-3 py-1.5 text-xs font-medium text-marigold-600 hover:bg-marigold-50">
                          {h.isFeatured ? 'Unfeature' : 'Feature'}
                        </button>
                        <button onClick={() => changeStatus(h._id, 'suspended')}
                          className="rounded-full border border-red-200 px-3 py-1.5 text-xs font-medium text-red-600 hover:bg-red-50">Suspend</button>
                      </>
                    )}
                    {h.status === 'suspended' && (
                      <button onClick={() => changeStatus(h._id, 'approved')}
                        className="rounded-full bg-jade-500 px-3 py-1.5 text-xs font-medium text-white hover:bg-jade-600">Reinstate</button>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {tab === 'Users' && (
        <div className="mt-6 space-y-3">
          {users.map((u) => (
            <div key={u._id} className="flex items-center justify-between rounded-xl border border-jade-100 bg-white p-4">
              <div>
                <p className="font-medium text-ink">{u.name} <span className="text-xs text-ink/40">· {u.role}</span></p>
                <p className="text-xs text-ink/40">{u.email}</p>
              </div>
              <button onClick={() => toggleActive(u._id, u.isActive)}
                className={`rounded-full border px-3 py-1.5 text-xs font-medium ${u.isActive ? 'border-red-200 text-red-600 hover:bg-red-50' : 'border-jade-500 text-jade-700 hover:bg-jade-50'}`}>
                {u.isActive ? 'Deactivate' : 'Activate'}
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
