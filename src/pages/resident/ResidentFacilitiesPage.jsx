import { useEffect, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { Dumbbell, MapPin, Clock, Users, CalendarPlus } from 'lucide-react';
import DashboardLayout from '../../components/DashboardLayout';
import Modal from '../../components/Modal';
import StatusBadge from '../../components/StatusBadge';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import {
  fetchFacilities,
  fetchBookedSlots,
  createFacilityBooking
} from '../../services/api';
import {
  formatTime,
  formatCurrency,
  validateBookingRequest
} from '../../utils/validators';

export default function ResidentFacilitiesPage() {
  const { profile, residentRecord } = useAuth();
  const { addToast } = useToast();
  const navigate = useNavigate();

  const [facilities, setFacilities] = useState([]);
  const [loading, setLoading] = useState(true);

  const [selectedFacility, setSelectedFacility] = useState(null);
  const [bookingDate, setBookingDate] = useState(new Date().toISOString().slice(0, 10));
  const [startTime, setStartTime] = useState('18:00');
  const [endTime, setEndTime] = useState('19:30');
  const [guestsCount, setGuestsCount] = useState(2);
  const [purpose, setPurpose] = useState('');
  const [bookedSlots, setBookedSlots] = useState([]);
  const [checkingSlots, setCheckingSlots] = useState(false);
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const loadFacilities = useCallback(async () => {
    setLoading(true);
    try {
      const data = await fetchFacilities();
      setFacilities(data);
    } catch (err) {
      addToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [addToast]);

  useEffect(() => {
    loadFacilities();
  }, [loadFacilities]);

  const checkSlots = useCallback(async (facilityId, dateStr) => {
    if (!facilityId || !dateStr) return;
    setCheckingSlots(true);
    try {
      const slots = await fetchBookedSlots(facilityId, dateStr);
      setBookedSlots(slots);
    } catch {
      setBookedSlots([]);
    } finally {
      setCheckingSlots(false);
    }
  }, []);

  const openBookModal = (facility) => {
    const today = new Date().toISOString().slice(0, 10);
    setSelectedFacility(facility);
    setBookingDate(today);
    setStartTime('18:00');
    setEndTime('19:30');
    setGuestsCount(2);
    setPurpose('');
    setFormError('');
    checkSlots(facility.id, today);
  };

  const handleDateChange = (nextDate) => {
    setBookingDate(nextDate);
    if (selectedFacility) {
      checkSlots(selectedFacility.id, nextDate);
    }
  };

  const handleBookSubmit = async (e) => {
    e.preventDefault();
    setFormError('');

    const validationErr = validateBookingRequest({
      booking_date: bookingDate,
      start_time: startTime,
      end_time: endTime,
      guests_count: guestsCount,
      purpose,
      facility: selectedFacility,
      existingSlots: bookedSlots
    });
    if (validationErr) {
      setFormError(validationErr);
      return;
    }

    setSubmitting(true);
    try {
      await createFacilityBooking({
        facility_id: selectedFacility.id,
        profile_id: profile.id,
        resident_id: residentRecord?.id || null,
        booking_date: bookingDate,
        start_time: startTime,
        end_time: endTime,
        guests_count: Number(guestsCount),
        purpose: purpose.trim(),
        status: 'pending'
      });
      addToast('Facility booking request submitted for admin approval!', 'success');
      setSelectedFacility(null);
      navigate('/resident/bookings');
    } catch (err) {
      setFormError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <DashboardLayout
      title="Available Facilities"
      subtitle="Check real-time availability and request reservations for community amenities"
    >
      {loading ? (
        <div className="card p-10 text-center text-sm text-slate-500">Loading facilities...</div>
      ) : facilities.length === 0 ? (
        <div className="card p-12 text-center">
          <Dumbbell className="w-10 h-10 text-slate-300 mx-auto mb-3" />
          <p className="font-semibold text-slate-800">No shared facilities available yet</p>
        </div>
      ) : (
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
          {facilities.map((f) => (
            <div key={f.id} className="card p-5 flex flex-col justify-between">
              <div>
                <div className="flex items-start justify-between gap-2">
                  <h3 className="font-bold text-slate-900 text-lg">{f.name}</h3>
                  <StatusBadge status={f.status} />
                </div>
                <p className="text-sm text-slate-600 mt-2">{f.description}</p>
                <div className="mt-4 space-y-1.5 text-xs text-slate-600">
                  <p className="flex items-center gap-2">
                    <MapPin className="w-3.5 h-3.5 text-slate-400" />
                    {f.location}
                  </p>
                  <p className="flex items-center gap-2">
                    <Clock className="w-3.5 h-3.5 text-slate-400" />
                    {formatTime(f.open_time)} – {formatTime(f.close_time)}
                  </p>
                  <p className="flex items-center gap-2">
                    <Users className="w-3.5 h-3.5 text-slate-400" />
                    Max {f.capacity} guests •{' '}
                    {Number(f.booking_fee) > 0 ? formatCurrency(f.booking_fee) : 'Free'}
                  </p>
                </div>
              </div>

              <div className="mt-4 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  disabled={f.status !== 'available'}
                  onClick={() => openBookModal(f)}
                  className="btn-teal w-full"
                >
                  <CalendarPlus className="w-4 h-4" />
                  {f.status === 'available' ? 'Request Booking' : 'Currently Unavailable'}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal
        isOpen={Boolean(selectedFacility)}
        onClose={() => setSelectedFacility(null)}
        title={selectedFacility ? `Book ${selectedFacility.name}` : ''}
      >
        {selectedFacility && (
          <form onSubmit={handleBookSubmit} className="space-y-4">
            <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-700">
              Operating Hours: <strong>{formatTime(selectedFacility.open_time)} – {formatTime(selectedFacility.close_time)}</strong> •
              Max Capacity: <strong>{selectedFacility.capacity}</strong>
            </div>

            {formError && (
              <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
                {formError}
              </div>
            )}

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Booking Date *</label>
                <input
                  type="date"
                  required
                  min={new Date().toISOString().slice(0, 10)}
                  value={bookingDate}
                  onChange={(e) => handleDateChange(e.target.value)}
                  className="input-field"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Guests Count *</label>
                <input
                  type="number"
                  min={1}
                  max={selectedFacility.capacity}
                  required
                  value={guestsCount}
                  onChange={(e) => setGuestsCount(e.target.value)}
                  className="input-field"
                />
              </div>
            </div>

            <div>
              <p className="text-xs font-semibold text-slate-600 mb-1.5">
                Reserved Slots on {bookingDate}:
              </p>
              {checkingSlots ? (
                <p className="text-xs text-slate-400">Checking schedule...</p>
              ) : bookedSlots.length === 0 ? (
                <p className="text-xs font-semibold text-emerald-700">All operating hours available</p>
              ) : (
                <div className="flex flex-wrap gap-1.5">
                  {bookedSlots.map((s, idx) => (
                    <span
                      key={`${s.start_time}-${idx}`}
                      className="text-xs font-semibold px-2.5 py-1 rounded-md bg-red-50 text-red-700 border border-red-200"
                    >
                      {formatTime(s.start_time)} – {formatTime(s.end_time)} ({s.status})
                    </span>
                  ))}
                </div>
              )}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Start Time *</label>
                <input
                  type="time"
                  required
                  value={startTime}
                  onChange={(e) => setStartTime(e.target.value)}
                  className="input-field"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">End Time *</label>
                <input
                  type="time"
                  required
                  value={endTime}
                  onChange={(e) => setEndTime(e.target.value)}
                  className="input-field"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Event / Purpose *</label>
              <input
                type="text"
                required
                value={purpose}
                onChange={(e) => setPurpose(e.target.value)}
                className="input-field"
                placeholder="e.g., Family dinner or study group"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setSelectedFacility(null)} className="btn-secondary">
                Cancel
              </button>
              <button type="submit" disabled={submitting} className="btn-teal">
                {submitting ? 'Submitting...' : 'Submit Booking Request'}
              </button>
            </div>
          </form>
        )}
      </Modal>
    </DashboardLayout>
  );
}
