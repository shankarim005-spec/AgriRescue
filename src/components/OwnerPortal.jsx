import React, { useState, useEffect, useCallback, useRef } from 'react';
import { 
  Tractor, 
  ShieldCheck, 
  Clock, 
  Plus, 
  CheckCircle2, 
  XCircle, 
  AlertCircle, 
  Calendar, 
  RefreshCw, 
  Power, 
  Trash2, 
  ArrowRight,
  X,
  Loader2,
  Upload,
  Edit2,
  PhoneCall,
  AlertTriangle
} from 'lucide-react';
import { useAuth } from '../context/useAuth';
import { supabase } from '../lib/supabaseClient';
import { 
  fetchOwnerEquipment, 
  createEquipmentListing, 
  updateEquipmentListing, 
  deleteEquipmentListing,
  isUuid
} from '../services/equipmentService';
import { fetchOwnerBookings, fetchAdminBookings, updateBookingStatus } from '../services/bookingService';
import { fetchAdminEmergencyRequests, updateEmergencyRequestStatus } from '../services/emergencyService';
import { addClientNotification } from '../services/notificationService';
import { uploadEquipmentImage, validateImageFile } from '../services/storageService';
import ImageLightboxModal from './ImageLightboxModal';

export default function OwnerPortal({ onOpenAuth, onNavigate }) {
  const { user, profile, isAuthenticated, isAdmin, isPendingOwner, requestOwnerVerification, approveOwnerVerification, rejectOwnerVerification } = useAuth();
  
  const [activeTab, setActiveTab] = useState(() => {
    if (typeof window !== 'undefined') {
      try {
        const saved = sessionStorage.getItem('agriresq_owner_portal_tab');
        if (saved) {
          sessionStorage.removeItem('agriresq_owner_portal_tab');
          return saved;
        }
      } catch {
        // Quiet failover
      }
    }
    return 'fleet';
  }); // 'fleet' | 'requests' | 'admin_queue' | 'profile'
  const [fleet, setFleet] = useState([]);
  const [lightboxImage, setLightboxImage] = useState(null);
  const [incomingBookings, setIncomingBookings] = useState([]);
  const [adminQueue, setAdminQueue] = useState([]);
  const [emergencyQueue, setEmergencyQueue] = useState([]);
  const [adminBookings, setAdminBookings] = useState([]);
  const [adminSubTab, setAdminSubTab] = useState('verification'); // 'verification' | 'emergency' | 'bookings'
  const [loading, setLoading] = useState(false);
  const [emergencyLoading, setEmergencyLoading] = useState(false);
  const [emergencyError, setEmergencyError] = useState(null);
  const [adminBookingsLoading, setAdminBookingsLoading] = useState(false);
  const [adminBookingsError, setAdminBookingsError] = useState(null);
  const [adminBookingFilter, setAdminBookingFilter] = useState('all');
  const [errorMsg, setErrorMsg] = useState(null);
  const [successMsg, setSuccessMsg] = useState(null);
  const [actionInProgressId, setActionInProgressId] = useState(null);
  const [requestFilter, setRequestFilter] = useState('all');

  // New Equipment Form State
  const [showAddModal, setShowAddModal] = useState(false);
  const [modalError, setModalError] = useState(null);
  const [modalSuccess, setModalSuccess] = useState(null);
  const [newEquip, setNewEquip] = useState({
    name: '',
    category: 'Tractors',
    type: 'Tractor',
    description: '',
    imageUrl: '/images/equipment-placeholder.svg',
    location: profile?.location || '',
    pricePerHour: 1200,
  });
  const [selectedImageFile, setSelectedImageFile] = useState(null);
  const [imagePreviewUrl, setImagePreviewUrl] = useState(null);
  const fileInputRef = useRef(null);
  const [isSubmittingEquip, setIsSubmittingEquip] = useState(false);

  // Edit Equipment State
  const [editingEquip, setEditingEquip] = useState(null);
  const [editForm, setEditForm] = useState({
    id: '',
    name: '',
    category: 'Tractors',
    pricePerHour: 1200,
    location: '',
    description: '',
    imageUrl: '',
  });
  const [editSelectedImageFile, setEditSelectedImageFile] = useState(null);
  const [editImagePreviewUrl, setEditImagePreviewUrl] = useState(null);
  const editFileInputRef = useRef(null);
  const [isSubmittingEdit, setIsSubmittingEdit] = useState(false);
  const [editModalError, setEditModalError] = useState(null);
  const [editModalSuccess, setEditModalSuccess] = useState(null);

  // Farmer Apply State
  const [isApplying, setIsApplying] = useState(false);
  const [applySuccessMsg, setApplySuccessMsg] = useState(null);
  const [applyErrorMsg, setApplyErrorMsg] = useState(null);

  // Load Emergency SOS requests for platform admin
  const loadEmergencyRequests = useCallback(async () => {
    if (!isAdmin) return;
    setEmergencyLoading(true);
    setEmergencyError(null);
    try {
      const emergencyRes = await fetchAdminEmergencyRequests();
      if (emergencyRes.success) {
        setEmergencyQueue(emergencyRes.data || []);
      } else {
        setEmergencyError(emergencyRes.error || 'Failed to retrieve emergency requests from database.');
        if (emergencyRes.data) {
          setEmergencyQueue(emergencyRes.data);
        }
      }
    } catch (err) {
      setEmergencyError(err.message || 'An unexpected error occurred while loading emergency requests.');
    } finally {
      setEmergencyLoading(false);
    }
  }, [isAdmin]);

  // Load Platform Bookings for platform admin
  const loadAdminBookings = useCallback(async () => {
    if (!isAdmin) return;
    setAdminBookingsLoading(true);
    setAdminBookingsError(null);
    try {
      const bookingsRes = await fetchAdminBookings();
      if (bookingsRes.success) {
        setAdminBookings(bookingsRes.data || []);
      } else {
        setAdminBookingsError(bookingsRes.error || 'Failed to retrieve platform bookings from database.');
      }
    } catch (err) {
      setAdminBookingsError(err.message || 'An unexpected error occurred while loading platform bookings.');
    } finally {
      setAdminBookingsLoading(false);
    }
  }, [isAdmin]);

  // Load Owner Data
  const loadOwnerData = useCallback(async () => {
    if (!isAuthenticated || !user) return;
    setLoading(true);
    setErrorMsg(null);

    try {
      if ((profile?.role === 'equipment_owner' && profile?.is_verified) || isAdmin) {
        const [fleetRes, bookingsRes] = await Promise.all([
          fetchOwnerEquipment(user.id),
          fetchOwnerBookings(user.id),
        ]);
        if (fleetRes.success) setFleet(fleetRes.data);
        if (bookingsRes.success) setIncomingBookings(bookingsRes.data);
      }

      if (isAdmin) {
        // Fetch pending owner verification requests
        const { data: queueData, error: queueErr } = await supabase
          .from('owner_verification_requests')
          .select('*')
          .eq('status', 'pending')
          .order('created_at', { ascending: false });

        if (!queueErr && queueData) {
          setAdminQueue(queueData);
        }

        // Fetch emergency SOS requests & platform bookings
        await Promise.all([
          loadEmergencyRequests(),
          loadAdminBookings(),
        ]);
      }
    } catch (err) {
      console.warn('[AgriResQ Owner Portal] Load error:', err);
    } finally {
      setLoading(false);
    }
  }, [isAuthenticated, user, profile, isAdmin, loadEmergencyRequests, loadAdminBookings]);

  useEffect(() => {
    queueMicrotask(loadOwnerData);

    const handleDataEvents = () => {
      loadOwnerData();
      if (isAdmin) {
        loadAdminBookings();
      }
    };

    const handleEmergencyEvents = () => {
      loadEmergencyRequests();
    };

    window.addEventListener('agriresq:booking_created', handleDataEvents);
    window.addEventListener('agriresq:booking_updated', handleDataEvents);
    window.addEventListener('agriresq:emergency_created', handleEmergencyEvents);
    window.addEventListener('agriresq:emergency_updated', handleEmergencyEvents);

    return () => {
      window.removeEventListener('agriresq:booking_created', handleDataEvents);
      window.removeEventListener('agriresq:booking_updated', handleDataEvents);
      window.removeEventListener('agriresq:emergency_created', handleEmergencyEvents);
      window.removeEventListener('agriresq:emergency_updated', handleEmergencyEvents);
    };
  }, [loadOwnerData, loadEmergencyRequests, loadAdminBookings, isAdmin]);

  // Automatically refresh subtab data when the admin switches subtabs
  useEffect(() => {
    if (isAdmin && activeTab === 'admin_queue') {
      if (adminSubTab === 'emergency') {
        queueMicrotask(loadEmergencyRequests);
      } else if (adminSubTab === 'bookings') {
        queueMicrotask(loadAdminBookings);
      }
    }
  }, [isAdmin, activeTab, adminSubTab, loadEmergencyRequests, loadAdminBookings]);

  // Respond to tab navigation events (e.g. from Navbar Admin Portal link)
  useEffect(() => {
    const handlePortalTab = (event) => {
      if (event.detail?.tab) {
        setActiveTab(event.detail.tab);
        if (event.detail.subTab) {
          setAdminSubTab(event.detail.subTab);
        }
        if (event.detail.tab === 'admin_queue') {
          queueMicrotask(loadEmergencyRequests);
          queueMicrotask(loadAdminBookings);
        }
      }
    };
    window.addEventListener('agriresq:owner_portal_tab', handlePortalTab);
    return () => {
      window.removeEventListener('agriresq:owner_portal_tab', handlePortalTab);
    };
  }, [loadEmergencyRequests, loadAdminBookings]);

  // Handle Availability Toggle
  const handleToggleAvailability = async (item) => {
    const nextStatus = item.status === 'Available Now' ? 'Under Maintenance' : 'Available Now';
    const nextAvail = nextStatus === 'Available Now';

    const res = await updateEquipmentListing(item.id, {
      status: nextStatus,
      isAvailable: nextAvail,
    });

    if (res.success) {
      setFleet((prev) =>
        prev.map((i) => (i.id === item.id ? { ...i, status: nextStatus, is_available: nextAvail } : i))
      );
    } else {
      setErrorMsg(res.error || 'Could not update status.');
    }
  };

  // Handle Booking Response
  const handleBookingAction = async (bookingId, action) => {
    setActionInProgressId(bookingId);
    setErrorMsg(null);
    try {
      const res = await updateBookingStatus(bookingId, action, `Action: ${action} by owner`);
      if (res.success) {
        setSuccessMsg(`Booking ${action} successfully.`);
        setTimeout(() => setSuccessMsg(null), 3000);
        await loadOwnerData();
      } else {
        setErrorMsg(res.error || 'Could not update booking.');
      }
    } catch (err) {
      setErrorMsg(err.message || 'An error occurred updating the booking.');
    } finally {
      setActionInProgressId(null);
    }
  };

  // Handle Delete Equipment
  const handleDeleteEquipment = async (equipmentId) => {
    if (!window.confirm('Are you sure you want to remove this equipment listing?')) return;
    const res = await deleteEquipmentListing(equipmentId);
    if (res.success) {
      setFleet((prev) => prev.filter((i) => i.id !== equipmentId));
      setSuccessMsg('Equipment listing updated.');
      setTimeout(() => setSuccessMsg(null), 3000);
    } else {
      setErrorMsg(res.error || 'Could not remove listing.');
    }
  };

  const handleCloseAddModal = () => {
    setShowAddModal(false);
    setModalError(null);
    setModalSuccess(null);
    if (imagePreviewUrl) {
      URL.revokeObjectURL(imagePreviewUrl);
    }
    setSelectedImageFile(null);
    setImagePreviewUrl(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleImageSelect = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const validation = validateImageFile(file);
    if (!validation.valid) {
      setModalError(validation.error);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
      return;
    }

    setModalError(null);
    if (imagePreviewUrl) {
      URL.revokeObjectURL(imagePreviewUrl);
    }
    setSelectedImageFile(file);
    setImagePreviewUrl(URL.createObjectURL(file));
  };

  const handleRemoveImage = () => {
    if (imagePreviewUrl) {
      URL.revokeObjectURL(imagePreviewUrl);
    }
    setSelectedImageFile(null);
    setImagePreviewUrl(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  // Handle Create Equipment
  const handleCreateSubmit = async (e) => {
    e.preventDefault();
    setIsSubmittingEquip(true);
    setModalError(null);
    setModalSuccess(null);

    let finalImageUrl = newEquip.imageUrl;

    // Upload to Supabase Storage if an equipment image file was selected
    if (selectedImageFile) {
      const uploadRes = await uploadEquipmentImage(selectedImageFile, user.id);
      if (!uploadRes.success) {
        setIsSubmittingEquip(false);
        setModalError(`Equipment photo upload failed: ${uploadRes.error}. Listing was not published.`);
        return;
      }
      finalImageUrl = uploadRes.publicUrl;
    } else if (!finalImageUrl || finalImageUrl === '/images/tractor.jpeg') {
      finalImageUrl = '/images/equipment-placeholder.svg';
    }

    const res = await createEquipmentListing({
      ownerId: user.id,
      name: newEquip.name,
      category: newEquip.category,
      type: newEquip.type || newEquip.name,
      description: newEquip.description,
      imageUrl: finalImageUrl,
      location: newEquip.location || profile?.location || 'Local Farming Hub',
      pricePerHour: newEquip.pricePerHour,
    });

    setIsSubmittingEquip(false);

    if (res.success) {
      setModalSuccess('Equipment listing published to the marketplace!');
      setSuccessMsg('New equipment listing published to the marketplace!');
      setTimeout(() => setSuccessMsg(null), 3500);
      setTimeout(() => {
        handleCloseAddModal();
        setNewEquip({
          name: '',
          category: 'Tractors',
          type: 'Tractor',
          description: '',
          imageUrl: '/images/equipment-placeholder.svg',
          location: profile?.location || '',
          pricePerHour: 1200,
        });
      }, 1200);
      await loadOwnerData();
    } else {
      setModalError(res.error || 'Failed to create equipment listing.');
    }
  };

  // Edit Equipment Handlers
  const handleOpenEditModal = (item) => {
    setEditingEquip(item);
    setEditForm({
      id: item.id,
      name: item.name || '',
      category: item.category || 'Tractors',
      pricePerHour: item.price_per_hour ?? item.pricePerHour ?? 1200,
      location: item.location || '',
      description: item.description || '',
      imageUrl: item.image_url || item.image || '/images/equipment-placeholder.svg',
    });
    setEditSelectedImageFile(null);
    setEditImagePreviewUrl(null);
    setEditModalError(null);
    setEditModalSuccess(null);
  };

  const handleCloseEditModal = () => {
    setEditingEquip(null);
    if (editImagePreviewUrl) {
      URL.revokeObjectURL(editImagePreviewUrl);
    }
    setEditSelectedImageFile(null);
    setEditImagePreviewUrl(null);
    setEditModalError(null);
    setEditModalSuccess(null);
    if (editFileInputRef.current) {
      editFileInputRef.current.value = '';
    }
  };

  const handleEditImageSelect = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const validation = validateImageFile(file);
    if (!validation.valid) {
      setEditModalError(validation.error);
      if (editFileInputRef.current) {
        editFileInputRef.current.value = '';
      }
      return;
    }

    setEditModalError(null);
    if (editImagePreviewUrl) {
      URL.revokeObjectURL(editImagePreviewUrl);
    }
    setEditSelectedImageFile(file);
    setEditImagePreviewUrl(URL.createObjectURL(file));
  };

  const handleEditRemoveReplacementImage = () => {
    if (editImagePreviewUrl) {
      URL.revokeObjectURL(editImagePreviewUrl);
    }
    setEditSelectedImageFile(null);
    setEditImagePreviewUrl(null);
    if (editFileInputRef.current) {
      editFileInputRef.current.value = '';
    }
  };

  const handleEditSubmit = async (e) => {
    e.preventDefault();
    if (!editingEquip) return;

    const cleanName = editForm.name?.trim();
    const cleanLoc = editForm.location?.trim();
    const numericPrice = Number(editForm.pricePerHour);

    if (!cleanName || cleanName.length < 3) {
      setEditModalError('Equipment name must be at least 3 characters.');
      return;
    }

    if (!numericPrice || numericPrice < 100 || numericPrice > 50000) {
      setEditModalError('Hourly rental rate must be between ₹100 and ₹50,000.');
      return;
    }

    if (!cleanLoc) {
      setEditModalError('Base village or district is required.');
      return;
    }

    setIsSubmittingEdit(true);
    setEditModalError(null);
    setEditModalSuccess(null);

    let finalImageUrl = editForm.imageUrl;

    // Upload replacement photo if selected
    if (editSelectedImageFile) {
      const uploadRes = await uploadEquipmentImage(editSelectedImageFile, user.id);
      if (!uploadRes.success) {
        setIsSubmittingEdit(false);
        setEditModalError(`Photo upload failed: ${uploadRes.error}. Existing details were preserved.`);
        return;
      }
      finalImageUrl = uploadRes.publicUrl;
    }

    const res = await updateEquipmentListing(editingEquip.id, {
      name: cleanName,
      category: editForm.category,
      type: cleanName,
      pricePerHour: numericPrice,
      location: cleanLoc,
      description: editForm.description?.trim() || `${cleanName} ready for agricultural operations.`,
      imageUrl: finalImageUrl,
    });

    setIsSubmittingEdit(false);

    if (res.success) {
      setEditModalSuccess('Equipment listing updated successfully!');
      setSuccessMsg('Equipment listing updated successfully!');
      setTimeout(() => setSuccessMsg(null), 3000);
      setFleet((prev) =>
        prev.map((i) =>
          i.id === editingEquip.id
            ? {
                ...i,
                name: cleanName,
                category: editForm.category,
                type: cleanName,
                price_per_hour: numericPrice,
                location: cleanLoc,
                description: editForm.description?.trim() || i.description,
                image_url: finalImageUrl,
              }
            : i
        )
      );
      setTimeout(() => {
        handleCloseEditModal();
      }, 1000);
      await loadOwnerData();
    } else {
      setEditModalError(res.error || 'Failed to update equipment listing.');
    }
  };

  // Farmer Apply for Verification Handler
  const handleApplyOwnerVerification = async () => {
    setIsApplying(true);
    setApplyErrorMsg(null);
    setApplySuccessMsg(null);
    const res = await requestOwnerVerification('Partner fleet application from Owner Portal');
    setIsApplying(false);
    if (res.success) {
      if (user?.id) {
        addClientNotification({
          userId: user.id,
          title: 'Verification Request Submitted',
          message: 'Your application for Equipment Owner status has been submitted for administrative review.',
          type: 'verification',
        });
      }
      setApplySuccessMsg('Owner verification request submitted! An administrator will review your application.');
    } else {
      setApplyErrorMsg(res.error || 'Failed to submit verification request.');
    }
  };

  // Admin Queue Actions
  const handleAdminApprove = async (applicantUserId) => {
    const res = await approveOwnerVerification(applicantUserId, 'Verified via Admin Review Portal');
    if (res.success) {
      addClientNotification({
        userId: applicantUserId,
        title: 'Owner Verification Approved! 🎉',
        message: 'Congratulations! Your Equipment Owner application has been approved. You can now list and manage machinery in the Owner Portal.',
        type: 'verification',
        referenceId: applicantUserId,
        referenceType: 'owner_verification',
      });
      setSuccessMsg('Equipment owner approved and verified!');
      setTimeout(() => setSuccessMsg(null), 3000);
      await loadOwnerData();
    } else {
      setErrorMsg(res.error || 'Approval failed.');
    }
  };

  const handleAdminReject = async (applicantUserId) => {
    const reason = window.prompt('Enter rejection reason (optional):', 'Application does not meet current verification requirements.');
    if (reason === null) return;
    const res = await rejectOwnerVerification(applicantUserId, reason);
    if (res.success) {
      addClientNotification({
        userId: applicantUserId,
        title: 'Owner Application Update',
        message: `Your equipment owner verification was not approved. Notes: ${reason || 'Requirements not met.'}`,
        type: 'verification',
        referenceId: applicantUserId,
        referenceType: 'owner_verification',
      });
      setSuccessMsg('Equipment owner application rejected.');
      setTimeout(() => setSuccessMsg(null), 3000);
      await loadOwnerData();
    } else {
      setErrorMsg(res.error || 'Rejection failed.');
    }
  };

  const handleAdminDispatchEmergency = async (requestId, reqItem) => {
    const notes = window.prompt(
      `Enter dispatch notes / assigned driver for ${reqItem?.farmer_name || 'farmer'}:`,
      'Priority field rescue unit dispatched from nearest regional center.'
    );
    if (notes === null) return;
    setActionInProgressId(requestId);
    const res = await updateEmergencyRequestStatus({
      requestId,
      status: 'dispatched',
      responseNotes: notes,
    });
    setActionInProgressId(null);
    if (res.success) {
      setSuccessMsg('Emergency request marked as DISPATCHED! Farmer notified.');
      setTimeout(() => setSuccessMsg(null), 3500);
      await loadOwnerData();
    } else {
      setErrorMsg(res.error || 'Failed to update emergency dispatch status.');
    }
  };

  const handleAdminResolveEmergency = async (requestId) => {
    if (!window.confirm('Mark this emergency field incident as resolved?')) return;
    setActionInProgressId(requestId);
    const res = await updateEmergencyRequestStatus({
      requestId,
      status: 'resolved',
      responseNotes: 'Field replacement operation successfully completed.',
    });
    setActionInProgressId(null);
    if (res.success) {
      setSuccessMsg('Emergency SOS incident marked as RESOLVED.');
      setTimeout(() => setSuccessMsg(null), 3500);
      await loadOwnerData();
    } else {
      setErrorMsg(res.error || 'Failed to resolve emergency request.');
    }
  };

  // ==========================================
  // VIEW 1: Unauthenticated
  // ==========================================
  if (!isAuthenticated) {
    return (
      <div id="owner-portal" className="py-12 px-4 sm:px-6 max-w-4xl mx-auto text-center space-y-6 scroll-mt-28">
        <div className="w-16 h-16 rounded-full bg-[#134928] border border-[#25A957] text-[#48D47E] flex items-center justify-center mx-auto shadow-[0_0_30px_rgba(37,169,87,0.3)]">
          <Tractor className="w-8 h-8" />
        </div>
        <div className="space-y-2">
          <h2 className="font-serif text-3xl sm:text-4xl font-bold text-[#1C3B2B]">
            AgriResQ Owner Portal
          </h2>
          <p className="text-sm sm:text-base text-[#4D5E53] max-w-md mx-auto">
            Monetize idle farm machinery, manage equipment bookings, and connect directly with local farmers.
          </p>
        </div>

        <div className="pt-2 flex flex-col sm:flex-row items-center justify-center gap-3">
          <button
            onClick={() => onOpenAuth && onOpenAuth('signup')}
            className="w-full sm:w-auto px-7 py-3 rounded-full bg-[#2D5A27] hover:bg-[#22451E] text-white font-semibold text-sm shadow-xs transition-colors cursor-pointer"
          >
            Register as Equipment Owner →
          </button>
          <button
            onClick={() => onOpenAuth && onOpenAuth('signin')}
            className="w-full sm:w-auto px-7 py-3 rounded-full bg-white hover:bg-[#F6F8F2] text-[#1C3B2B] border border-[#D5DDD0] font-semibold text-sm shadow-xs transition-colors cursor-pointer"
          >
            Sign In to Existing Account
          </button>
        </div>
      </div>
    );
  }

  // ==========================================
  // VIEW 2: Farmer applying to become Owner
  // ==========================================
  if (profile?.role === 'farmer' && !isPendingOwner) {
    return (
      <div id="owner-portal" className="py-10 px-4 sm:px-6 max-w-3xl mx-auto space-y-6 scroll-mt-28">
        <div className="bg-[#FAFBF6] border border-[#DCE4D4] rounded-3xl p-6 sm:p-8 shadow-xs space-y-5">
          <div className="flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-full bg-[#EAF2E4] border border-[#C6DCB8] text-[#2D5A27] flex items-center justify-center shrink-0">
              <Tractor className="w-6 h-6" />
            </div>
            <div>
              <h2 className="font-serif text-2xl font-bold text-[#1C3B2B]">
                Become an Equipment Owner Partner
              </h2>
              <p className="text-xs text-[#55735B]">
                Currently logged in as Farmer: <strong>{profile?.full_name}</strong>
              </p>
            </div>
          </div>

          <p className="text-sm text-[#4D5E53] leading-relaxed">
            Own tractors, harvesters, seeders, or water pumps? Join the AgriResQ partner network to rent your idle machinery safely to nearby verified farmers.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs text-[#2D5A27] pt-1">
            <div className="p-3 rounded-2xl bg-white border border-[#DCE4D4] flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>Full Pricing Control</span>
            </div>
            <div className="p-3 rounded-2xl bg-white border border-[#DCE4D4] flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 shrink-0" />
              <span>Verified Direct Bookings</span>
            </div>
            <div className="p-3 rounded-2xl bg-white border border-[#DCE4D4] flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>Zero Standby Fees</span>
            </div>
          </div>

          {applySuccessMsg && (
            <div className="p-3.5 rounded-2xl bg-[#EDF7ED] border border-[#C8E6C9] text-[#1E4620] text-xs flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0 text-[#2E7D32]" />
              <span>{applySuccessMsg}</span>
            </div>
          )}

          {applyErrorMsg && (
            <div className="p-3.5 rounded-2xl bg-[#FDF2F2] border border-[#F8B4B4] text-[#9B1C1C] text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 text-[#E02424]" />
              <span>{applyErrorMsg}</span>
            </div>
          )}

          <div className="pt-3 border-t border-[#DCE4D4] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <span className="text-xs text-[#6F8A74]">
              Regional verification processed within 24 business hours.
            </span>
            <button
              onClick={handleApplyOwnerVerification}
              disabled={isApplying}
              className="px-6 py-2.5 rounded-full bg-[#2D5A27] hover:bg-[#22451E] disabled:opacity-60 text-white text-xs font-semibold shadow-xs transition-colors cursor-pointer flex items-center justify-center gap-2"
            >
              {isApplying && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>{isApplying ? 'Submitting Application...' : 'Apply for Owner Verification →'}</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ==========================================
  // VIEW 3: Pending Verification
  // ==========================================
  if (isPendingOwner) {
    return (
      <div id="owner-portal" className="py-10 px-4 sm:px-6 max-w-3xl mx-auto space-y-6 scroll-mt-28">
        <div className="bg-[#FAF8F2] border-2 border-[#E5A83B] rounded-3xl p-6 sm:p-8 shadow-xs space-y-5">
          <div className="flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-full bg-[#FEF3C7] border border-[#FCD34D] text-[#D97706] flex items-center justify-center shrink-0">
              <Clock className="w-6 h-6 animate-pulse" />
            </div>
            <div>
              <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#FEF3C7] text-[#B45309] text-[10px] font-bold uppercase tracking-wider mb-1">
                <span>Verification Under Review</span>
              </div>
              <h2 className="font-serif text-2xl font-bold text-[#1C3B2B]">
                Equipment Owner Application Queued
              </h2>
            </div>
          </div>

          <div className="p-4 rounded-2xl bg-white border border-[#F3E2B8] text-xs text-[#4D5E53] space-y-2 leading-relaxed">
            <p>
              Thank you for applying, <strong>{profile?.full_name}</strong>. Your Equipment Owner registration request was recorded on{' '}
              <strong>{profile?.owner_request_date ? new Date(profile.owner_request_date).toLocaleDateString() : 'recent submission'}</strong>.
            </p>
            <p className="text-[#8C6228]">
              <strong>Security Protocol:</strong> In accordance with AgriResQ trust guidelines, machinery listings cannot be published until an authorized coordinator verifies your operating credentials.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 pt-2">
            <span className="text-xs text-[#55735B]">
              Active farmer booking privileges remain available in the meantime.
            </span>
            <button
              onClick={() => onNavigate && onNavigate('Farmer Hub', '#farmer-hub')}
              className="px-5 py-2.5 rounded-full bg-[#2D5A27] hover:bg-[#22451E] text-white text-xs font-semibold shadow-xs transition-colors cursor-pointer flex items-center justify-center gap-1.5"
            >
              <span>Browse Equipment as Farmer</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ==========================================
  // VIEW 4: Full Owner & Admin Dashboard
  // ==========================================
  return (
    <div id="owner-portal" className="py-8 px-4 sm:px-6 lg:px-8 max-w-6xl mx-auto space-y-6 scroll-mt-28">
      
      {/* Dashboard Top Header */}
      <div className="bg-[#FAFBF6] border border-[#DCE4D4] rounded-3xl p-6 sm:p-8 shadow-xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-full bg-[#133F27] border border-[#25A957]/50 text-[#48D47E] flex items-center justify-center shrink-0 shadow-[0_0_15px_rgba(37,169,87,0.2)]">
            <Tractor className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="font-serif text-2xl sm:text-3xl font-bold text-[#1C3B2B]">
                {isAdmin ? 'Platform Admin & Owner Portal' : 'Owner Fleet & Reservations'}
              </h2>
              {profile?.is_verified && (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#E8F5E9] text-[#2E7D32] border border-[#C8E6C9] text-xs font-bold">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>Verified</span>
                </span>
              )}
            </div>
            <p className="text-xs text-[#55735B]">
              Logged in as: <strong>{profile?.full_name}</strong> ({profile?.location})
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5 self-stretch sm:self-auto">
          <button
            onClick={loadOwnerData}
            disabled={loading}
            className="p-2.5 rounded-full bg-white border border-[#DCE4D4] text-[#1C3B2B] hover:bg-[#F0F5EB] transition-colors cursor-pointer shadow-xs"
            title="Refresh portal data"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin text-[#2D5A27]' : ''}`} />
          </button>

          {((profile?.role === 'equipment_owner' && profile?.is_verified) || isAdmin) && (
            <button
              onClick={() => {
                setModalError(null);
                setModalSuccess(null);
                setShowAddModal(true);
              }}
              className="flex-1 sm:flex-none px-5 py-2.5 rounded-full bg-[#2D5A27] hover:bg-[#22451E] text-white text-xs sm:text-sm font-semibold shadow-xs transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>List New Equipment</span>
            </button>
          )}
        </div>
      </div>

      {/* Notifications / Alerts */}
      {errorMsg && (
        <div className="p-3.5 rounded-2xl bg-[#FDF2F2] border border-[#F8B4B4] text-[#9B1C1C] text-xs flex items-center justify-between">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 text-[#E02424]" />
            <span>{errorMsg}</span>
          </div>
          <button onClick={() => setErrorMsg(null)}>
            <XCircle className="w-4 h-4" />
          </button>
        </div>
      )}



      {successMsg && (
        <div className="p-3.5 rounded-2xl bg-[#EDF7ED] border border-[#C8E6C9] text-[#1E4620] text-xs flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0 text-[#2E7D32]" />
          <span>{successMsg}</span>
        </div>
      )}



      {/* Navigation Tabs */}
      <div className="flex rounded-2xl bg-[#EAF0E2] p-1.5 border border-[#DCE4D4] max-w-md">
        <button
          onClick={() => setActiveTab('fleet')}
          className={`flex-1 py-2 text-xs font-bold rounded-xl transition-all cursor-pointer ${
            activeTab === 'fleet' ? 'bg-white text-[#1C3B2B] shadow-xs' : 'text-[#55735B] hover:text-[#1C3B2B]'
          }`}
        >
          My Fleet ({fleet.length})
        </button>

        <button
          onClick={() => setActiveTab('requests')}
          className={`flex-1 py-2 text-xs font-bold rounded-xl transition-all cursor-pointer ${
            activeTab === 'requests' ? 'bg-white text-[#1C3B2B] shadow-xs' : 'text-[#55735B] hover:text-[#1C3B2B]'
          }`}
        >
          Booking Requests ({incomingBookings.length})
        </button>

        {isAdmin && (
          <button
            onClick={() => {
              setActiveTab('admin_queue');
              loadEmergencyRequests();
            }}
            className={`flex-1 py-2 text-xs font-bold rounded-xl transition-all cursor-pointer ${
              activeTab === 'admin_queue' ? 'bg-[#3E2468] text-white shadow-xs' : 'text-[#6B21A8] hover:text-[#3E2468]'
            }`}
          >
            Admin Console ({adminQueue.length + emergencyQueue.filter(e => (e.status || '').toLowerCase() === 'pending').length})
          </button>
        )}
      </div>

      {/* TAB 1: FLEET MANAGEMENT */}
      {activeTab === 'fleet' && (
        <div className="space-y-4">
          {fleet.length === 0 ? (
            <div className="bg-[#FAFBF6] border border-[#DCE4D4] rounded-3xl p-10 text-center space-y-3">
              <Tractor className="w-12 h-12 text-[#9BB3A2] mx-auto" />
              <h3 className="font-serif text-xl font-bold text-[#1C3B2B]">Your Fleet is Empty</h3>
              <p className="text-xs text-[#55735B] max-w-sm mx-auto">
                You haven't added any machinery yet. Click "List New Equipment" to add your tractors, harvesters, or implements.
              </p>
              <button
                onClick={() => setShowAddModal(true)}
                className="mt-2 px-5 py-2.5 rounded-full bg-[#2D5A27] text-white text-xs font-semibold cursor-pointer"
              >
                + Add Your First Machine
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {fleet.map((item) => (
                <div
                  key={item.id}
                  className="bg-[#FAFBF6] border border-[#DCE4D4] rounded-3xl p-5 shadow-xs flex flex-col justify-between space-y-4"
                >
                  <div className="flex items-start gap-4">
                    <div
                      role="button"
                      tabIndex={0}
                      onClick={() => setLightboxImage({
                        src: item.image_url || '/images/equipment-placeholder.svg',
                        alt: item.name,
                        title: item.name
                      })}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          setLightboxImage({
                            src: item.image_url || '/images/equipment-placeholder.svg',
                            alt: item.name,
                            title: item.name
                          });
                        }
                      }}
                      title="Click to view full photo"
                      aria-label={`View full image of ${item.name}`}
                      className="w-20 h-20 rounded-2xl overflow-hidden bg-white border border-[#DCE4D4] shrink-0 cursor-pointer group/thumb relative"
                    >
                      <img
                        src={item.image_url || '/images/equipment-placeholder.svg'}
                        alt={item.name}
                        onError={(e) => {
                          e.currentTarget.onerror = null;
                          e.currentTarget.src = '/images/equipment-placeholder.svg';
                        }}
                        className="w-full h-full object-cover group-hover/thumb:scale-105 transition-transform duration-300"
                      />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="font-serif text-lg font-bold text-[#1C3B2B] truncate">
                          {item.name}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            item.status === 'Available Now'
                              ? 'bg-[#E8F5E9] text-[#2E7D32]'
                              : 'bg-[#FEF3C7] text-[#B45309]'
                          }`}
                        >
                          {item.status}
                        </span>
                      </div>
                      <p className="text-xs text-[#55735B] mt-0.5">{item.category} • {item.location}</p>
                      <p className="text-sm font-bold text-[#2D5A27] mt-1.5">
                        ₹{Number(item.price_per_hour).toLocaleString()} / hr
                      </p>
                    </div>
                  </div>

                  <div className="pt-3 border-t border-[#DCE4D4] flex items-center justify-between gap-2 text-xs flex-wrap">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleToggleAvailability(item)}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full font-semibold transition-colors cursor-pointer ${
                          item.status === 'Available Now'
                            ? 'bg-[#FEF3C7] hover:bg-[#FDE68A] text-[#B45309]'
                            : 'bg-[#E8F5E9] hover:bg-[#C8E6C9] text-[#2E7D32]'
                        }`}
                      >
                        <Power className="w-3.5 h-3.5" />
                        <span>{item.status === 'Available Now' ? 'Set Maintenance' : 'Set Available'}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleOpenEditModal(item)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full font-semibold bg-[#EAF0E2] hover:bg-[#DFE8D7] text-[#1C3B2B] border border-[#CCD8C4] transition-colors cursor-pointer"
                        title="Edit equipment details"
                      >
                        <Edit2 className="w-3.5 h-3.5 text-[#2D5A27]" />
                        <span>Edit</span>
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleDeleteEquipment(item.id)}
                      className="text-[#9B1C1C] hover:text-[#C81E1E] p-1.5 transition-colors cursor-pointer"
                      title="Remove equipment"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}



      {/* TAB 2: INCOMING BOOKINGS */}
      {activeTab === 'requests' && (
        <div className="space-y-4">
          {/* Sub-filter tabs */}
          {incomingBookings.length > 0 && (
            <div className="flex items-center gap-2 overflow-x-auto pb-1">
              {[
                { id: 'all', label: `All Requests (${incomingBookings.length})` },
                { id: 'pending', label: `Pending (${incomingBookings.filter(b => (b.status || '').toLowerCase() === 'pending').length})` },
                { id: 'confirmed', label: `Accepted (${incomingBookings.filter(b => (b.status || '').toLowerCase() === 'confirmed').length})` },
                { id: 'completed', label: `Completed (${incomingBookings.filter(b => (b.status || '').toLowerCase() === 'completed').length})` },
                { id: 'rejected', label: `Declined (${incomingBookings.filter(b => (b.status || '').toLowerCase() === 'rejected').length})` },
              ].map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setRequestFilter(f.id)}
                  className={`px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition-all cursor-pointer ${
                    requestFilter === f.id
                      ? 'bg-[#2D5A27] text-white shadow-xs'
                      : 'bg-white border border-[#DCE4D4] text-[#55735B] hover:text-[#1C3B2B]'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          )}

          {incomingBookings.length === 0 ? (
            <div className="bg-[#FAFBF6] border border-[#DCE4D4] rounded-3xl p-10 text-center space-y-2">
              <Calendar className="w-10 h-10 text-[#9BB3A2] mx-auto" />
              <h3 className="font-serif text-lg font-bold text-[#1C3B2B]">No Incoming Requests</h3>
              <p className="text-xs text-[#55735B]">
                When farmers request to rent your equipment, their reservation requests will appear here for confirmation.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {incomingBookings
                .filter((b) => {
                  if (requestFilter === 'all') return true;
                  const s = (b.status || '').toLowerCase();
                  if (requestFilter === 'confirmed' || requestFilter === 'accepted') {
                    return s === 'confirmed' || s === 'accepted';
                  }
                  return s === requestFilter.toLowerCase();
                })
                .map((b) => {
                  const normStatus = (b.status || 'pending').toLowerCase();
                  const isLive = Boolean(b.isLiveDatabase && isUuid(b.id) && isUuid(b.equipment_id));

                  return (
                    <div
                      key={b.id}
                      className="bg-[#FAFBF6] border border-[#DCE4D4] rounded-3xl p-5 shadow-xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4"
                    >
                      <div className="space-y-1.5">
                        <div className="flex items-center gap-2">
                          <span className="font-serif text-base font-bold text-[#1C3B2B]">
                            {b.equipment?.name || 'Equipment'}
                          </span>
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                            normStatus === 'confirmed' ? 'bg-[#E8F5E9] text-[#2E7D32] border border-[#C8E6C9]' :
                            normStatus === 'completed' ? 'bg-[#E0F2FE] text-[#0369A1] border border-[#BAE6FD]' :
                            normStatus === 'rejected' ? 'bg-[#FDF2F2] text-[#9B1C1C] border border-[#F8B4B4]' :
                            normStatus === 'cancelled' ? 'bg-[#F3F4F6] text-[#4B5563] border border-[#E5E7EB]' :
                            'bg-[#FEF3C7] text-[#92400E] border border-[#FDE68A]'
                          }`}>
                            {normStatus === 'confirmed' ? 'Accepted' : b.status}
                          </span>
                        </div>
                        <p className="text-xs text-[#4D5E53]">
                          Requested by: <strong>{b.farmer_name}</strong> ({b.contact_phone}) • Farm: {b.farm_address}
                        </p>
                        <p className="text-xs text-[#55735B]">
                          Date: <strong>{b.booking_date}</strong> ({b.time_slot}) • Duration: {b.duration_hours} hrs
                        </p>
                        <div className="pt-1 flex items-center gap-2 text-[10px] text-[#718096]">
                          {isLive ? (
                            <span className="inline-flex items-center gap-1 text-[#2E7D32] font-medium">
                              <ShieldCheck className="w-3 h-3" />
                              <span>Live DB: #{String(b.id).slice(0, 8).toUpperCase()}</span>
                            </span>
                          ) : (
                            <span className="text-[#A0AEC0]">• Local dev reservation</span>
                          )}
                          <span>• Requested: {b.created_at ? new Date(b.created_at).toLocaleDateString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : 'Recently'}</span>
                        </div>
                      </div>

                      <div className="text-right flex sm:flex-col items-center sm:items-end justify-between w-full sm:w-auto gap-3">
                        <span className="text-base font-bold text-[#2D5A27]">
                          ₹{Number(b.estimated_cost).toLocaleString()}
                        </span>

                        {normStatus === 'pending' && (
                          <div className="flex items-center gap-2">
                            <button
                              disabled={actionInProgressId === b.id}
                              onClick={() => handleBookingAction(b.id, 'confirmed')}
                              className="px-3.5 py-1.5 rounded-full bg-[#2D5A27] hover:bg-[#22451E] text-white text-xs font-semibold cursor-pointer disabled:opacity-50 flex items-center gap-1.5"
                            >
                              {actionInProgressId === b.id && <Loader2 className="w-3 h-3 animate-spin text-white" />}
                              <span>Accept</span>
                            </button>
                            <button
                              disabled={actionInProgressId === b.id}
                              onClick={() => handleBookingAction(b.id, 'rejected')}
                              className="px-3.5 py-1.5 rounded-full bg-[#FDF2F2] hover:bg-[#FDE8E8] text-[#9B1C1C] border border-[#F8B4B4] text-xs font-semibold cursor-pointer disabled:opacity-50"
                            >
                              <span>Reject</span>
                            </button>
                          </div>
                        )}

                        {normStatus === 'confirmed' && (
                          <div className="flex items-center gap-2">
                            <button
                              disabled={actionInProgressId === b.id}
                              onClick={() => handleBookingAction(b.id, 'completed')}
                              className="px-3.5 py-1.5 rounded-full bg-[#2D5A27] hover:bg-[#22451E] text-white text-xs font-semibold cursor-pointer disabled:opacity-50 flex items-center gap-1.5"
                              title="Mark rental task completed"
                            >
                              {actionInProgressId === b.id && <Loader2 className="w-3 h-3 animate-spin text-white" />}
                              <CheckCircle2 className="w-3.5 h-3.5 text-[#82E09B]" />
                              <span>Mark Completed</span>
                            </button>
                          </div>
                        )}

                        {normStatus === 'completed' && (
                          <span className="inline-flex items-center gap-1 text-xs text-[#2E7D32] font-semibold">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>Completed</span>
                          </span>
                        )}

                        {normStatus === 'rejected' && (
                          <span className="inline-flex items-center gap-1 text-xs text-[#9B1C1C] font-semibold">
                            <XCircle className="w-3.5 h-3.5" />
                            <span>Declined</span>
                          </span>
                        )}

                        {normStatus === 'cancelled' && (
                          <span className="inline-flex items-center gap-1 text-xs text-[#6B7280] font-semibold">
                            <XCircle className="w-3.5 h-3.5" />
                            <span>Cancelled</span>
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
            </div>
          )}
        </div>
      )}



      {/* TAB 3: ADMIN CONSOLE */}
      {activeTab === 'admin_queue' && isAdmin && (
        <div className="space-y-4">
          <div className="p-4 rounded-2xl bg-[#F5F3FF] border border-[#DDD6FE] text-xs text-[#5B21B6] flex flex-col lg:flex-row items-start lg:items-center justify-between gap-3">
            <div>
              <strong>Admin Operations Console:</strong> Review partner applications, verify machinery owners, monitor platform bookings, and dispatch priority emergency rescue requests.
            </div>
            <div className="flex items-center gap-1.5 shrink-0 bg-white/70 p-1 rounded-full border border-[#DDD6FE] flex-wrap">
              <button
                type="button"
                onClick={() => setAdminSubTab('verification')}
                className={`px-3 py-1 rounded-full text-xs font-bold transition-all cursor-pointer ${
                  adminSubTab === 'verification'
                    ? 'bg-[#3E2468] text-white shadow-2xs'
                    : 'text-[#6B21A8] hover:text-[#3E2468]'
                }`}
              >
                Owner Applications ({adminQueue.length})
              </button>
              <button
                type="button"
                onClick={() => {
                  setAdminSubTab('emergency');
                  loadEmergencyRequests();
                }}
                className={`px-3 py-1 rounded-full text-xs font-bold transition-all cursor-pointer flex items-center gap-1 ${
                  adminSubTab === 'emergency'
                    ? 'bg-[#A64B3B] text-white shadow-2xs'
                    : 'text-[#B04C3D] hover:text-[#8C3A30]'
                }`}
              >
                <AlertTriangle className="w-3 h-3" />
                <span>Emergency SOS ({emergencyQueue.filter(e => (e.status || '').toLowerCase() === 'pending').length})</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setAdminSubTab('bookings');
                  loadAdminBookings();
                }}
                className={`px-3 py-1 rounded-full text-xs font-bold transition-all cursor-pointer flex items-center gap-1 ${
                  adminSubTab === 'bookings'
                    ? 'bg-[#1E4D34] text-white shadow-2xs'
                    : 'text-[#2D5A27] hover:text-[#1E4D34]'
                }`}
              >
                <Calendar className="w-3 h-3" />
                <span>Platform Bookings ({adminBookings.length})</span>
              </button>
            </div>
          </div>

          {/* SubTab A: Owner Verifications */}
          {adminSubTab === 'verification' && (
            <>
              {adminQueue.length === 0 ? (
                <div className="bg-[#FAFBF6] border border-[#DCE4D4] rounded-3xl p-10 text-center text-[#55735B]">
                  <ShieldCheck className="w-10 h-10 mx-auto text-[#2E7D32] mb-2" />
                  <p className="font-semibold text-sm">No Pending Owner Verification Requests</p>
                  <p className="text-xs">All equipment owner applications have been reviewed.</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {adminQueue.map((req) => (
                    <div
                      key={req.id}
                      className="bg-white border border-[#DCE4D4] rounded-2xl p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 shadow-xs"
                    >
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-sm text-[#1C3B2B]">{req.applicant_name}</span>
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-[#FEF3C7] text-[#B45309]">
                            Pending Review
                          </span>
                        </div>
                        <p className="text-xs text-[#4D5E53]">
                          Phone: <strong>{req.applicant_phone}</strong> • Region: {req.applicant_location}
                        </p>
                        <p className="text-[11px] text-[#718096]">
                          Notes: {req.notes || 'None provided'} • Submitted: {new Date(req.created_at).toLocaleDateString()}
                        </p>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => handleAdminApprove(req.user_id)}
                          className="px-4 py-2 rounded-full bg-[#2D5A27] hover:bg-[#22451E] text-white text-xs font-semibold cursor-pointer"
                        >
                          Approve Owner
                        </button>
                        <button
                          onClick={() => handleAdminReject(req.user_id)}
                          className="px-4 py-2 rounded-full bg-[#FDF2F2] hover:bg-[#FDE8E8] text-[#9B1C1C] border border-[#F8B4B4] text-xs font-semibold cursor-pointer"
                        >
                          Reject
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}

          {/* SubTab B: Emergency SOS Requests */}
          {adminSubTab === 'emergency' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between pb-1">
                <span className="text-xs font-bold text-[#1C3B2B]">
                  Active Field Emergency Incidents ({emergencyQueue.length})
                </span>
                <button
                  type="button"
                  onClick={loadEmergencyRequests}
                  disabled={emergencyLoading}
                  className="px-3 py-1.5 rounded-full bg-white border border-[#DCE4D4] text-[#1C3B2B] hover:bg-[#F0F5EB] transition-colors cursor-pointer shadow-2xs flex items-center gap-1.5 text-xs font-semibold"
                  title="Refresh Emergency SOS Queue"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${emergencyLoading ? 'animate-spin text-[#B04C3D]' : 'text-[#55735B]'}`} />
                  <span>{emergencyLoading ? 'Refreshing...' : 'Refresh SOS'}</span>
                </button>
              </div>

              {/* Emergency Query Error Alert */}
              {emergencyError && (
                <div className="p-3.5 rounded-2xl bg-[#2A1211] border border-[#8C3A30] text-[#FF9285] text-xs flex items-center justify-between shadow-xs">
                  <div className="flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0 text-[#FF6550]" />
                    <span>Database Query Error: {emergencyError}</span>
                  </div>
                  <button
                    type="button"
                    onClick={loadEmergencyRequests}
                    className="underline text-xs hover:text-white font-semibold cursor-pointer shrink-0 ml-2"
                  >
                    Retry Query
                  </button>
                </div>
              )}

              {/* Emergency Loading State */}
              {emergencyLoading && emergencyQueue.length === 0 ? (
                <div className="bg-[#FAFBF6] border border-[#DCE4D4] rounded-3xl p-10 text-center text-[#55735B] space-y-2">
                  <Loader2 className="w-8 h-8 mx-auto animate-spin text-[#B04C3D]" />
                  <p className="font-semibold text-sm">Querying Emergency SOS Queue...</p>
                  <p className="text-xs text-[#718096]">Fetching real-time records from public.emergency_requests</p>
                </div>
              ) : emergencyQueue.length === 0 ? (
                <div className="bg-[#FAFBF6] border border-[#DCE4D4] rounded-3xl p-10 text-center text-[#55735B]">
                  <CheckCircle2 className="w-10 h-10 mx-auto text-[#2E7D32] mb-2" />
                  <p className="font-semibold text-sm">No Emergency SOS Incidents</p>
                  <p className="text-xs">No active field breakdown alerts registered at this time.</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {emergencyQueue.map((req) => {
                    const norm = (req.status || 'pending').toLowerCase();
                    const isPending = norm === 'pending';
                    const isDispatched = norm === 'dispatched';
                    const isResolved = norm === 'resolved';

                    const displayStatus = isPending
                      ? 'Pending Coordinator Dispatch'
                      : isDispatched
                      ? 'Dispatched'
                      : isResolved
                      ? 'Resolved'
                      : req.status;

                    return (
                      <div
                        key={req.id}
                        className={`bg-white rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 shadow-xs border ${
                          isPending ? 'border-[#F5C7C0] bg-[#FFFBFB]' : 'border-[#DCE4D4]'
                        }`}
                      >
                        <div className="space-y-1.5 flex-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-bold text-base text-[#1C3B2B]">{req.equipment_needed}</span>
                            <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                              isPending ? 'bg-[#FCE7E4] text-[#B04C3D] border border-[#F5C7C0]' :
                              isDispatched ? 'bg-[#FEF3C7] text-[#92400E] border border-[#FDE68A]' :
                              isResolved ? 'bg-[#E8F5E9] text-[#2E7D32] border border-[#C8E6C9]' :
                              'bg-[#F3F4F6] text-[#4B5563]'
                            }`}>
                              {displayStatus}
                            </span>
                            <span className="text-[10px] text-[#718096]">
                              Ref: #{String(req.id).slice(0, 8).toUpperCase()}
                            </span>
                          </div>

                          <p className="text-xs text-[#4D5E53]">
                            Farmer: <strong>{req.farmer_name}</strong> • Location: <strong>{req.location}</strong>
                          </p>

                          <div className="flex items-center gap-2 text-xs text-[#55735B]">
                            <PhoneCall className="w-3.5 h-3.5 text-[#B04C3D]" />
                            <a href={`tel:${req.phone}`} className="font-bold text-[#1C3B2B] hover:underline">
                              {req.phone}
                            </a>
                            <span>• Urgency: <em>{req.urgency_reason}</em></span>
                          </div>

                          {req.response_notes && (
                            <p className="text-[11px] text-[#2E7D32] bg-[#F0FDF4] p-2 rounded-lg border border-[#DCFCE7] mt-1">
                              <strong>Coordinator Notes:</strong> {req.response_notes}
                            </p>
                          )}

                          <div className="text-[10px] text-[#9CA3AF] pt-0.5">
                            Reported: {req.created_at ? new Date(req.created_at).toLocaleString() : 'Recently'}
                          </div>
                        </div>

                        <div className="flex sm:flex-col items-center sm:items-end gap-2 shrink-0 w-full sm:w-auto">
                          {isPending && (
                            <button
                              disabled={actionInProgressId === req.id}
                              onClick={() => handleAdminDispatchEmergency(req.id, req)}
                              className="w-full sm:w-auto px-4 py-2 rounded-full bg-[#A64B3B] hover:bg-[#8F3E30] text-white text-xs font-semibold cursor-pointer disabled:opacity-50 flex items-center justify-center gap-1.5 shadow-2xs"
                            >
                              {actionInProgressId === req.id ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              ) : (
                                <PhoneCall className="w-3.5 h-3.5" />
                              )}
                              <span>Dispatch Assistance</span>
                            </button>
                          )}

                          {(isPending || isDispatched) && (
                            <button
                              disabled={actionInProgressId === req.id}
                              onClick={() => handleAdminResolveEmergency(req.id)}
                              className="w-full sm:w-auto px-4 py-2 rounded-full bg-[#2D5A27] hover:bg-[#22451E] text-white text-xs font-semibold cursor-pointer disabled:opacity-50 flex items-center justify-center gap-1.5 shadow-2xs"
                            >
                              {actionInProgressId === req.id ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              ) : (
                                <CheckCircle2 className="w-3.5 h-3.5" />
                              )}
                              <span>Mark Resolved</span>
                            </button>
                          )}

                          {isResolved && (
                            <span className="inline-flex items-center gap-1 text-xs text-[#2E7D32] font-semibold">
                              <CheckCircle2 className="w-4 h-4" />
                              <span>Incident Resolved</span>
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* SubTab C: Platform Bookings */}
          {adminSubTab === 'bookings' && (
            <div className="space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-1">
                <div>
                  <span className="text-xs font-bold text-[#1C3B2B] block">
                    Platform-Wide Equipment Reservations ({adminBookings.length})
                  </span>
                  <span className="text-[11px] text-[#55735B]">
                    Monitoring console: oversight of all farmer and equipment owner reservations.
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={loadAdminBookings}
                    disabled={adminBookingsLoading}
                    className="px-3 py-1.5 rounded-full bg-white border border-[#DCE4D4] text-[#1C3B2B] hover:bg-[#F0F5EB] transition-colors cursor-pointer shadow-2xs flex items-center gap-1.5 text-xs font-semibold"
                    title="Refresh Platform Bookings"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${adminBookingsLoading ? 'animate-spin text-[#2D5A27]' : 'text-[#55735B]'}`} />
                    <span>{adminBookingsLoading ? 'Refreshing...' : 'Refresh Bookings'}</span>
                  </button>
                </div>
              </div>

              {/* Sub-filter tabs */}
              {adminBookings.length > 0 && (
                <div className="flex items-center gap-2 overflow-x-auto pb-1">
                  {[
                    { id: 'all', label: `All (${adminBookings.length})` },
                    { id: 'pending', label: `Pending (${adminBookings.filter(b => (b.status || '').toLowerCase() === 'pending').length})` },
                    { id: 'confirmed', label: `Accepted (${adminBookings.filter(b => (b.status || '').toLowerCase() === 'confirmed' || (b.status || '').toLowerCase() === 'accepted').length})` },
                    { id: 'completed', label: `Completed (${adminBookings.filter(b => (b.status || '').toLowerCase() === 'completed').length})` },
                    { id: 'rejected', label: `Declined (${adminBookings.filter(b => (b.status || '').toLowerCase() === 'rejected').length})` },
                    { id: 'cancelled', label: `Cancelled (${adminBookings.filter(b => (b.status || '').toLowerCase() === 'cancelled').length})` },
                  ].map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setAdminBookingFilter(f.id)}
                      className={`px-3 py-1 rounded-full text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                        adminBookingFilter === f.id
                          ? 'bg-[#1C3B2B] text-white shadow-2xs'
                          : 'bg-white text-[#55735B] hover:text-[#1C3B2B] border border-[#DCE4D4]'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
              )}

              {/* Error Banner */}
              {adminBookingsError && (
                <div className="p-3.5 rounded-2xl bg-[#FDF2F2] border border-[#F8B4B4] text-[#9B1C1C] text-xs flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0 text-[#E02424]" />
                    <span>{adminBookingsError}</span>
                  </div>
                  <button onClick={() => setAdminBookingsError(null)}>
                    <XCircle className="w-4 h-4" />
                  </button>
                </div>
              )}

              {/* Loading State */}
              {adminBookingsLoading && adminBookings.length === 0 ? (
                <div className="p-12 text-center text-[#55735B] bg-white rounded-3xl border border-[#DCE4D4]">
                  <Loader2 className="w-8 h-8 animate-spin mx-auto text-[#2D5A27] mb-2" />
                  <p className="text-xs">Loading platform bookings...</p>
                </div>
              ) : adminBookings.length === 0 ? (
                <div className="bg-[#FAFBF6] border border-[#DCE4D4] rounded-3xl p-10 text-center space-y-2">
                  <Calendar className="w-10 h-10 text-[#9BB3A2] mx-auto" />
                  <h3 className="font-serif text-lg font-bold text-[#1C3B2B]">No Platform Bookings</h3>
                  <p className="text-xs text-[#55735B]">
                    No equipment booking requests have been recorded on the platform yet.
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {adminBookings
                    .filter((b) => {
                      if (adminBookingFilter === 'all') return true;
                      const s = (b.status || '').toLowerCase();
                      if (adminBookingFilter === 'confirmed' || adminBookingFilter === 'accepted') {
                        return s === 'confirmed' || s === 'accepted';
                      }
                      return s === adminBookingFilter.toLowerCase();
                    })
                    .map((b) => {
                      const normStatus = (b.status || 'pending').toLowerCase();
                      const isLive = Boolean(b.isLiveDatabase && isUuid(b.id) && isUuid(b.equipment_id));

                      return (
                        <div
                          key={b.id}
                          className="bg-white border border-[#DCE4D4] rounded-2xl p-4 sm:p-5 shadow-xs flex flex-col md:flex-row items-start md:items-center justify-between gap-4"
                        >
                          <div className="space-y-1.5 flex-1 min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="font-serif text-base font-bold text-[#1C3B2B]">
                                {b.equipment?.name || b.equipment_name || 'Agricultural Machinery'}
                              </span>
                              <span className="text-[10px] text-[#55735B] bg-[#F0F5EB] border border-[#DCE6D5] px-2 py-0.5 rounded-full font-medium">
                                {b.equipment?.category || b.equipment_category || 'Machinery'}
                              </span>
                              <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                                normStatus === 'confirmed' ? 'bg-[#E8F5E9] text-[#2E7D32] border border-[#C8E6C9]' :
                                normStatus === 'completed' ? 'bg-[#E0F2FE] text-[#0369A1] border border-[#BAE6FD]' :
                                normStatus === 'rejected' ? 'bg-[#FDF2F2] text-[#9B1C1C] border border-[#F8B4B4]' :
                                normStatus === 'cancelled' ? 'bg-[#F3F4F6] text-[#4B5563] border border-[#E5E7EB]' :
                                'bg-[#FEF3C7] text-[#92400E] border border-[#FDE68A]'
                              }`}>
                                {normStatus === 'confirmed' ? 'Accepted' : b.status}
                              </span>
                            </div>

                            <p className="text-xs text-[#4D5E53]">
                              Farmer: <strong>{b.farmer_name}</strong> ({b.contact_phone}) • Farm: {b.farm_address || 'Local Region'}
                            </p>

                            <p className="text-xs text-[#55735B]">
                              Schedule: <strong>{b.booking_date}</strong> ({b.time_slot}) • Duration: {b.duration_hours} hrs • {b.need_operator ? 'Operator Included' : 'No Operator'}
                            </p>

                            <div className="pt-1 flex items-center gap-2 text-[10px] text-[#718096] flex-wrap">
                              {isLive ? (
                                <span className="inline-flex items-center gap-1 text-[#2E7D32] font-medium">
                                  <ShieldCheck className="w-3 h-3" />
                                  <span>DB Ref: #{String(b.id).slice(0, 8).toUpperCase()}</span>
                                </span>
                              ) : (
                                <span className="text-[#A0AEC0]">• Session Demo</span>
                              )}
                              <span>• Owner: <code className="text-[#2D5A27]">{b.owner_id ? `${String(b.owner_id).slice(0, 8)}...` : 'N/A'}</code></span>
                              <span>• Placed: {b.created_at ? new Date(b.created_at).toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : 'Recently'}</span>
                            </div>
                          </div>

                          <div className="text-right flex md:flex-col items-center md:items-end justify-between w-full md:w-auto gap-2 shrink-0">
                            <div>
                              <span className="text-lg font-bold text-[#2D5A27] block">
                                ₹{Number(b.estimated_cost).toLocaleString()}
                              </span>
                              {b.hourly_rate_snapshot && (
                                <span className="text-[10px] text-[#718096] block">
                                  (₹{Number(b.hourly_rate_snapshot).toLocaleString()}/hr)
                                </span>
                              )}
                            </div>

                            <div className="flex items-center gap-1.5">
                              <span className={`px-2.5 py-1 rounded-full text-xs font-semibold inline-flex items-center gap-1 ${
                                normStatus === 'confirmed' ? 'bg-[#E8F5E9] text-[#2E7D32] border border-[#C8E6C9]' :
                                normStatus === 'completed' ? 'bg-[#E0F2FE] text-[#0369A1] border border-[#BAE6FD]' :
                                normStatus === 'rejected' ? 'bg-[#FDF2F2] text-[#9B1C1C] border border-[#F8B4B4]' :
                                normStatus === 'cancelled' ? 'bg-[#F3F4F6] text-[#4B5563] border border-[#E5E7EB]' :
                                'bg-[#FEF3C7] text-[#92400E] border border-[#FDE68A]'
                              }`}>
                                {normStatus === 'confirmed' || normStatus === 'completed' ? (
                                  <CheckCircle2 className="w-3.5 h-3.5" />
                                ) : normStatus === 'rejected' || normStatus === 'cancelled' ? (
                                  <XCircle className="w-3.5 h-3.5" />
                                ) : (
                                  <Clock className="w-3.5 h-3.5" />
                                )}
                                <span>
                                  {normStatus === 'confirmed' ? 'Accepted' :
                                   normStatus === 'completed' ? 'Completed' :
                                   normStatus === 'rejected' ? 'Declined' :
                                   normStatus === 'cancelled' ? 'Cancelled' :
                                   'Pending Review'}
                                </span>
                              </span>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                </div>
              )}
            </div>
          )}
        </div>
      )}



      {/* MODAL: ADD EQUIPMENT */}
      {showAddModal && (
        <div 
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-md animate-in fade-in duration-200 cursor-pointer"
          onClick={handleCloseAddModal}
        >
          <div
            className="bg-[#071F14] border border-[#1E4D34] rounded-3xl max-w-lg w-full p-6 text-[#F1F4D8] space-y-4 shadow-2xl max-h-[92vh] overflow-y-auto cursor-default"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#1E4D34] pb-4">
              <h3 className="font-serif text-xl font-bold">List Agricultural Equipment</h3>
              <button
                type="button"
                onClick={handleCloseAddModal}
                className="w-8 h-8 rounded-full bg-[#102D1E] text-[#D0D9CB] hover:bg-[#16432C] flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {modalError && (
              <div className="p-3 rounded-xl bg-[#2A1211] border border-[#FF9285]/50 text-[#FF9285] text-xs flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 text-[#FF9285]" />
                  <span>{modalError}</span>
                </div>
                <button type="button" onClick={() => setModalError(null)} className="cursor-pointer">
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            {modalSuccess && (
              <div className="p-3 rounded-xl bg-[#0E3520] border border-[#25A957]/50 text-[#82E09B] text-xs flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0 text-[#82E09B]" />
                <span>{modalSuccess}</span>
              </div>
            )}

            <form onSubmit={handleCreateSubmit} className="space-y-3.5">
              <div>
                <label className="block text-xs font-semibold mb-1 text-[#D0D9CB]">Equipment Name & Model</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Sonalika DI 60 Sikander"
                  value={newEquip.name}
                  onChange={(e) => setNewEquip({ ...newEquip, name: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-[#092618] border border-[#1E4D34] text-sm text-[#F1F4D8] focus:border-[#25A957]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1 text-[#D0D9CB]">Category</label>
                  <select
                    value={newEquip.category}
                    onChange={(e) => {
                      const cat = e.target.value;
                      setNewEquip({
                        ...newEquip,
                        category: cat,
                      });
                    }}
                    className="w-full px-3 py-2 rounded-xl bg-[#092618] border border-[#1E4D34] text-sm text-[#F1F4D8]"
                  >
                    <option value="Tractors">Tractors</option>
                    <option value="Harvesters">Harvesters</option>
                    <option value="Water Pumps">Water Pumps</option>
                    <option value="Rotavators">Rotavators</option>
                    <option value="Trailers">Trailers</option>
                    <option value="Seeders">Seeders</option>
                    <option value="Sprayers">Sprayers</option>
                    <option value="Other">Other</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold mb-1 text-[#D0D9CB]">Hourly Rental Rate (₹)</label>
                  <input
                    type="number"
                    required
                    min={100}
                    max={50000}
                    value={newEquip.pricePerHour}
                    onChange={(e) => setNewEquip({ ...newEquip, pricePerHour: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-[#092618] border border-[#1E4D34] text-sm text-[#F1F4D8]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1 text-[#D0D9CB]">Base Village / District</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Ludhiana, Punjab"
                  value={newEquip.location}
                  onChange={(e) => setNewEquip({ ...newEquip, location: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-[#092618] border border-[#1E4D34] text-sm text-[#F1F4D8]"
                />
              </div>

              {/* Equipment Photos Upload */}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-xs font-semibold text-[#D0D9CB]">
                    Equipment Photos <span className="text-[#7FA88B] font-normal">(Optional)</span>
                  </label>
                  <span className="text-[10px] text-[#7FA88B]">JPG, PNG, WEBP up to 5MB</span>
                </div>

                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/jpg"
                  onChange={handleImageSelect}
                  className="hidden"
                />

                {imagePreviewUrl ? (
                  <div className="p-2.5 rounded-2xl bg-[#092618] border border-[#25A957]/50 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <img
                        src={imagePreviewUrl}
                        alt="Equipment preview"
                        className="w-14 h-14 rounded-xl object-cover border border-[#1E4D34] bg-black/40 shrink-0"
                      />
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-[#F1F4D8] truncate">
                          {selectedImageFile?.name || 'Selected Equipment Photo'}
                        </p>
                        <p className="text-[10px] text-[#82E09B]">
                          {(selectedImageFile ? (selectedImageFile.size / 1024).toFixed(0) : '0')} KB • Ready for upload
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className="px-2.5 py-1 rounded-lg bg-[#133F27] hover:bg-[#185333] border border-[#25A957]/40 text-[#82E09B] text-[11px] font-semibold cursor-pointer transition-colors"
                      >
                        Change
                      </button>
                      <button
                        type="button"
                        onClick={handleRemoveImage}
                        className="p-1.5 rounded-lg bg-[#2A1211] hover:bg-[#3D1816] border border-[#FF9285]/30 text-[#FF9285] cursor-pointer transition-colors"
                        title="Remove photo"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ) : (
                  <div
                    onClick={() => fileInputRef.current?.click()}
                    className="p-3.5 rounded-2xl bg-[#092618]/60 hover:bg-[#092618] border-2 border-dashed border-[#1E4D34] hover:border-[#25A957]/70 transition-all cursor-pointer text-center group"
                  >
                    <div className="flex flex-col items-center justify-center gap-1.5">
                      <div className="w-8 h-8 rounded-full bg-[#133F27] text-[#82E09B] flex items-center justify-center group-hover:scale-105 transition-transform">
                        <Upload className="w-4 h-4" />
                      </div>
                      <span className="text-xs font-medium text-[#D0D9CB] group-hover:text-[#F1F4D8]">
                        Click to upload machinery photo
                      </span>
                      <span className="text-[10px] text-[#7FA88B]">
                        Or leave empty to use verified neutral placeholder
                      </span>
                    </div>
                  </div>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1 text-[#D0D9CB]">Brief Operational Description</label>
                <textarea
                  rows={2}
                  placeholder="e.g. 60 HP heavy duty tractor with dual clutch and operator included."
                  value={newEquip.description}
                  onChange={(e) => setNewEquip({ ...newEquip, description: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-[#092618] border border-[#1E4D34] text-sm text-[#F1F4D8]"
                />
              </div>

              <div className="pt-2">
                <button
                  type="submit"
                  disabled={isSubmittingEquip}
                  className="w-full py-3 rounded-full bg-[#134928] hover:bg-[#185A32] disabled:opacity-60 text-white font-bold text-xs border border-[#25A957] transition-colors flex items-center justify-center gap-2 cursor-pointer shadow-md"
                >
                  {isSubmittingEquip ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Publishing Listing to Supabase...</span>
                    </>
                  ) : modalSuccess ? (
                    <>
                      <CheckCircle2 className="w-4 h-4 text-[#82E09B]" />
                      <span>Published Successfully!</span>
                    </>
                  ) : (
                    <span>Publish to Marketplace →</span>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: EDIT EQUIPMENT */}
      {editingEquip && (
        <div 
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-md animate-in fade-in duration-200 cursor-pointer"
          onClick={handleCloseEditModal}
        >
          <div
            className="bg-[#071F14] border border-[#1E4D34] rounded-3xl max-w-lg w-full p-6 text-[#F1F4D8] space-y-4 shadow-2xl max-h-[92vh] overflow-y-auto cursor-default"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#1E4D34] pb-4">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-full bg-[#133F27] border border-[#25A957]/40 text-[#48D47E] flex items-center justify-center shrink-0">
                  <Edit2 className="w-4 h-4 text-[#82E09B]" />
                </div>
                <div>
                  <h3 className="font-serif text-lg sm:text-xl font-bold">Edit Equipment Listing</h3>
                  <p className="text-[11px] text-[#7FA88B]">Update machinery specifications, location, or rental rate</p>
                </div>
              </div>
              <button
                type="button"
                onClick={handleCloseEditModal}
                className="w-8 h-8 rounded-full bg-[#102D1E] text-[#D0D9CB] hover:bg-[#16432C] flex items-center justify-center cursor-pointer transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {editModalError && (
              <div className="p-3 rounded-xl bg-[#2A1211] border border-[#FF9285]/50 text-[#FF9285] text-xs flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 text-[#FF9285]" />
                  <span>{editModalError}</span>
                </div>
                <button type="button" onClick={() => setEditModalError(null)} className="cursor-pointer">
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            {editModalSuccess && (
              <div className="p-3 rounded-xl bg-[#0E3520] border border-[#25A957]/50 text-[#82E09B] text-xs flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0 text-[#82E09B]" />
                <span>{editModalSuccess}</span>
              </div>
            )}

            <form onSubmit={handleEditSubmit} className="space-y-3.5">
              <div>
                <label className="block text-xs font-semibold mb-1 text-[#D0D9CB]">Equipment Name & Model</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Sonalika DI 60 Sikander"
                  value={editForm.name}
                  onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-[#092618] border border-[#1E4D34] text-sm text-[#F1F4D8] focus:border-[#25A957]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1 text-[#D0D9CB]">Category</label>
                  <select
                    value={editForm.category}
                    onChange={(e) => setEditForm({ ...editForm, category: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-[#092618] border border-[#1E4D34] text-sm text-[#F1F4D8]"
                  >
                    <option value="Tractors">Tractors</option>
                    <option value="Harvesters">Harvesters</option>
                    <option value="Water Pumps">Water Pumps</option>
                    <option value="Rotavators">Rotavators</option>
                    <option value="Trailers">Trailers</option>
                    <option value="Seeders">Seeders</option>
                    <option value="Sprayers">Sprayers</option>
                    <option value="Other">Other</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold mb-1 text-[#D0D9CB]">Hourly Rental Rate (₹)</label>
                  <input
                    type="number"
                    required
                    min={100}
                    max={50000}
                    value={editForm.pricePerHour}
                    onChange={(e) => setEditForm({ ...editForm, pricePerHour: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-[#092618] border border-[#1E4D34] text-sm text-[#F1F4D8]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1 text-[#D0D9CB]">Base Village / District</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Ludhiana, Punjab"
                  value={editForm.location}
                  onChange={(e) => setEditForm({ ...editForm, location: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-[#092618] border border-[#1E4D34] text-sm text-[#F1F4D8]"
                />
              </div>

              {/* Equipment Photo: Current Preview & Replacement Upload */}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-xs font-semibold text-[#D0D9CB]">
                    Equipment Photo
                  </label>
                  <span className="text-[10px] text-[#7FA88B]">JPG, PNG, WEBP up to 5MB</span>
                </div>

                <input
                  ref={editFileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/jpg"
                  onChange={handleEditImageSelect}
                  className="hidden"
                />

                {editImagePreviewUrl ? (
                  <div className="p-2.5 rounded-2xl bg-[#092618] border border-[#25A957]/50 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <img
                        src={editImagePreviewUrl}
                        alt="New replacement preview"
                        className="w-14 h-14 rounded-xl object-cover border border-[#25A957] bg-black/40 shrink-0"
                      />
                      <div className="min-w-0">
                        <span className="inline-block px-1.5 py-0.2 rounded bg-[#134928] text-[#82E09B] text-[9.5px] font-bold uppercase tracking-wider mb-0.5">
                          New Photo Selected
                        </span>
                        <p className="text-xs font-semibold text-[#F1F4D8] truncate">
                          {editSelectedImageFile?.name}
                        </p>
                        <p className="text-[10px] text-[#82E09B]">
                          {(editSelectedImageFile ? (editSelectedImageFile.size / 1024).toFixed(0) : '0')} KB • Replaces current photo upon saving
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => editFileInputRef.current?.click()}
                        className="px-2.5 py-1 rounded-lg bg-[#133F27] hover:bg-[#185333] border border-[#25A957]/40 text-[#82E09B] text-[11px] font-semibold cursor-pointer transition-colors"
                      >
                        Change
                      </button>
                      <button
                        type="button"
                        onClick={handleEditRemoveReplacementImage}
                        className="p-1.5 rounded-lg bg-[#2A1211] hover:bg-[#3D1816] border border-[#FF9285]/30 text-[#FF9285] cursor-pointer transition-colors"
                        title="Revert to current photo"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="p-2.5 rounded-2xl bg-[#092618] border border-[#1E4D34] flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <img
                        src={editForm.imageUrl || '/images/equipment-placeholder.svg'}
                        alt="Current equipment photo"
                        onError={(e) => {
                          e.currentTarget.onerror = null;
                          e.currentTarget.src = '/images/equipment-placeholder.svg';
                        }}
                        className="w-14 h-14 rounded-xl object-cover border border-[#1E4D34] bg-black/40 shrink-0"
                      />
                      <div className="min-w-0">
                        <span className="text-[10px] text-[#7FA88B] block font-medium">Current Photo:</span>
                        <p className="text-xs font-semibold text-[#D0D9CB] truncate">
                          {editForm.imageUrl?.startsWith('http')
                            ? 'Uploaded Marketplace Photo'
                            : 'Standard Catalog / Neutral Placeholder'}
                        </p>
                        <p className="text-[10px] text-[#557D61]">Preserved if no replacement is selected</p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => editFileInputRef.current?.click()}
                      className="px-3 py-1.5 rounded-xl bg-[#133F27] hover:bg-[#185333] border border-[#25A957]/40 text-[#82E09B] text-xs font-semibold flex items-center gap-1.5 cursor-pointer shrink-0 transition-colors"
                    >
                      <Upload className="w-3.5 h-3.5" />
                      <span>Replace Photo</span>
                    </button>
                  </div>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1 text-[#D0D9CB]">Brief Operational Description</label>
                <textarea
                  rows={2}
                  placeholder="e.g. 60 HP heavy duty tractor with dual clutch and operator included."
                  value={editForm.description}
                  onChange={(e) => setEditForm({ ...editForm, description: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-[#092618] border border-[#1E4D34] text-sm text-[#F1F4D8]"
                />
              </div>

              {/* Action Buttons: Cancel and Save Changes */}
              <div className="pt-2 flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={handleCloseEditModal}
                  disabled={isSubmittingEdit}
                  className="flex-1 py-2.5 rounded-full bg-[#102D1E] hover:bg-[#16432C] text-[#D0D9CB] font-semibold text-xs border border-[#1E4D34] transition-colors cursor-pointer"
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  disabled={isSubmittingEdit}
                  className="flex-1 py-2.5 rounded-full bg-[#134928] hover:bg-[#185A32] disabled:opacity-60 text-white font-bold text-xs border border-[#25A957] transition-colors flex items-center justify-center gap-2 cursor-pointer shadow-md"
                >
                  {isSubmittingEdit ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>Saving Changes...</span>
                    </>
                  ) : editModalSuccess ? (
                    <>
                      <CheckCircle2 className="w-3.5 h-3.5 text-[#82E09B]" />
                      <span>Changes Saved!</span>
                    </>
                  ) : (
                    <span>Save Changes</span>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Equipment Image Fullscreen Lightbox */}
      {lightboxImage && (
        <ImageLightboxModal
          isOpen={Boolean(lightboxImage)}
          src={lightboxImage.src}
          alt={lightboxImage.alt}
          title={lightboxImage.title}
          onClose={() => setLightboxImage(null)}
        />
      )}

    </div>
  );
}
