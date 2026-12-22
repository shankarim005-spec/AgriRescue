import React, { useState, useEffect, useLayoutEffect, useRef, useCallback } from 'react';
import Navbar from './components/Navbar';
import Hero from './components/Hero';
import EquipmentSearchBar from './components/EquipmentSearchBar';
import WelcomeSection from './components/WelcomeSection';
import HowItWorks from './components/HowItWorks';
import FeaturedEquipment from './components/FeaturedEquipment';
import AiSmartMatch from './components/AiSmartMatch';
import EmergencyRescue from './components/EmergencyRescue';
import Footer from './components/Footer';
import EquipmentDetailsModal from './components/EquipmentDetailsModal';
import EmergencyModal from './components/EmergencyModal';
import PartnerModal from './components/PartnerModal';
import AuthModal from './components/AuthModal';
import MyBookingsModal from './components/MyBookingsModal';
import OwnerPortal from './components/OwnerPortal';
import FarmerHubPage from './pages/FarmerHubPage';
import TamilVoiceSearchModal from './components/TamilVoiceSearchModal';

const getInitialNav = () => {
  if (typeof window === 'undefined') return 'Home';
  const hash = window.location.hash;
  if (hash === '#farmer-hub') return 'Farmer Hub';
  if (hash === '#smart-match') return 'AI Smart Match';
  if (hash === '#owner-portal') return 'Owner Portal';
  if (hash === '#about-us') return 'About Us';
  return 'Home';
};

const getInitialScrollTarget = () => {
  if (typeof window === 'undefined') return null;
  const hash = window.location.hash;
  if (hash === '#smart-match') return 'smart-match';
  if (hash === '#about-us') return 'about-us';
  return null;
};

export default function App() {
  const [activeNav, setActiveNav] = useState(getInitialNav);
  const [selectedEquipment, setSelectedEquipment] = useState(null);
  const [equipmentBookingPref, setEquipmentBookingPref] = useState(null);
  const [isVoiceSearchOpen, setIsVoiceSearchOpen] = useState(false);
  const [isEmergencyModalOpen, setIsEmergencyModalOpen] = useState(false);
  const [isPartnerModalOpen, setIsPartnerModalOpen] = useState(false);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [isMyBookingsModalOpen, setIsMyBookingsModalOpen] = useState(false);
  const [authModalMode, setAuthModalMode] = useState('signin');
  const [searchFilter, setSearchFilter] = useState(null);
  const [toastMessage, setToastMessage] = useState(null);

  const isNavigatingRef = useRef(false);
  const navLockTimeoutRef = useRef(null);
  const pendingScrollIdRef = useRef(getInitialScrollTarget());
  const activeNavRef = useRef(activeNav);
  const prevViewRef = useRef(activeNav);

  useEffect(() => {
    activeNavRef.current = activeNav;
  }, [activeNav]);

  useEffect(() => {
    return () => {
      if (navLockTimeoutRef.current) {
        clearTimeout(navLockTimeoutRef.current);
      }
    };
  }, []);

  // Helper to scroll directly to a section with sticky navbar headroom
  const scrollToTarget = useCallback((id, smooth = false) => {
    if (!id || id === 'home') {
      window.scrollTo({ top: 0, left: 0, behavior: smooth ? 'smooth' : 'auto' });
      document.documentElement.scrollTop = 0;
      document.body.scrollTop = 0;
      return;
    }
    const el = document.getElementById(id);
    if (!el) return;

    const navbar = document.querySelector('header');
    const navHeight = navbar ? navbar.getBoundingClientRect().height : 72;
    // Account for sticky header height plus generous headroom so heading and pill badge are never clipped
    const headerOffset = Math.round(navHeight + 36);
    const elementTop = el.getBoundingClientRect().top + window.scrollY;
    const targetY = Math.max(0, Math.round(elementTop - headerOffset));

    window.scrollTo({
      top: targetY,
      left: 0,
      behavior: smooth ? 'smooth' : 'auto'
    });
  }, []);

  // Main navigation coordinator
  const handleNavigation = useCallback((name, href, shouldPushState = true) => {
    const targetId = href ? href.replace('#', '') : '';

    // Update browser URL hash if user initiated action
    if (shouldPushState && href && window.location.hash !== href) {
      window.history.pushState(null, '', href);
    }

    // Lock scroll-spy to prevent competing scroll handler interference
    isNavigatingRef.current = true;
    if (navLockTimeoutRef.current) clearTimeout(navLockTimeoutRef.current);
    navLockTimeoutRef.current = setTimeout(() => {
      isNavigatingRef.current = false;
    }, 250);

    const prevNav = activeNavRef.current;
    activeNavRef.current = name;
    setActiveNav(name);

    if (name === 'Home') {
      if (prevNav === 'Farmer Hub' || prevNav === 'Owner Portal') {
        window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
        document.documentElement.scrollTop = 0;
        document.body.scrollTop = 0;
      } else {
        scrollToTarget('home', false);
      }
    } else if (name === 'Farmer Hub' || name === 'Owner Portal') {
      window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
      document.documentElement.scrollTop = 0;
      document.body.scrollTop = 0;
    } else {
      // Direct section navigation: AI Smart Match, About Us, etc.
      if (prevNav === 'Farmer Hub' || prevNav === 'Owner Portal') {
        // Reset scroll position to top synchronously so <main> never displays unrelated middle content
        window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
        document.documentElement.scrollTop = 0;
        document.body.scrollTop = 0;
        pendingScrollIdRef.current = targetId;
      } else {
        scrollToTarget(targetId, false);
      }
    }
  }, [scrollToTarget]);

  // Clean scroll restoration when transitioning between major views
  useEffect(() => {
    const prev = prevViewRef.current;
    prevViewRef.current = activeNav;
    const isFromDedicated = prev === 'Farmer Hub' || prev === 'Owner Portal';
    const isToDedicated = activeNav === 'Farmer Hub' || activeNav === 'Owner Portal';

    if (activeNav === 'Home' && !pendingScrollIdRef.current) {
      if (isFromDedicated) {
        window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
        document.documentElement.scrollTop = 0;
        document.body.scrollTop = 0;
      }
    } else if (activeNav === 'Farmer Hub' || activeNav === 'Owner Portal') {
      if (isToDedicated) {
        window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
        document.documentElement.scrollTop = 0;
        document.body.scrollTop = 0;
      }
    }
  }, [activeNav]);

  // Position pending target section synchronously before paint when Landing Page mounts from Farmer Hub or Owner Portal
  useLayoutEffect(() => {
    if (activeNav !== 'Farmer Hub' && activeNav !== 'Owner Portal' && pendingScrollIdRef.current) {
      const targetId = pendingScrollIdRef.current;
      pendingScrollIdRef.current = null;

      const alignTarget = () => {
        scrollToTarget(targetId, false);
      };

      alignTarget();
      const t1 = setTimeout(alignTarget, 50);

      return () => {
        clearTimeout(t1);
      };
    }
  }, [activeNav, scrollToTarget]);

  // Handle URL hash changes (browser back/forward button & direct URL access)
  useEffect(() => {
    const syncWithHash = () => {
      const hash = window.location.hash;

      if (hash === '#farmer-hub') {
        handleNavigation('Farmer Hub', '#farmer-hub', false);
      } else if (hash === '#owner-portal') {
        handleNavigation('Owner Portal', '#owner-portal', false);
      } else if (hash === '#smart-match') {
        handleNavigation('AI Smart Match', '#smart-match', false);
      } else if (hash === '#about-us') {
        handleNavigation('About Us', '#about-us', false);
      } else if (hash === '#home' || hash === '') {
        handleNavigation('Home', '#home', false);
      }
    };

    window.addEventListener('popstate', syncWithHash);
    window.addEventListener('hashchange', syncWithHash);
    return () => {
      window.removeEventListener('popstate', syncWithHash);
      window.removeEventListener('hashchange', syncWithHash);
    };
  }, [handleNavigation]);

  // Update active navbar item as user naturally scrolls on Landing Page
  useEffect(() => {
    // User manual scroll interaction explicitly releases programmatic navigation lock
    const handleUserInteraction = () => {
      isNavigatingRef.current = false;
      if (navLockTimeoutRef.current) {
        clearTimeout(navLockTimeoutRef.current);
      }
    };

    window.addEventListener('wheel', handleUserInteraction, { passive: true });
    window.addEventListener('touchmove', handleUserInteraction, { passive: true });

    // Farmer Hub & Owner Portal are dedicated views; do not run Landing Page section scroll tracking
    if (activeNav === 'Farmer Hub' || activeNav === 'Owner Portal') {
      return () => {
        window.removeEventListener('wheel', handleUserInteraction);
        window.removeEventListener('touchmove', handleUserInteraction);
      };
    }

    const sections = [
      { id: 'smart-match', name: 'AI Smart Match' },
      { id: 'about-us', name: 'About Us' },
      { id: 'home', name: 'Home' },
    ];

    const handleScroll = () => {
      if (activeNavRef.current === 'Farmer Hub' || activeNavRef.current === 'Owner Portal') return;
      if (isNavigatingRef.current) return;

      if (window.scrollY < 120) {
        setActiveNav('Home');
        return;
      }

      for (const section of sections) {
        const el = document.getElementById(section.id);
        if (el) {
          const rect = el.getBoundingClientRect();
          if (rect.top <= 160 && rect.bottom > 120) {
            setActiveNav(section.name);
            break;
          }
        }
      }
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', handleScroll);
      window.removeEventListener('wheel', handleUserInteraction);
      window.removeEventListener('touchmove', handleUserInteraction);
    };
  }, [activeNav]);

  const showToast = (msg) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  };



  const handleSearchFilter = (filter) => {
    setSearchFilter(filter);
    const dateText = filter.displayDate || filter.date;
    showToast(`Filtering for ${filter.equipmentType} in ${filter.location} (${dateText})`);
  };

  const handleFindEquipment = () => {
    handleNavigation('Farmer Hub', '#farmer-hub');
  };

  const handleFindAlternatives = (altData) => {
    showToast(`Smart Match Selected: ${altData.name} (${altData.distance})`);
    setSelectedEquipment(altData);
  };

  return (
    <div className="min-h-screen w-full bg-[#EBEFE4] text-[#1C3B2B] font-sans py-3 sm:py-5 lg:py-6 px-2 sm:px-4 lg:px-6 selection:bg-[#2D5A27] selection:text-white relative">

      {/* Outer Card Container with warm botanical frame & soft border */}
      <div className="max-w-[1520px] mx-auto bg-[#F5F6EC] rounded-3xl lg:rounded-[2.75rem] border border-[#E2E8D8] shadow-[0_10px_30px_rgba(0,0,0,0.06)] relative">

        {/* 1. Floating Sticky Navigation Bar */}
        <Navbar
          activePage={activeNav}
          onNavigate={handleNavigation}
          onSearchClick={() => setIsVoiceSearchOpen(true)}
          onEmergencyClick={() => setIsEmergencyModalOpen(true)}
          onGetStartedClick={handleFindEquipment}
          onMyBookingsClick={() => setIsMyBookingsModalOpen(true)}
          onAuthClick={(mode = 'signin') => {
            setAuthModalMode(mode);
            setIsAuthModalOpen(true);
          }}
        />

        {/* View Switcher: Farmer Hub vs Owner Portal vs Landing Page */}
        {activeNav === 'Farmer Hub' ? (
          <FarmerHubPage />
        ) : activeNav === 'Owner Portal' ? (
          <OwnerPortal
            onOpenAuth={(mode) => {
              setAuthModalMode(mode || 'signin');
              setIsAuthModalOpen(true);
            }}
            onNavigate={handleNavigation}
          />
        ) : (
          <main className="px-4 sm:px-8 lg:px-12 xl:px-14">

            {/* 2. Hero Section */}
            <Hero
              onFindEquipment={handleFindEquipment}
              onBecomePartner={() => setIsPartnerModalOpen(true)}
            />

            {/* 3. Equipment Category Search Bar */}
            <EquipmentSearchBar
              onSearchFilter={handleSearchFilter}
            />

            {/* 4. Welcome to AgriResQ Section */}
            <WelcomeSection
              onExploreClick={handleFindEquipment}
              onAboutClick={() => handleNavigation('About Us', '#about-us')}
            />

            {/* 5. How It Works Section */}
            <HowItWorks />

            {/* 6. Featured Equipment Section */}
            <FeaturedEquipment
              onViewDetails={(item) => setSelectedEquipment(item)}
              activeFilter={searchFilter}
            />

            {/* 7. AI Smart Match Section */}
            <AiSmartMatch
              onFindAlternatives={handleFindAlternatives}
            />

            {/* 8. Emergency Rescue Section */}
            <EmergencyRescue
              onRequestEmergency={() => setIsEmergencyModalOpen(true)}
            />

          </main>
        )}

        {/* 9. Footer */}
        <Footer onNavigate={handleNavigation} />

      </div>

      {/* Interactive Modals */}
      {selectedEquipment && (
        <EquipmentDetailsModal
          equipment={selectedEquipment}
          initialBookingPref={equipmentBookingPref}
          onClose={() => {
            setSelectedEquipment(null);
            setEquipmentBookingPref(null);
          }}
          onBookSuccess={(item) => {
            showToast(`Booking request sent for ${item.name}! Owner notified.`);
            setSelectedEquipment(null);
            setEquipmentBookingPref(null);
          }}
        />
      )}

      {/* Tamil Voice Search & Smart Equipment Assistant */}
      <TamilVoiceSearchModal
        isOpen={isVoiceSearchOpen}
        onClose={() => setIsVoiceSearchOpen(false)}
        onSelectEquipment={(item, pref) => {
          setSelectedEquipment(item);
          setEquipmentBookingPref(pref);
        }}
      />

      <MyBookingsModal
        isOpen={isMyBookingsModalOpen}
        onClose={() => setIsMyBookingsModalOpen(false)}
      />

      <EmergencyModal
        isOpen={isEmergencyModalOpen}
        onClose={() => setIsEmergencyModalOpen(false)}
      />

      <PartnerModal
        isOpen={isPartnerModalOpen}
        onClose={() => setIsPartnerModalOpen(false)}
      />

      <AuthModal
        isOpen={isAuthModalOpen}
        onClose={() => setIsAuthModalOpen(false)}
        initialMode={authModalMode}
        onSuccess={(_user, msg) => {
          showToast(msg);
          setIsAuthModalOpen(false);
        }}
      />

      {/* Floating Notification Toast */}
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-50 bg-[#1C3B2B]/95 backdrop-blur-xl text-white px-5 py-3 rounded-2xl shadow-[0_10px_35px_rgba(0,0,0,0.15)] border border-[#2D5A27]/60 flex items-center gap-3 text-sm animate-in slide-in-from-bottom-3 duration-300">
          <span className="w-2.5 h-2.5 rounded-full bg-[#82E09B] shadow-[0_0_8px_#82E09B] animate-pulse" />
          <span>{toastMessage}</span>
        </div>
      )}

    </div>
  );
}
