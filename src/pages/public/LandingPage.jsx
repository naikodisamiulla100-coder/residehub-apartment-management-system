import { Link, Navigate } from 'react-router-dom';
import {
  Building2,
  ShieldCheck,
  Wrench,
  Megaphone,
  CalendarCheck,
  ArrowRight,
  Users,
  AlertTriangle
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

const TEAM_MEMBERS = [
  { name: 'Saksham', usn: 'R25EJ131' },
  { name: 'Samarth', usn: 'R25EJ132' },
  { name: 'Samiulla', usn: 'R25EJ133' },
  { name: 'Sankalp', usn: 'R25EJ134' }
];

export default function LandingPage() {
  const { session, profile, isConfigured } = useAuth();

  if (session && profile) {
    return (
      <Navigate
        to={profile.role === 'admin' ? '/admin/dashboard' : '/resident/dashboard'}
        replace
      />
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      {/* Top Navbar */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-navy-900 text-white flex items-center justify-center">
              <Building2 className="w-5 h-5" />
            </div>
            <div>
              <span className="font-display font-bold text-lg text-navy-900">ResideHub</span>
              <span className="hidden sm:inline-block ml-2 text-xs font-semibold px-2 py-0.5 rounded-full bg-teal-50 text-tealaccent-700 border border-teal-200">
                Team C3-4
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <Link to="/login" className="btn-secondary">
              Sign In
            </Link>
            <Link to="/register" className="btn-teal">
              Resident Register
            </Link>
          </div>
        </div>
      </header>

      {/* Configuration Notice if .env missing */}
      {!isConfigured && (
        <div className="bg-amber-50 border-b border-amber-200 px-4 py-3">
          <div className="max-w-7xl mx-auto flex items-center gap-3 text-sm text-amber-900">
            <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0" />
            <p>
              <strong>Supabase Environment Not Configured:</strong> Add{' '}
              <code className="bg-amber-100 px-1.5 py-0.5 rounded">VITE_SUPABASE_URL</code> and{' '}
              <code className="bg-amber-100 px-1.5 py-0.5 rounded">VITE_SUPABASE_ANON_KEY</code> in{' '}
              <code className="bg-amber-100 px-1.5 py-0.5 rounded">.env</code> to enable database &amp; authentication.
            </p>
          </div>
        </div>
      )}

      {/* Hero Section */}
      <section className="bg-navy-900 text-white py-16 sm:py-24 px-4 sm:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto grid lg:grid-cols-2 gap-12 items-center">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 border border-white/15 text-teal-300 text-xs font-semibold mb-5">
              <ShieldCheck className="w-4 h-4" />
              Role-Based Security • Supabase PostgreSQL &amp; RLS
            </div>
            <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight leading-tight">
              Apartment Management System for Modern Communities
            </h1>
            <p className="mt-5 text-slate-300 text-base sm:text-lg leading-relaxed">
              A centralized platform uniting apartment administrators and residents to manage
              units, resident records, maintenance requests, notices, and shared facilities with
              real-time database persistence.
            </p>

            <div className="mt-8 flex flex-wrap gap-3.5">
              <Link to="/login" className="btn-teal px-6 py-3 text-base">
                Open Portal
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                to="/register"
                className="inline-flex items-center gap-2 px-6 py-3 rounded-lg border border-white/25 text-white font-semibold hover:bg-white/10 transition"
              >
                Create Resident Account
              </Link>
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div className="p-5 rounded-2xl bg-white/5 border border-white/10">
              <Users className="w-7 h-7 text-teal-400 mb-3" />
              <h3 className="font-bold text-lg">Residents &amp; Units</h3>
              <p className="text-sm text-slate-300 mt-1">
                Track occupancy status, owners vs. tenants, floor plans, and safe unit management.
              </p>
            </div>
            <div className="p-5 rounded-2xl bg-white/5 border border-white/10">
              <Wrench className="w-7 h-7 text-teal-400 mb-3" />
              <h3 className="font-bold text-lg">Maintenance Desk</h3>
              <p className="text-sm text-slate-300 mt-1">
                Categorized complaints with image uploads, staff assignment, and live status history.
              </p>
            </div>
            <div className="p-5 rounded-2xl bg-white/5 border border-white/10">
              <Megaphone className="w-7 h-7 text-teal-400 mb-3" />
              <h3 className="font-bold text-lg">Noticeboard</h3>
              <p className="text-sm text-slate-300 mt-1">
                Important alerts, scheduled announcements, and downloadable community documents.
              </p>
            </div>
            <div className="p-5 rounded-2xl bg-white/5 border border-white/10">
              <CalendarCheck className="w-7 h-7 text-teal-400 mb-3" />
              <h3 className="font-bold text-lg">Facility Bookings</h3>
              <p className="text-sm text-slate-300 mt-1">
                Reserve gym, pool, or clubhouse with automated overlap and capacity protection.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Team Section */}
      <section className="py-14 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto w-full">
        <div className="text-center mb-8">
          <p className="text-xs font-bold uppercase tracking-widest text-tealaccent-700">
            Web Application Development • Team C3-4
          </p>
          <h2 className="text-2xl font-bold text-slate-900 mt-1">Project Team Members</h2>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {TEAM_MEMBERS.map((m) => (
            <div key={m.usn} className="card p-5 text-center">
              <div className="w-11 h-11 rounded-full bg-navy-900 text-white font-bold text-sm flex items-center justify-center mx-auto mb-3">
                {m.name.slice(0, 2).toUpperCase()}
              </div>
              <h3 className="font-bold text-slate-900">{m.name}</h3>
              <p className="text-xs font-semibold text-tealaccent-700 mt-0.5">{m.usn}</p>
            </div>
          ))}
        </div>
      </section>

      <footer className="mt-auto border-t border-slate-200 bg-white py-5 px-4 text-center text-xs text-slate-500">
        ResideHub Apartment Management System • React, Vite, Tailwind CSS, Supabase PostgreSQL &amp; RLS
      </footer>
    </div>
  );
}
