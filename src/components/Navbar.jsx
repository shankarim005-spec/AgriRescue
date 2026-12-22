import React, { useState, useRef, useEffect, useCallback } from 'react';
import { 
  Search, 
  Menu, 
  X, 
  User, 
  LogOut, 
  ChevronDown, 
  Shield, 
  ShieldCheck, 
  Sprout, 
  Tractor, 
  Bell, 
  CalendarCheck, 
  CheckCheck, 
  AlertCircle 
} from 'lucide-react';
import { useAuth } from '../context/useAuth';
import { fetchUserNotifications, markNotificationAsRead, markAllNotificationsAsRead } from '../services/notificationService';

export default function Navbar({
  onSearchClick,
  onEmergencyClick,
  activePage = 'Home',
  onNavigate,
  onAuthClick,
  onMyBookingsClick,
}) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [userDropdownOpen, setUserDropdownOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const dropdownRef = useRef(null);
  const notifRef = useRef(null);
  const mobileNotifRef = useRef(null);

  const { user, profile, isAuthenticated, isAdmin: ctxIsAdmin, isPendingOwner: ctxIsPendingOwner, signOut } = useAuth();
  const userId = user?.id;
  const isAdmin = Boolean(ctxIsAdmin || profile?.role === 'admin');

  const isOwnerPending = ctxIsPendingOwner || profile?.owner_verification_status === 'pending' || (
    profile?.role !== 'admin' &&
    profile?.role !== 'equipment_owner' &&
    (user?.user_metadata?.requested_role === 'equipment_owner' || user?.user_metadata?.role === 'equipment_owner') &&
    profile?.owner_verification_status !== 'rejected' &&
    profile?.owner_verification_status !== 'approved'
  );

  const roleLabel = profile?.role === 'admin'
    ? 'Admin'
    : (profile?.role === 'equipment_owner' && profile?.is_verified)
    ? 'Owner'
    : isOwnerPending
    ? 'Owner Pending'
    : 'Farmer';

  const roleBadgeStyle = profile?.role === 'admin'
    ? 'bg-[#3E2468] text-[#D8B4FE]'
    : (profile?.role === 'equipment_owner' && profile?.is_verified)
    ? 'bg-[#2E4A32] text-[#86EFAC]'
    : isOwnerPending
    ? 'bg-[#2E2813] text-[#FCD34D]'
    : 'bg-[#D6E6D2] text-[#24592B]';

  const loadNotifications = useCallback(async () => {
    if (!userId) return;
    try {
      const data = await fetchUserNotifications(userId);
      setNotifications(data || []);
    } catch {
      // Quiet failover
    }
  }, [userId]);

  useEffect(() => {
    if (isAuthenticated && userId) {
      queueMicrotask(loadNotifications);
      const timer = setInterval(loadNotifications, 15000);

      const handleEvents = () => {
        loadNotifications();
      };

      window.addEventListener('agriresq:notification_created', handleEvents);
      window.addEventListener('agriresq:notification_updated', handleEvents);
      window.addEventListener('agriresq:booking_created', handleEvents);
      window.addEventListener('agriresq:booking_updated', handleEvents);

      return () => {
        clearInterval(timer);
        window.removeEventListener('agriresq:notification_created', handleEvents);
        window.removeEventListener('agriresq:notification_updated', handleEvents);
        window.removeEventListener('agriresq:booking_created', handleEvents);
        window.removeEventListener('agriresq:booking_updated', handleEvents);
      };
    } else {
      queueMicrotask(() => setNotifications([]));
    }
  }, [isAuthenticated, userId, loadNotifications]);

  const unreadCount = notifications.filter((n) => !n.is_read).length;

  // Close dropdowns on outside click
  useEffect(() => {
    function handleClickOutside(event) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setUserDropdownOpen(false);
      }
      if (
        notifRef.current && !notifRef.current.contains(event.target) &&
        (!mobileNotifRef.current || !mobileNotifRef.current.contains(event.target))
      ) {
        setNotifOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleMarkAllRead = async () => {
    if (user?.id) {
      await markAllNotificationsAsRead(user.id);
      await loadNotifications();
    }
  };

  const handleNotificationClick = async (notif) => {
    if (!notif.is_read) {
      await markNotificationAsRead(notif.id);
      await loadNotifications();
    }
    setNotifOpen(false);
    if (notif.reference_type === 'booking' || notif.type === 'booking') {
      window.dispatchEvent(new CustomEvent('agriresq:my_bookings_tab', { detail: { view: 'bookings' } }));
      onMyBookingsClick?.();
    } else if (notif.reference_type === 'emergency' || notif.type === 'emergency') {
      if (isAdmin) {
        try {
          sessionStorage.setItem('agriresq_owner_portal_tab', 'admin_queue');
        } catch {
          // Quiet failover
        }
        window.dispatchEvent(new CustomEvent('agriresq:owner_portal_tab', { detail: { tab: 'admin_queue' } }));
        onNavigate?.('Owner Portal', '#owner-portal');
      } else {
        window.dispatchEvent(new CustomEvent('agriresq:my_bookings_tab', { detail: { view: 'emergency' } }));
        onMyBookingsClick?.();
      }
    } else if (notif.reference_type === 'owner_verification' || notif.type === 'verification') {
      if (isAdmin) {
        try {
          sessionStorage.setItem('agriresq_owner_portal_tab', 'admin_queue');
        } catch {
          // Quiet failover
        }
        window.dispatchEvent(new CustomEvent('agriresq:owner_portal_tab', { detail: { tab: 'admin_queue' } }));
      }
      onNavigate?.('Owner Portal', '#owner-portal');
    }
  };

  const renderNotificationDropdownContent = () => (
    <>
      <div className="flex items-center justify-between border-b border-[#1E4D34] pb-2.5 mb-2 px-1">
        <div className="flex items-center gap-1.5">
          <Bell className="w-4 h-4 text-[#82E09B]" />
          <span className="font-semibold text-xs tracking-tight text-[#F1F4D8]">Notifications</span>
          {unreadCount > 0 && (
            <span className="px-1.5 py-0.2 rounded-full bg-[#D34533] text-[9.5px] font-bold text-white shadow-2xs">
              {unreadCount} new
            </span>
          )}
        </div>
        {unreadCount > 0 && (
          <button
            onClick={handleMarkAllRead}
            className="text-[11px] font-medium text-[#82E09B] hover:text-[#A8F0BA] flex items-center gap-1 transition-colors cursor-pointer"
          >
            <CheckCheck className="w-3 h-3" />
            <span>Mark all read</span>
          </button>
        )}
      </div>

      <div className="max-h-72 overflow-y-auto space-y-1.5 pr-1 divide-y divide-[#163825]/60">
        {notifications.length === 0 ? (
          <div className="py-6 text-center text-xs text-[#7FA88B]">
            <p>No notifications yet.</p>
            <p className="text-[10px] text-[#557D61] mt-1">Updates on your bookings and owner requests will appear here.</p>
          </div>
        ) : (
          notifications.map((notif) => {
            const isBooking = notif.type === 'booking' || notif.reference_type === 'booking';
            const isVerification = notif.type === 'verification' || notif.reference_type === 'owner_verification';
            const isEmergency = notif.type === 'emergency' || notif.reference_type === 'emergency';

            const Icon = isBooking ? CalendarCheck : isVerification ? ShieldCheck : isEmergency ? AlertCircle : Bell;
            const iconColor = isBooking ? 'text-[#82E09B]' : isVerification ? 'text-[#FCD34D]' : isEmergency ? 'text-[#FF6550]' : 'text-[#82E09B]';

            return (
              <div
                key={notif.id}
                onClick={() => handleNotificationClick(notif)}
                className={`pt-2.5 pb-2 px-2.5 rounded-xl text-left transition-colors cursor-pointer border ${
                  notif.is_read
                    ? 'border-transparent opacity-70 hover:opacity-100 hover:bg-[#0E3520]'
                    : 'bg-[#0E3520]/80 border-[#25A957]/40 hover:bg-[#124429]'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <Icon className={`w-3.5 h-3.5 shrink-0 ${iconColor}`} />
                    <span className="font-semibold text-xs text-[#F1F4D8] leading-tight truncate">
                      {notif.title}
                    </span>
                  </div>
                  {!notif.is_read && (
                    <span className="w-2 h-2 rounded-full bg-[#82E09B] shrink-0 mt-0.5 shadow-[0_0_6px_#82E09B]" />
                  )}
                </div>
                <p className="text-[11px] text-[#A6C4AE] mt-1 leading-snug">
                  {notif.message}
                </p>
                <div className="flex items-center justify-between text-[9.5px] text-[#5A7E64] mt-1.5">
                  <span>
                    {new Date(notif.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', month: 'short', day: 'numeric' })}
                  </span>
                  {(isBooking || isVerification) && (
                    <span className="text-[9.5px] text-[#82E09B] hover:underline">
                      {isBooking ? 'View Booking →' : 'View Portal →'}
                    </span>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>
    </>
  );

  const navLinks = [
    { name: 'Home', href: '#home' },
    { name: 'Farmer Hub', href: '#farmer-hub' },
    { name: 'AI Smart Match', href: '#smart-match' },
    { name: 'Owner Portal', href: '#owner-portal' },
    { name: 'About Us', href: '#about-us' },
  ];

  const handleNavClick = (name, href) => {
    setMobileMenuOpen(false);

    if (onNavigate) {
      onNavigate(name, href);
    } else {
      const element = document.querySelector(href);

      if (element) {
        element.scrollIntoView({ behavior: 'smooth' });
      }
    }
  };

  const handleLoginClick = () => {
    if (onAuthClick) {
      onAuthClick('signin');
    }
  };

  const handleSignOutClick = async () => {
    setUserDropdownOpen(false);
    setMobileMenuOpen(false);
    await signOut();
  };

  return (
    <header className="sticky top-3 z-50 mx-auto w-full max-w-[1600px] px-2 sm:px-4 xl:px-6 2xl:px-8">
      <div className="flex items-center justify-between gap-2 sm:gap-3 rounded-full border border-[#E2E8D8] bg-white/85 px-2.5 sm:px-4 xl:px-5 py-2 sm:py-2.5 shadow-[0_4px_20px_rgba(0,0,0,0.04)] backdrop-blur-md">

        {/* Logo */}
        <a
          href="#home"
          onClick={(e) => {
            e.preventDefault();
            handleNavClick('Home', '#home');
          }}
          className="group flex shrink-0 items-center gap-2 sm:gap-2.5"
        >
          <img
            src="/images/agriresq-logo.png"
            alt="AgriResQ Symbol"
            className="h-9 w-auto object-contain shrink-0 drop-shadow-xs transition-transform duration-300 group-hover:scale-105 sm:h-10 xl:h-11"
          />

          <div className="flex flex-col justify-center">
            <span className="whitespace-nowrap font-serif text-lg sm:text-xl xl:text-2xl font-bold leading-none tracking-tight text-[#1C3B2B] transition-colors duration-300">
              AgriResQ
            </span>

            <span className="mt-0.5 sm:mt-1 whitespace-nowrap text-[8px] sm:text-[8.5px] xl:text-[9.5px] font-semibold uppercase tracking-wider text-[#5A7360]">
              NO FARMER LEFT WAITING
            </span>
          </div>
        </a>

        {/* Desktop Navigation */}
        <nav className="hidden min-w-0 flex-1 items-center justify-center gap-1 xl:gap-1.5 lg:flex px-1 xl:px-2">
          {navLinks.map((link) => {
            const isActive = activePage === link.name;

            return (
              <a
                key={link.name}
                href={link.href}
                onClick={(e) => {
                  e.preventDefault();
                  handleNavClick(link.name, link.href);
                }}
                className={`relative flex shrink-0 items-center justify-center
                  whitespace-nowrap rounded-full px-2.5 xl:px-3.5 py-1.5 text-xs xl:text-sm transition-all duration-200
                  ${
                    isActive
                      ? 'bg-[#E2E9DC] text-[#1C3B2B] font-semibold shadow-xs border-b-2 border-[#2D5A27]'
                      : 'text-[#4D5E53] hover:text-[#1C3B2B] hover:bg-[#EEF3E6]/70 border-b-2 border-transparent font-medium'
                  }`}
              >
                <span>{link.name}</span>
              </a>
            );
          })}
        </nav>

        {/* Desktop Actions */}
        <div className="hidden shrink-0 items-center gap-1.5 xl:gap-2 2xl:gap-3 lg:flex">

          {/* Emergency SOS */}
          <button
            onClick={onEmergencyClick}
            className="flex items-center gap-1.5 whitespace-nowrap rounded-full border border-[#F5C7C0] bg-[#FCE8E5] px-2.5 xl:px-3.5 py-1.5 xl:py-2 text-xs font-semibold text-[#B04C3D] transition-all duration-200 hover:bg-[#FAD9D5] 2xl:gap-2 2xl:px-4 2xl:text-sm cursor-pointer shadow-xs"
          >
            <span className="h-2 w-2 animate-pulse rounded-full bg-[#D34533] shrink-0" />
            <span className="hidden xl:inline">Emergency </span>SOS
          </button>

          {/* Search Button */}
          <button
            onClick={onSearchClick}
            aria-label="Search equipment with Tamil voice assistant"
            title="தமிழ் குரல் தேடல் & உதவி / Tamil Voice Search"
            className="flex h-9 w-9 xl:h-10 xl:w-10 shrink-0 items-center justify-center rounded-full border border-[#E0E6D8] bg-[#F0F4E8] text-[#3D5242] transition-all duration-200 hover:bg-[#E5ECE0] hover:text-[#1C3B2B] cursor-pointer shadow-xs"
          >
            <Search className="h-4 w-4" />
          </button>

          {/* Notifications Bell (Desktop) */}
          {isAuthenticated && (
            <div className="relative" ref={notifRef}>
              <button
                onClick={() => setNotifOpen(!notifOpen)}
                aria-label="Notifications"
                className="relative flex h-9 w-9 xl:h-10 xl:w-10 shrink-0 items-center justify-center rounded-full border border-[#E0E6D8] bg-[#F0F4E8] text-[#3D5242] transition-all duration-200 hover:bg-[#E5ECE0] hover:text-[#1C3B2B] cursor-pointer shadow-xs"
              >
                <Bell className="h-4 w-4" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#D34533] px-1 text-[9px] font-bold text-white shadow-xs animate-pulse">
                    {unreadCount > 9 ? '9+' : unreadCount}
                  </span>
                )}
              </button>

              {/* Notifications Dropdown */}
              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 sm:w-88 rounded-2xl border border-[#1E4D34] bg-[#071F14] p-3 text-[#F1F4D8] shadow-[0_15px_40px_rgba(0,0,0,0.6)] backdrop-blur-xl animate-in fade-in slide-in-from-top-2 duration-150 z-50">
                  {renderNotificationDropdownContent()}
                </div>
              )}
            </div>
          )}

          {/* Auth State: User Menu or Login Button */}
          {isAuthenticated ? (
            <div className="relative" ref={dropdownRef}>
              <button
                onClick={() => setUserDropdownOpen(!userDropdownOpen)}
                className="flex shrink-0 items-center gap-1.5 xl:gap-2 rounded-full border border-[#D5DFCC] bg-[#F0F5EB] hover:bg-[#E5ECE0] px-2.5 xl:px-3 py-1.5 text-xs xl:text-sm font-semibold text-[#1C3B2B] transition-all cursor-pointer shadow-xs"
                aria-expanded={userDropdownOpen}
              >
                <div className="w-6 h-6 rounded-full bg-[#134928] text-[#F1F4D8] flex items-center justify-center text-xs font-bold shrink-0">
                  {(profile?.full_name || user?.user_metadata?.full_name || user?.email || 'U')[0].toUpperCase()}
                </div>
                <span className="max-w-[70px] sm:max-w-[90px] xl:max-w-[115px] truncate font-medium">
                  {(profile?.full_name || user?.user_metadata?.full_name || user?.email)?.split(' ')[0]}
                </span>
                <span className={`whitespace-nowrap shrink-0 px-2 py-0.5 rounded-full text-[9px] xl:text-[10px] font-bold uppercase tracking-wider ${roleBadgeStyle}`}>
                  {roleLabel}
                </span>
                <ChevronDown className={`w-3.5 h-3.5 text-[#5A7360] shrink-0 transition-transform ${userDropdownOpen ? 'rotate-180' : ''}`} />
              </button>

              {/* User Details Dropdown */}
              {userDropdownOpen && (
                <div className="absolute right-0 mt-2 w-72 rounded-2xl border border-[#1E4D34] bg-[#071F14] p-4 text-[#F1F4D8] shadow-[0_15px_40px_rgba(0,0,0,0.6)] backdrop-blur-xl animate-in fade-in slide-in-from-top-2 duration-150 z-50">
                  {/* User Profile Header */}
                  <div className="border-b border-[#1E4D34] pb-3 mb-3">
                    <div className="flex items-center gap-2.5">
                      <div className="w-9 h-9 rounded-full bg-[#134928] border border-[#25A957] text-[#48D47E] flex items-center justify-center font-bold text-sm shrink-0">
                        {(profile?.full_name || user?.user_metadata?.full_name || user?.email || 'U')[0].toUpperCase()}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="font-semibold text-sm truncate text-[#F1F4D8]">
                          {profile?.full_name || user?.user_metadata?.full_name || 'AgriResQ Member'}
                        </p>
                        <p className="text-xs text-[#7FA88B] truncate">{user?.email}</p>
                      </div>
                    </div>

                    <div className="mt-2.5 flex flex-wrap gap-1.5">
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#133F27] border border-[#25A957]/40 text-[#48D47E] text-[10px] font-semibold">
                        {profile?.role === 'equipment_owner' || isOwnerPending ? (
                          <Tractor className="w-3 h-3 text-[#F5C270]" />
                        ) : (
                          <Sprout className="w-3 h-3" />
                        )}
                        <span>
                          Role: {profile?.role === 'equipment_owner' && profile?.is_verified
                            ? 'Equipment Owner'
                            : profile?.role === 'admin'
                            ? 'Admin'
                            : isOwnerPending
                            ? 'Farmer (Owner Pending)'
                            : 'Farmer'}
                        </span>
                      </span>

                      {profile?.is_verified ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#133F27] border border-[#25A957]/40 text-[#48D47E] text-[10px] font-semibold">
                          <ShieldCheck className="w-3 h-3" />
                          <span>Verified</span>
                        </span>
                      ) : isOwnerPending ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#2D2115] border border-[#8C6228]/40 text-[#F5C270] text-[10px] font-semibold">
                          <span>Owner Verification: Pending</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#133F27] border border-[#25A957]/40 text-[#48D47E] text-[10px] font-semibold">
                          <span>Standard Farmer</span>
                        </span>
                      )}
                    </div>

                    {isOwnerPending && (
                      <div className="mt-2.5 p-2 rounded-xl bg-[#1D2517] border border-[#3E5C35] text-[10.5px] text-[#C4DEC8] leading-tight">
                        <span className="font-semibold text-[#F5C270] block mb-0.5">Owner Review Pending</span>
                        <span>Your equipment owner application is awaiting admin verification. You have active farmer privileges in the meantime.</span>
                      </div>
                    )}

                    {(profile?.location || user?.user_metadata?.location) && (
                      <p className="text-[11px] text-[#A6C4AE] mt-2">
                        📍 {profile?.location || user?.user_metadata?.location}
                      </p>
                    )}
                  </div>

                  {/* Actions */}
                  <div className="space-y-1">
                    <button
                      onClick={() => {
                        setUserDropdownOpen(false);
                        handleNavClick('Farmer Hub', '#farmer-hub');
                      }}
                      className="w-full text-left px-3 py-2 rounded-xl text-xs font-semibold text-[#D0D9CB] hover:bg-[#0E3520] hover:text-[#F1F4D8] transition-colors cursor-pointer flex items-center gap-2"
                    >
                      <Sprout className="w-3.5 h-3.5 text-[#82E09B]" />
                      <span>Farmer Hub & Equipment Catalog</span>
                    </button>

                    <button
                      onClick={() => {
                        setUserDropdownOpen(false);
                        onMyBookingsClick?.();
                      }}
                      className="w-full text-left px-3 py-2 rounded-xl text-xs font-semibold text-[#D0D9CB] hover:bg-[#0E3520] hover:text-[#F1F4D8] transition-colors cursor-pointer flex items-center gap-2"
                    >
                      <CalendarCheck className="w-3.5 h-3.5 text-[#82E09B]" />
                      <span>My Bookings</span>
                    </button>

                    <button
                      onClick={() => {
                        setUserDropdownOpen(false);
                        try {
                          sessionStorage.setItem('agriresq_owner_portal_tab', 'fleet');
                        } catch {
                          // Quiet failover
                        }
                        window.dispatchEvent(new CustomEvent('agriresq:owner_portal_tab', { detail: { tab: 'fleet' } }));
                        handleNavClick('Owner Portal', '#owner-portal');
                      }}
                      className="w-full text-left px-3 py-2 rounded-xl text-xs font-semibold text-[#D0D9CB] hover:bg-[#0E3520] hover:text-[#F1F4D8] transition-colors cursor-pointer flex items-center gap-2"
                    >
                      <Tractor className="w-3.5 h-3.5 text-[#F5C270]" />
                      <span>Owner Portal & Fleet</span>
                    </button>

                    {isAdmin && (
                      <button
                        onClick={() => {
                          setUserDropdownOpen(false);
                          try {
                            sessionStorage.setItem('agriresq_owner_portal_tab', 'admin_queue');
                          } catch {
                            // Quiet failover
                          }
                          window.dispatchEvent(new CustomEvent('agriresq:owner_portal_tab', { detail: { tab: 'admin_queue' } }));
                          handleNavClick('Owner Portal', '#owner-portal');
                        }}
                        className="w-full text-left px-3 py-2 rounded-xl text-xs font-semibold text-[#D8B4FE] hover:bg-[#25143D] hover:text-[#F3E8FF] transition-colors cursor-pointer flex items-center gap-2"
                      >
                        <Shield className="w-3.5 h-3.5 text-[#C084FC]" />
                        <span>Admin Portal</span>
                      </button>
                    )}

                    <button
                      onClick={handleSignOutClick}
                      className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold text-[#FF9285] hover:bg-[#2A1211] transition-colors cursor-pointer mt-1 pt-2 border-t border-[#1E4D34]/80"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      <span>Sign Out</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <button
              onClick={handleLoginClick}
              className="flex shrink-0 items-center gap-1.5 whitespace-nowrap px-2.5 py-2 text-xs lg:text-sm font-semibold text-[#3D5242] transition-colors hover:text-[#1C3B2B] rounded-full hover:bg-[#EEF3E6]/70 cursor-pointer"
            >
              <User className="h-4 w-4 text-[#5A7360]" />
              Login / Sign Up
            </button>
          )}
        </div>

        {/* Mobile / Tablet Actions */}
        <div className="flex shrink-0 items-center gap-2 lg:hidden">
          {isAuthenticated && (
            <div className="relative" ref={mobileNotifRef}>
              <button
                onClick={() => setNotifOpen(!notifOpen)}
                aria-label="Notifications"
                className="relative flex h-10 w-10 items-center justify-center rounded-full border border-[#E0E6D8] bg-[#F0F4E8] text-[#3D5242] transition-colors hover:bg-[#E5ECE0] cursor-pointer shadow-xs"
              >
                <Bell className="h-4 w-4" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#D34533] px-1 text-[9px] font-bold text-white shadow-xs animate-pulse">
                    {unreadCount > 9 ? '9+' : unreadCount}
                  </span>
                )}
              </button>

              {/* Mobile Notifications Dropdown */}
              {notifOpen && (
                <div className="absolute right-0 mt-2 w-76 sm:w-84 rounded-2xl border border-[#1E4D34] bg-[#071F14] p-3 text-[#F1F4D8] shadow-[0_15px_40px_rgba(0,0,0,0.8)] backdrop-blur-xl animate-in fade-in slide-in-from-top-2 duration-150 z-50">
                  {renderNotificationDropdownContent()}
                </div>
              )}
            </div>
          )}

          <button
            onClick={onSearchClick}
            aria-label="Search equipment with Tamil voice assistant"
            title="தமிழ் குரல் தேடல் & உதவி / Tamil Voice Search"
            className="flex h-10 w-10 items-center justify-center rounded-full border border-[#E0E6D8] bg-[#F0F4E8] text-[#3D5242] transition-colors hover:bg-[#E5ECE0]"
          >
            <Search className="h-4 w-4" />
          </button>

          <button
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            aria-label="Toggle menu"
            aria-expanded={mobileMenuOpen}
            className="flex h-10 w-10 items-center justify-center rounded-full border border-[#E0E6D8] bg-[#F0F4E8] text-[#3D5242]"
          >
            {mobileMenuOpen ? (
              <X className="h-5 w-5" />
            ) : (
              <Menu className="h-5 w-5" />
            )}
          </button>
        </div>
      </div>

      {/* Mobile / Tablet Menu */}
      {mobileMenuOpen && (
        <div className="mt-3 rounded-3xl border border-[#E2E8D8] bg-white/95 p-5 shadow-xl backdrop-blur-xl animate-in fade-in slide-in-from-top-2 duration-200 lg:hidden">
          <nav className="flex flex-col gap-2">
            {navLinks.map((link) => (
              <a
                key={link.name}
                href={link.href}
                onClick={(e) => {
                  e.preventDefault();
                  handleNavClick(link.name, link.href);
                }}
                className={`rounded-2xl px-4 py-3 text-sm font-medium transition-colors ${
                  activePage === link.name
                    ? 'bg-[#E2E9DC] font-bold text-[#1C3B2B]'
                    : 'text-[#4D5E53] hover:bg-[#EEF3E6] hover:text-[#1C3B2B]'
                }`}
              >
                {link.name}
              </a>
            ))}
          </nav>

          <div className="mt-4 flex flex-col gap-3 border-t border-[#E2E8D8] pt-4">

            {/* Mobile Emergency SOS */}
            <button
              onClick={() => {
                setMobileMenuOpen(false);
                onEmergencyClick?.();
              }}
              className="flex items-center justify-center gap-2 rounded-full border border-[#F5C7C0] bg-[#FCE8E5] py-3 text-sm font-semibold text-[#B04C3D] transition-colors hover:bg-[#FAD9D5]"
            >
              <span className="h-2 w-2 animate-pulse rounded-full bg-[#D34533]" />
              Emergency SOS
            </button>

            {/* Mobile Auth State */}
            {isAuthenticated ? (
              <div className="rounded-2xl border border-[#C5D5BE] bg-[#F0F5EB] p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="min-w-0">
                    <p className="font-bold text-sm text-[#1C3B2B] truncate">
                      {profile?.full_name || user?.user_metadata?.full_name || 'AgriResQ Member'}
                    </p>
                    <p className="text-xs text-[#5A7360] truncate">{user?.email}</p>
                  </div>
                  <span className={`whitespace-nowrap shrink-0 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${roleBadgeStyle}`}>
                    {roleLabel}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2 pt-1">
                  <button
                    onClick={() => {
                      setMobileMenuOpen(false);
                      onMyBookingsClick?.();
                    }}
                    className="flex items-center justify-center gap-1.5 rounded-xl border border-[#C5D5BE] bg-white py-2 text-xs font-semibold text-[#1C3B2B]"
                  >
                    <CalendarCheck className="w-3.5 h-3.5 text-[#2D5A27]" />
                    <span>My Bookings</span>
                  </button>

                  <button
                    onClick={() => {
                      setMobileMenuOpen(false);
                      try {
                        sessionStorage.setItem('agriresq_owner_portal_tab', 'fleet');
                      } catch {
                        // Quiet failover
                      }
                      window.dispatchEvent(new CustomEvent('agriresq:owner_portal_tab', { detail: { tab: 'fleet' } }));
                      handleNavClick('Owner Portal', '#owner-portal');
                    }}
                    className="flex items-center justify-center gap-1.5 rounded-xl border border-[#C5D5BE] bg-white py-2 text-xs font-semibold text-[#1C3B2B]"
                  >
                    <Tractor className="w-3.5 h-3.5 text-[#2D5A27]" />
                    <span>Owner Portal</span>
                  </button>
                </div>

                {isAdmin && (
                  <button
                    onClick={() => {
                      setMobileMenuOpen(false);
                      try {
                        sessionStorage.setItem('agriresq_owner_portal_tab', 'admin_queue');
                      } catch {
                        // Quiet failover
                      }
                      window.dispatchEvent(new CustomEvent('agriresq:owner_portal_tab', { detail: { tab: 'admin_queue' } }));
                      handleNavClick('Owner Portal', '#owner-portal');
                    }}
                    className="w-full flex items-center justify-center gap-1.5 rounded-xl border border-[#D8B4FE] bg-[#3E2468] py-2 text-xs font-semibold text-[#F3E8FF] shadow-xs cursor-pointer"
                  >
                    <Shield className="w-3.5 h-3.5 text-[#D8B4FE]" />
                    <span>Admin Portal</span>
                  </button>
                )}

                <button
                  onClick={handleSignOutClick}
                  className="w-full flex items-center justify-center gap-2 rounded-full border border-[#F5C7C0] bg-[#FCE8E5] py-2.5 text-xs font-semibold text-[#B04C3D] hover:bg-[#FAD9D5] transition-colors"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Sign Out</span>
                </button>
              </div>
            ) : (
              <button
                onClick={() => {
                  setMobileMenuOpen(false);
                  handleLoginClick();
                }}
                className="rounded-full border border-[#E0E6D8] bg-[#F0F4E8] py-3 text-sm font-semibold text-[#3D5242] transition-colors hover:text-[#1C3B2B]"
              >
                Login / Sign Up
              </button>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
