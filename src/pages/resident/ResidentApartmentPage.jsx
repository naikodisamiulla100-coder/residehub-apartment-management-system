import { Building2, Home, Calendar, CreditCard, Phone } from 'lucide-react';
import DashboardLayout from '../../components/DashboardLayout';
import StatusBadge from '../../components/StatusBadge';
import { useAuth } from '../../context/AuthContext';
import { formatDate, formatCurrency } from '../../utils/validators';

export default function ResidentApartmentPage() {
  const { profile, residentRecord } = useAuth();
  const apt = residentRecord?.apartment;

  return (
    <DashboardLayout
      title="My Apartment"
      subtitle="View your assigned residential unit details, occupancy type, and monthly dues"
    >
      {!apt ? (
        <div className="card p-10 text-center max-w-xl mx-auto">
          <Building2 className="w-12 h-12 text-slate-300 mx-auto mb-3" />
          <h2 className="text-lg font-bold text-slate-900">No Apartment Assigned Yet</h2>
          <p className="text-sm text-slate-600 mt-2">
            Your account ({profile?.email}) is registered, but an administrator has not assigned an
            apartment unit to your resident profile yet.
          </p>
        </div>
      ) : (
        <div className="grid lg:grid-cols-3 gap-6">
          <div className="card p-6 lg:col-span-2">
            <div className="flex items-start justify-between gap-4 pb-5 border-b border-slate-200">
              <div className="flex items-center gap-4">
                <div className="w-14 h-14 rounded-2xl bg-navy-900 text-white flex items-center justify-center">
                  <Home className="w-7 h-7" />
                </div>
                <div>
                  <h2 className="text-2xl font-extrabold text-slate-900">Unit {apt.unit_number}</h2>
                  <p className="text-sm text-slate-500">
                    {apt.block} • Floor {apt.floor}
                  </p>
                </div>
              </div>
              <StatusBadge status={apt.status} />
            </div>

            <div className="grid sm:grid-cols-3 gap-4 mt-6">
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
                <p className="text-xs font-semibold text-slate-500">Bedrooms</p>
                <p className="text-xl font-bold text-slate-900 mt-1">{apt.bedrooms} BHK</p>
              </div>
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
                <p className="text-xs font-semibold text-slate-500">Floor Area</p>
                <p className="text-xl font-bold text-slate-900 mt-1">{apt.area_sqft} sq.ft</p>
              </div>
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
                <p className="text-xs font-semibold text-slate-500">Monthly Dues</p>
                <p className="text-xl font-bold text-tealaccent-700 mt-1">
                  {formatCurrency(apt.monthly_dues)}
                </p>
              </div>
            </div>
          </div>

          <div className="card p-6 space-y-4">
            <h3 className="font-bold text-slate-900">Residency Details</h3>
            <div className="space-y-3 text-sm">
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Occupancy Type</span>
                <StatusBadge status={residentRecord.occupancy_type} />
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500 flex items-center gap-1.5">
                  <Calendar className="w-4 h-4" />
                  Move-In Date
                </span>
                <span className="font-semibold text-slate-800">
                  {formatDate(residentRecord.move_in_date)}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500 flex items-center gap-1.5">
                  <CreditCard className="w-4 h-4" />
                  Billing Cycle
                </span>
                <span className="font-semibold text-slate-800">5th of every month</span>
              </div>
              <div className="pt-3 border-t border-slate-100">
                <p className="text-xs text-slate-500 flex items-center gap-1.5">
                  <Phone className="w-3.5 h-3.5" />
                  Emergency Contact
                </p>
                <p className="font-semibold text-slate-800 mt-1">
                  {residentRecord.emergency_contact || 'Not set (update in My Profile)'}
                </p>
              </div>
            </div>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}
