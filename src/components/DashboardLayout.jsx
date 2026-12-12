import { useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Building2,
  Users,
  Wrench,
  Megaphone,
  Dumbbell,
  CalendarCheck,
  BarChart3,
  Settings,
  Home,
  PlusCircle,
  UserCircle,
  LogOut,
  Menu,
  X,
  Activity
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { getInitials } from '../utils/validators';
import NotificationBell from './NotificationBell';

const ADMIN_NAV = [
  { to: '/admin/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/admin/apartments', label: 'Apartments', icon: Building2 },
  { to: '/admin/residents', label: 'Residents', icon: Users },
  { to: '/admin/maintenance', label: 'Maintenance', icon: Wrench },
  { to: '/admin/predictive', label: 'Predictive & AI', icon: Activity },
  { to: '/admin/notices', label: 'Notices', icon: Megaphone },
  { to: '/admin/facilities', label: 'Facilities', icon: Dumbbell },
  { to: '/admin/bookings', label: 'Bookings', icon: CalendarCheck },
  { to: '/admin/reports', label: 'Reports & Analytics', icon: BarChart3 },
  { to: '/admin/settings', label: 'Profile & Settings', icon: Settings }
];

const RESIDENT_NAV = [
  { to: '/resident/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/resident/apartment', label: 'My Apartment', icon: Home },
  { to: '/resident/maintenance/new', label: 'Submit Request', icon: PlusCircle },
  { to: '/resident/maintenance', label: 'My Requests', icon: Wrench },
  { to: '/resident/notices', label: 'Community Notices', icon: Megaphone },
  { to: '/resident/facilities', label: 'Facilities', icon: Dumbbell },
  { to: '/resident/bookings', label: 'My Bookings', icon: CalendarCheck },
  { to: '/resident/profile', label: 'My Profile', icon: UserCircle }
];

const STAFF_NAV = [
  { to: '/staff/dashboard', label: 'Assigned Complaints', icon: Wrench }
];

export default function DashboardLayout({ title, subtitle, actions, children }) {
  const { profile, residentRecord, signOut } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const navigate = useNavigate();

  const isAdmin = profile?.role === 'admin';
  const isStaff = profile?.role === 'staff';
  const navItems = isAdmin ? ADMIN_NAV : isStaff ? STAFF_NAV : RESIDENT_NAV;

  const handleSignOut = async () => {
    await signOut();
    navigate('/login');
  };

  return (
    <div className="min-h-screen flex bg-slate-50">
      {/* Mobile Overlay */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-30 bg-slate-900/50 lg:hidden"
          onClick={() => setMobileOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 w-64 bg-navy-900 text-slate-100 flex flex-col transition-transform duration-200 lg:translate-x-0 ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/10">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-tealaccent-600 flex items-center justify-center text-white shadow">
              <Building2 className="w-5 h-5" />
            </div>
            <div>
              <p className="font-display font-bold text-base leading-tight text-white">ResideHub</p>
              <p className="text-[11px] font-medium text-teal-300">
                {isAdmin ? 'Administrator Portal' : isStaff ? 'Maintenance Staff Portal' : 'Resident Portal'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="lg:hidden p-1.5 rounded-lg text-slate-300 hover:bg-white/10"
            aria-label="Close sidebar"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
          {navItems.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              end={to === '/resident/maintenance'}
              onClick={() => setMobileOpen(false)}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium transition ${
                  isActive
                    ? 'bg-tealaccent-600 text-white shadow-sm'
                    : 'text-slate-300 hover:bg-white/10 hover:text-white'
                }`
              }
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="p-4 border-t border-white/10 space-y-3">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-full bg-tealaccent-600 text-white font-bold text-xs flex items-center justify-center shrink-0">
              {getInitials(profile?.full_name)}
            </div>
            <div className="min-w-0">
              <p className="text-sm font-semibold text-white truncate">{profile?.full_name}</p>
              <p className="text-xs text-slate-400 truncate">
                {isAdmin
                  ? 'Administrator'
                  : isStaff
                  ? 'Maintenance Staff'
                  : residentRecord?.apartment
                  ? `Unit ${residentRecord.apartment.unit_number}`
                  : 'Resident'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleSignOut}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg border border-red-400/30 text-red-300 text-xs font-semibold hover:bg-red-500/20 transition"
          >
            <LogOut className="w-4 h-4" />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 lg:ml-64 flex flex-col min-w-0">
        <header className="sticky top-0 z-20 bg-white/95 backdrop-blur border-b border-slate-200 px-4 sm:px-7 py-3.5 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50"
              aria-label="Open sidebar"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <h1 className="text-lg sm:text-xl font-bold text-slate-900 truncate">{title}</h1>
              {subtitle && <p className="text-xs sm:text-sm text-slate-500 truncate">{subtitle}</p>}
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            {actions}
            <NotificationBell />
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-7 max-w-7xl w-full mx-auto">{children}</main>
      </div>
    </div>
  );
}
