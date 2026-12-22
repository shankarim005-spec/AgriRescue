import React, { useState, useEffect, useCallback } from 'react';
import { X, Calendar, Clock, Tractor, CheckCircle2, Phone, RefreshCw, XCircle, ShieldCheck, AlertCircle, Loader2, AlertTriangle } from 'lucide-react';
import { useAuth } from '../context/useAuth';
import { fetchFarmerBookings, updateBookingStatus } from '../services/bookingService';
import { fetchUserEmergencyRequests } from '../services/emergencyService';
import { isUuid } from '../services/equipmentService';

const STATUS_CONFIG = {
  pending: {
    label: 'Pending',
    style: 'bg-[#2E2813] text-[#FCD34D] border-[#8C6228]/50',
    description: 'Awaiting equipment owner review and confirmation',
  },
  confirmed: {
    label: 'Accepted',
    style: 'bg-[#133F27] text-[#48D47E] border-[#25A957]/50',
    description: 'Booking accepted! Equipment confirmed for field arrival.',
  },
  completed: {
    label: 'Completed',
    style: 'bg-[#162A3B] text-[#7DD3FC] border-[#2563EB]/40',
    description: 'Rental operation successfully completed.',
  },
  rejected: {
    label: 'Rejected',
    style: 'bg-[#3A1412] text-[#FF9285] border-[#8C3A30]/50',
    description: 'Reservation was declined by the equipment owner.',
  },
  cancelled: {
    label: 'Cancelled',
    style: 'bg-[#212723] text-[#9CA3AF] border-[#4B5563]/40',
    description: 'Booking request was cancelled.',
  },
};

const FILTER_TABS = [
  { id: 'all', label: 'All Requests' },
  { id: 'pending', label: 'Pending' },
  { id: 'confirmed', label: 'Accepted' },
  { id: 'completed', label: 'Completed' },
  { id: 'rejected', label: 'Rejected' },
  { id: 'cancelled', label: 'Cancelled' },
];

export default function MyBookingsModal({ isOpen, onClose }) {
  const { user } = useAuth();
  const userId = user?.id;
  const [viewMode, setViewMode] = useState('bookings'); // 'bookings' | 'emergency'
  const [bookings, setBookings] = useState([]);
  const [emergencyList, setEmergencyList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('all');
  const [actionError, setActionError] = useState(null);
  const [processingId, setProcessingId] = useState(null);

  const loadBookings = useCallback(async () => {
    setLoading(true);
    setActionError(null);
    try {
      const [bookingsData, emergenciesData] = await Promise.all([
        fetchFarmerBookings(userId),
        fetchUserEmergencyRequests(userId),
      ]);
      if (bookingsData?.error) {
        setActionError(`Database sync notice: ${bookingsData.error}`);
      }
      setBookings(bookingsData || []);
      setEmergencyList(emergenciesData || []);
    } catch (err) {
      console.warn('[AgriResQ Bookings] Failed to load:', err);
      setActionError('Could not load booking requests. Please check your connection.');
    } finally {
      setLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    if (isOpen) {
      queueMicrotask(loadBookings);
    }

    const handleDataEvents = () => {
      loadBookings();
    };

    const handleViewSwitch = (e) => {
      if (e.detail?.view) {
        setViewMode(e.detail.view);
      }
    };

    window.addEventListener('agriresq:booking_created', handleDataEvents);
    window.addEventListener('agriresq:booking_updated', handleDataEvents);
    window.addEventListener('agriresq:emergency_created', handleDataEvents);
    window.addEventListener('agriresq:emergency_updated', handleDataEvents);
    window.addEventListener('agriresq:my_bookings_tab', handleViewSwitch);

    return () => {
      window.removeEventListener('agriresq:booking_created', handleDataEvents);
      window.removeEventListener('agriresq:booking_updated', handleDataEvents);
      window.removeEventListener('agriresq:emergency_created', handleDataEvents);
      window.removeEventListener('agriresq:emergency_updated', handleDataEvents);
      window.removeEventListener('agriresq:my_bookings_tab', handleViewSwitch);
    };
  }, [isOpen, loadBookings]);

  if (!isOpen) return null;

  const handleBookingAction = async (bookingId, newStatus, defaultReason = '') => {
    if (newStatus === 'cancelled') {
      if (!window.confirm('Are you sure you want to cancel this booking request?')) return;
    }

    let reason = defaultReason;
    if (newStatus === 'rejected') {
      const inputReason = window.prompt(
        'Optional: Enter reason for declining this booking request (e.g., Equipment undergoing maintenance):',
        ''
      );
      if (inputReason === null) return;
      reason = inputReason.trim() || 'Equipment owner was unable to accommodate this schedule.';
    }

    setProcessingId(bookingId);
    setActionError(null);
    try {
      const res = await updateBookingStatus(bookingId, newStatus, reason);
      if (res.success) {
        await loadBookings();
      } else {
        setActionError(res.error || `Could not update booking to ${newStatus}.`);
      }
    } catch (err) {
      setActionError(err.message || 'An error occurred while updating booking.');
    } finally {
      setProcessingId(null);
    }
  };

  const filteredBookings = bookings.filter((b) => {
    if (filter === 'all') return true;
    const norm = (b.status || '').toLowerCase();
    if (filter === 'confirmed' || filter === 'accepted') {
      return norm === 'confirmed' || norm === 'accepted';
    }
    return norm === filter.toLowerCase();
  });

  return (
    <div 
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/80 backdrop-blur-md animate-in fade-in duration-200 cursor-pointer"
      onClick={onClose}
    >
      <div 
        className="bg-[#071F14] border border-[#1E4D34] rounded-3xl max-w-2xl w-full shadow-[0_20px_60px_rgba(0,0,0,0.9),0_0_30px_rgba(37,169,87,0.2)] overflow-hidden animate-in zoom-in-95 duration-200 text-[#F1F4D8] max-h-[90vh] flex flex-col cursor-default"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="p-5 sm:p-6 bg-[#0A2619] border-b border-[#1E4D34] flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-[#133F27] border border-[#25A957]/50 text-[#48D47E] flex items-center justify-center shadow-[0_0_12px_rgba(37,169,87,0.3)] shrink-0">
              <Calendar className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-serif text-xl sm:text-2xl font-bold text-[#F1F4D8] leading-tight">
                My Equipment Bookings
              </h3>
              <p className="text-xs text-[#7FA88B]">
                Track reservation status, rental schedules, and confirmed owner contacts
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={loadBookings}
              disabled={loading}
              title="Refresh bookings"
              className="w-9 h-9 rounded-full bg-[#102D1E] text-[#D0D9CB] hover:bg-[#16432C] hover:text-[#F1F4D8] border border-[#1E4D34] flex items-center justify-center transition-colors cursor-pointer shrink-0 disabled:opacity-50"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin text-[#48D47E]' : ''}`} />
            </button>
            <button
              onClick={onClose}
              aria-label="Close dialog"
              className="w-9 h-9 rounded-full bg-[#102D1E] text-[#D0D9CB] hover:bg-[#16432C] hover:text-[#F1F4D8] border border-[#1E4D34] flex items-center justify-center transition-colors cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* View Switcher: Bookings vs Emergency SOS */}
        <div className="px-5 sm:px-6 pt-3 pb-2.5 border-b border-[#1E4D34] flex items-center justify-between shrink-0 bg-[#082216]">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setViewMode('bookings')}
              className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition-all cursor-pointer ${
                viewMode === 'bookings'
                  ? 'bg-[#134928] text-white border border-[#25A957]'
                  : 'text-[#8EA898] hover:text-[#D0D9CB]'
              }`}
            >
              Rental Bookings ({bookings.length})
            </button>
            <button
              type="button"
              onClick={() => setViewMode('emergency')}
              className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                viewMode === 'emergency'
                  ? 'bg-[#A64B3B] text-white border border-[#FF6550]'
                  : 'text-[#FF9285] hover:text-white'
              }`}
            >
              <AlertTriangle className="w-3.5 h-3.5" />
              <span>Emergency SOS ({emergencyList.length})</span>
            </button>
          </div>
        </div>

        {/* Filter Pills (for Bookings view only) */}
        {viewMode === 'bookings' && (
          <div className="px-5 sm:px-6 pt-3 pb-2 border-b border-[#1E4D34] flex items-center gap-2 shrink-0 overflow-x-auto">
            {FILTER_TABS.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                className={`px-3 py-1.5 rounded-full text-xs font-semibold capitalize whitespace-nowrap transition-all cursor-pointer ${
                  filter === tab.id
                    ? 'bg-[#134928] text-white border border-[#25A957]'
                    : 'bg-[#092618] text-[#8EA898] hover:text-[#D0D9CB] border border-[#1E4D34]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        )}

        {/* Error Banner */}
        {actionError && (
          <div className="m-5 mb-0 p-3 rounded-xl bg-[#2A1211] border border-[#8C3A30] text-[#FF9285] text-xs flex items-center justify-between">
            <div className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{actionError}</span>
            </div>
            <button onClick={() => setActionError(null)}>
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Bookings List */}
        <div className="p-5 sm:p-6 overflow-y-auto space-y-3.5 flex-1">
          {loading ? (
            <div className="py-12 text-center text-[#7FA88B] space-y-2">
              <RefreshCw className="w-6 h-6 animate-spin mx-auto text-[#48D47E]" />
              <p className="text-xs">Loading history from database...</p>
            </div>
          ) : viewMode === 'bookings' ? (
            filteredBookings.length === 0 ? (
              <div className="py-12 text-center text-[#7FA88B] space-y-2">
                <Tractor className="w-10 h-10 mx-auto text-[#25A957]/40" />
                <p className="text-sm font-semibold text-[#D0D9CB]">
                  {actionError ? 'Unable to load bookings' : 'No bookings found'}
                </p>
                <p className="text-xs max-w-sm mx-auto">
                  {actionError
                    ? 'A database error occurred while querying records. Please click the refresh button above to retry.'
                    : filter === 'all'
                    ? 'You have not booked or received any equipment reservations yet. Browse the Farmer Hub to book equipment, or list your machinery in the Owner Portal.'
                    : `You currently have no ${filter} booking requests.`}
                </p>
              </div>
            ) : (
              filteredBookings.map((b) => {
                const normStatus = (b.status || 'pending').toLowerCase();
                const cfg = STATUS_CONFIG[normStatus] || STATUS_CONFIG.pending;
                const isLive = Boolean(b.isLiveDatabase && isUuid(b.id) && isUuid(b.equipment_id));
                const isOwner = Boolean(userId && b.owner_id === userId);
                const isFarmer = Boolean(userId && b.farmer_id === userId);

                return (
                  <div
                    key={b.id}
                    className="p-4 sm:p-5 rounded-2xl bg-[#092618] border border-[#1E4D34] space-y-3 transition-all hover:border-[#25A957]/40"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 mb-1 flex-wrap">
                          <span className="font-serif text-base sm:text-lg font-bold text-[#F1F4D8] truncate">
                            {b.equipment?.name || b.equipment_name || 'Agricultural Machinery'}
                          </span>
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider border ${cfg.style}`}>
                            {cfg.label}
                          </span>
                          {isOwner && (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#133F27] text-[#48D47E] border border-[#25A957]/40">
                              Your Equipment
                            </span>
                          )}
                          {isFarmer && !isOwner && (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#142A38] text-[#7DD3FC] border border-[#38BDF8]/40">
                              Your Request
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-[#7FA88B]">
                          {b.equipment?.category || b.equipment_category || 'Machinery'} • {b.equipment?.location || b.farm_address || 'Local Region'}
                        </p>
                      </div>

                      <div className="text-right shrink-0">
                        <span className="text-base sm:text-lg font-bold text-[#48D47E] block leading-tight">
                          ₹{Number(b.estimated_cost).toLocaleString()}
                        </span>
                        <span className="text-[10px] text-[#7FA88B]">
                          {b.duration_hours} hrs @ ₹{Number(b.hourly_rate_snapshot || 1200).toLocaleString()}/hr
                        </span>
                      </div>
                    </div>

                    {/* Schedule Details */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-[#C4DEC8] pt-2 border-t border-[#1E4D34]">
                      <div className="flex items-center gap-1.5">
                        <Calendar className="w-3.5 h-3.5 text-[#48D47E] shrink-0" />
                        <span>Date: <strong>{b.booking_date}</strong></span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <Clock className="w-3.5 h-3.5 text-[#48D47E] shrink-0" />
                        <span>Slot: <strong>{b.time_slot}</strong></span>
                      </div>
                    </div>

                    {/* Requester Info when viewed by the Equipment Owner */}
                    {isOwner && (
                      <div className="text-xs text-[#C4DEC8] bg-[#071F14] p-3 rounded-xl border border-[#1E4D34] space-y-1">
                        <div className="flex items-center justify-between flex-wrap gap-2">
                          <div>
                            <span className="text-[#7FA88B]">Requested by:</span> <strong className="text-[#F1F4D8]">{b.farmer_name || 'Farmer'}</strong>
                            {b.contact_phone && (
                              <span className="text-[#48D47E] ml-2">📞 {b.contact_phone}</span>
                            )}
                          </div>
                          {b.need_operator && (
                            <span className="text-[10px] px-2 py-0.5 rounded bg-[#2E2813] text-[#FCD34D] border border-[#8C6228]/40 font-semibold">
                              ⚙️ Operator Requested
                            </span>
                          )}
                        </div>
                        {b.farm_address && (
                          <div className="text-[11px] text-[#A0B8A6]">
                            📍 Farm / Field Location: {b.farm_address}
                          </div>
                        )}
                      </div>
                    )}

                    {/* Confirmed / Accepted Status Info */}
                    {normStatus === 'confirmed' && (
                      <div className="p-3 rounded-xl bg-[#0F3520] border border-[#25A957]/40 text-xs text-[#C4DEC8] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2.5">
                        <div className="flex items-center gap-2">
                          <CheckCircle2 className="w-4 h-4 text-[#48D47E] shrink-0" />
                          <span>
                            {isOwner
                              ? 'You confirmed this reservation. Equipment scheduled for field arrival.'
                              : 'Owner confirmed! Machine reserved for direct field arrival.'}
                          </span>
                        </div>
                        <div className="flex items-center gap-2 flex-wrap">
                          {(isOwner ? b.contact_phone : (b.owner?.phone || b.contact_phone)) && (
                            <a
                              href={`tel:${isOwner ? b.contact_phone : (b.owner?.phone || b.contact_phone)}`}
                              className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-[#134928] hover:bg-[#185A32] text-white text-xs font-semibold border border-[#25A957] shrink-0 transition-colors"
                            >
                              <Phone className="w-3 h-3" />
                              <span>{isOwner ? 'Call Farmer' : 'Call Owner'}</span>
                            </a>
                          )}
                          {isOwner && (
                            <button
                              type="button"
                              disabled={processingId === b.id}
                              onClick={() => handleBookingAction(b.id, 'completed', 'Completed by owner')}
                              className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-[#162A3B] hover:bg-[#1E3A52] text-[#7DD3FC] text-xs font-semibold border border-[#2563EB]/40 shrink-0 transition-colors cursor-pointer disabled:opacity-50"
                            >
                              {processingId === b.id ? (
                                <Loader2 className="w-3 h-3 animate-spin" />
                              ) : (
                                <CheckCircle2 className="w-3 h-3" />
                              )}
                              <span>Mark Completed</span>
                            </button>
                          )}
                        </div>
                      </div>
                    )}

                    {/* Completed Status Info */}
                    {normStatus === 'completed' && (
                      <div className="p-2.5 rounded-xl bg-[#0C2438] border border-[#2563EB]/40 text-xs text-[#BAE6FD] flex items-center gap-2">
                        <CheckCircle2 className="w-4 h-4 text-[#38BDF8] shrink-0" />
                        <span>Rental operation successfully completed. Equipment returned.</span>
                      </div>
                    )}

                    {/* Rejected Status Info */}
                    {normStatus === 'rejected' && (
                      <div className="p-2.5 rounded-xl bg-[#2A1211] border border-[#8C3A30]/50 text-xs text-[#FF9285] flex items-start gap-2">
                        <XCircle className="w-4 h-4 text-[#FF6550] shrink-0 mt-0.5" />
                        <div>
                          <span className="font-semibold block">Booking Declined by Owner</span>
                          <span className="text-[11px] opacity-90">
                            {b.status_reason || 'Equipment owner was unable to accommodate this schedule.'}
                          </span>
                        </div>
                      </div>
                    )}

                    {/* Action buttons for pending bookings */}
                    {normStatus === 'pending' && (
                      <div className="flex items-center justify-end gap-2 pt-1 flex-wrap">
                        {isOwner ? (
                          <>
                            <button
                              type="button"
                              disabled={processingId === b.id}
                              onClick={() => handleBookingAction(b.id, 'rejected')}
                              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#2A1211] hover:bg-[#3A1412] text-[#FF9285] text-xs font-semibold border border-[#8C3A30] transition-colors cursor-pointer disabled:opacity-50"
                            >
                              {processingId === b.id ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              ) : (
                                <XCircle className="w-3.5 h-3.5" />
                              )}
                              <span>Decline Request</span>
                            </button>
                            <button
                              type="button"
                              disabled={processingId === b.id}
                              onClick={() => handleBookingAction(b.id, 'confirmed')}
                              className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-[#134928] hover:bg-[#185A32] text-white text-xs font-bold border border-[#25A957] transition-colors cursor-pointer shadow-[0_0_12px_rgba(37,169,87,0.3)] disabled:opacity-50"
                            >
                              {processingId === b.id ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              ) : (
                                <CheckCircle2 className="w-3.5 h-3.5" />
                              )}
                              <span>Accept Booking</span>
                            </button>
                          </>
                        ) : (
                          <button
                            type="button"
                            disabled={processingId === b.id}
                            onClick={() => handleBookingAction(b.id, 'cancelled', 'Cancelled by farmer')}
                            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#2A1211] hover:bg-[#3A1412] text-[#FF9285] text-xs font-semibold border border-[#8C3A30] transition-colors cursor-pointer disabled:opacity-50"
                          >
                            {processingId === b.id ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <XCircle className="w-3.5 h-3.5" />
                            )}
                            <span>Cancel Booking</span>
                          </button>
                        )}
                      </div>
                    )}

                    {/* Persistence Badge */}
                    <div className="pt-1 flex items-center justify-between text-[10px] text-[#7FA88B]">
                      {isLive ? (
                        <span className="inline-flex items-center gap-1 text-[#48D47E]">
                          <ShieldCheck className="w-3 h-3" />
                          <span>Supabase Live DB: #{String(b.id).slice(0, 8).toUpperCase()}</span>
                        </span>
                      ) : (
                        <span className="text-[#8EA898] opacity-75">
                          • Local dev session reservation
                        </span>
                      )}

                      <span>
                        Requested: {b.created_at ? new Date(b.created_at).toLocaleDateString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : 'Recently'}
                      </span>
                    </div>
                  </div>
                );
              })
            )
          ) : (
            /* Emergency SOS Requests View */
            emergencyList.length === 0 ? (
              <div className="py-12 text-center text-[#7FA88B] space-y-2">
                <AlertTriangle className="w-10 h-10 mx-auto text-[#B04C3D]/60" />
                <p className="text-sm font-semibold text-[#D0D9CB]">No Emergency SOS Requests</p>
                <p className="text-xs max-w-sm mx-auto">
                  You have not submitted any emergency field breakdown requests. If your machinery breaks down during critical field work, click the Emergency SOS button.
                </p>
              </div>
            ) : (
              emergencyList.map((req) => {
                const norm = (req.status || 'pending').toLowerCase();
                const isPending = norm === 'pending';
                const isDispatched = norm === 'dispatched';
                const isResolved = norm === 'resolved';

                return (
                  <div
                    key={req.id}
                    className={`p-4 sm:p-5 rounded-2xl bg-[#092618] border space-y-3 ${
                      isPending ? 'border-[#8C3A30]/60' : 'border-[#1E4D34]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-2 mb-1 flex-wrap">
                          <span className="font-serif text-base font-bold text-[#F1F4D8]">
                            {req.equipment_needed}
                          </span>
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                            isPending ? 'bg-[#3A1412] text-[#FF9285] border border-[#8C3A30]' :
                            isDispatched ? 'bg-[#2E2813] text-[#FCD34D] border border-[#8C6228]' :
                            isResolved ? 'bg-[#133F27] text-[#48D47E] border border-[#25A957]' :
                            'bg-[#212723] text-[#9CA3AF]'
                          }`}>
                            {req.status}
                          </span>
                        </div>
                        <p className="text-xs text-[#7FA88B]">
                          Location: <strong>{req.location}</strong> • Contact: <strong>{req.phone}</strong>
                        </p>
                      </div>

                      <div className="text-right shrink-0">
                        <span className="text-[11px] font-mono text-[#48D47E]">
                          Ref: #{String(req.id).slice(0, 8).toUpperCase()}
                        </span>
                      </div>
                    </div>

                    <div className="p-2.5 rounded-xl bg-[#071F14] border border-[#1E4D34] text-xs text-[#C4DEC8] space-y-1">
                      <div><strong>Urgency:</strong> {req.urgency_reason}</div>
                      {req.response_notes && (
                        <div className="text-[#82E09B] pt-0.5">
                          <strong>Coordinator Update:</strong> {req.response_notes}
                        </div>
                      )}
                    </div>

                    {isDispatched && (
                      <div className="p-2.5 rounded-xl bg-[#0B2E1D] border border-[#25A957]/50 text-xs text-[#82E09B] flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <CheckCircle2 className="w-4 h-4 text-[#48D47E] shrink-0" />
                          <span>Standby machinery has been dispatched to your farm point.</span>
                        </div>
                        <a
                          href="tel:1800-AGRI-RESQ"
                          className="px-3 py-1 rounded-full bg-[#134928] hover:bg-[#185A32] text-white text-[11px] font-semibold border border-[#25A957] transition-colors shrink-0"
                        >
                          Helpline 1800
                        </a>
                      </div>
                    )}

                    <div className="pt-1 flex items-center justify-between text-[10px] text-[#7FA88B]">
                      <span className="text-[#8EA898]">
                        Priority 25-Min Rapid Field Protocol
                      </span>
                      <span>
                        Reported: {req.created_at ? new Date(req.created_at).toLocaleDateString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : 'Recently'}
                      </span>
                    </div>
                  </div>
                );
              })
            )
          )}
        </div>
      </div>
    </div>
  );
}
