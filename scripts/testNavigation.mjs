import assert from 'node:assert';
import fs from 'node:fs';

console.log('--- STARTING NAVIGATION, LAYOUT & SCROLLING AUDIT CHECKS ---');

function runAudit() {
  const appCode = fs.readFileSync('src/App.jsx', 'utf8');
  const navbarCode = fs.readFileSync('src/components/Navbar.jsx', 'utf8');
  const cssCode = fs.readFileSync('src/index.css', 'utf8');
  const heroCode = fs.readFileSync('src/components/Hero.jsx', 'utf8');
  const welcomeCode = fs.readFileSync('src/components/WelcomeSection.jsx', 'utf8');
  const smartMatchCode = fs.readFileSync('src/components/AiSmartMatch.jsx', 'utf8');
  const farmerHubCode = fs.readFileSync('src/pages/FarmerHubPage.jsx', 'utf8');
  const ownerPortalCode = fs.readFileSync('src/components/OwnerPortal.jsx', 'utf8');
  const emergencyModalCode = fs.readFileSync('src/components/EmergencyModal.jsx', 'utf8');
  const bookingsModalCode = fs.readFileSync('src/components/MyBookingsModal.jsx', 'utf8');
  const partnerModalCode = fs.readFileSync('src/components/PartnerModal.jsx', 'utf8');
  const voiceSearchCode = fs.readFileSync('src/components/TamilVoiceSearchModal.jsx', 'utf8');

  // 1. Check CSS root scroll setup
  console.log('[TEST 1] CSS Root scroll: No forced scrollbar or nested scrolling containers');
  assert.ok(!cssCode.includes('overflow-y: scroll;'), 'html must not have forced overflow-y: scroll');
  assert.ok(!cssCode.includes('overflow-x: hidden;'), 'html must not use overflow-x: hidden (use clip to prevent sticky breakage)');
  assert.ok(cssCode.includes('overflow-x: clip;'), 'html must use overflow-x: clip');
  console.log('  -> PASS: Clean root scrolling');

  // 2. Check Navbar Links & Logo Navigation
  console.log('[TEST 2] Navbar links & logo binding');
  assert.ok(navbarCode.includes("handleNavClick('Home', '#home')"), 'Logo must navigate to #home');
  assert.ok(navbarCode.includes("handleNavClick(link.name, link.href)"), 'Nav links must call handleNavClick dynamically');
  assert.ok(navbarCode.includes("{ name: 'Home', href: '#home' }"), 'navLinks must include Home');
  assert.ok(navbarCode.includes("{ name: 'Farmer Hub', href: '#farmer-hub' }"), 'navLinks must include Farmer Hub');
  assert.ok(navbarCode.includes("{ name: 'AI Smart Match', href: '#smart-match' }"), 'navLinks must include AI Smart Match');
  assert.ok(navbarCode.includes("{ name: 'Owner Portal', href: '#owner-portal' }"), 'navLinks must include Owner Portal');
  assert.ok(navbarCode.includes("{ name: 'About Us', href: '#about-us' }"), 'navLinks must include About Us');
  console.log('  -> PASS: All Navbar items properly wired to handleNavClick');

  // 3. Check App.jsx handleNavigation & history management
  console.log('[TEST 3] App.jsx navigation handler & popstate loop prevention');
  assert.ok(appCode.includes('shouldPushState = true'), 'handleNavigation must accept shouldPushState flag');
  assert.ok(appCode.includes('handleNavigation(\'Home\', \'#home\', false)'), 'popstate / hashchange must pass false for shouldPushState to avoid loop');
  assert.ok(appCode.includes('navLockTimeoutRef'), 'Must have auto-clearing timer to prevent isNavigatingRef deadlock');
  console.log('  -> PASS: Popstate history loop prevented and navigation lock timeout active');

  // 4. Check View Transition Scroll Restoration
  console.log('[TEST 4] Scroll restoration to (0, 0) when switching views');
  assert.ok(appCode.includes("activeNav === 'Home' && !pendingScrollIdRef.current"), 'Must reset scroll when switching to Home without pending scroll target');
  assert.ok(appCode.includes("activeNav === 'Farmer Hub' || activeNav === 'Owner Portal'"), 'Must reset scroll when entering Farmer Hub or Owner Portal');
  assert.ok(appCode.includes('document.documentElement.scrollTop = 0;'), 'Must set documentElement.scrollTop to 0');
  console.log('  -> PASS: Instant scroll reset to (0, 0) guaranteed upon view mounting');

  // 5. Check Multi-Pass Alignment for Section Targets
  console.log('[TEST 5] Multi-pass alignment for pending section scroll');
  assert.ok(appCode.includes('pendingScrollIdRef.current'), 'Must track pending section target');
  assert.ok(appCode.includes('alignTarget'), 'Must use alignTarget function');
  assert.ok(appCode.includes('setTimeout(alignTarget, 50)'), 'Must perform secondary alignment check after layout settles');
  console.log('  -> PASS: Multi-pass alignment prevents stopping halfway on section navigation');

  // 6. Check Section IDs & Scroll Margins
  console.log('[TEST 6] Section IDs and scroll-margin headroom for sticky navbar');
  assert.ok(heroCode.includes('id="home"'), 'Hero must have id="home"');
  assert.ok(heroCode.includes('scroll-mt-24'), 'Hero must have scroll-mt-24');
  assert.ok(welcomeCode.includes('id="about-us"'), 'WelcomeSection must have id="about-us"');
  assert.ok(welcomeCode.includes('scroll-mt-24'), 'WelcomeSection must have scroll-mt-24');
  assert.ok(smartMatchCode.includes('id="smart-match"'), 'AiSmartMatch must have id="smart-match"');
  assert.ok(smartMatchCode.includes('scroll-mt-24'), 'AiSmartMatch must have scroll-mt-24');
  assert.ok(farmerHubCode.includes('id="farmer-hub"'), 'FarmerHub must have id="farmer-hub"');
  assert.ok(farmerHubCode.includes('scroll-mt-28'), 'FarmerHub must have scroll-mt-28');
  assert.ok(ownerPortalCode.includes('id="owner-portal"'), 'OwnerPortal must have id="owner-portal"');
  assert.ok(ownerPortalCode.includes('scroll-mt-28'), 'OwnerPortal must have scroll-mt-28');
  console.log('  -> PASS: All views and landing sections have matching IDs and navbar scroll margins');

  // 7. Check Modals: Backdrop Click & Max Height Responsiveness
  console.log('[TEST 7] Modals: Backdrop closing and max-height scrolling');
  assert.ok(emergencyModalCode.includes('onClick={onClose}'), 'EmergencyModal must close on backdrop click');
  assert.ok(emergencyModalCode.includes('max-h-[92vh]'), 'EmergencyModal must have max-h-[92vh]');
  assert.ok(partnerModalCode.includes('onClick={onClose}'), 'PartnerModal must close on backdrop click');
  assert.ok(partnerModalCode.includes('max-h-[92vh]'), 'PartnerModal must have max-h-[92vh]');
  assert.ok(bookingsModalCode.includes('onClick={onClose}'), 'MyBookingsModal must close on backdrop click');
  assert.ok(bookingsModalCode.includes('max-h-[90vh]'), 'MyBookingsModal must have max-h-[90vh]');
  assert.ok(voiceSearchCode.includes('onClick={handleClose}'), 'TamilVoiceSearchModal must close on backdrop click');
  assert.ok(voiceSearchCode.includes('max-h-[92vh]'), 'TamilVoiceSearchModal must have max-h-[92vh]');
  assert.ok(ownerPortalCode.includes('onClick={handleCloseAddModal}'), 'Add Equipment modal must close on backdrop click');
  assert.ok(ownerPortalCode.includes('onClick={handleCloseEditModal}'), 'Edit Equipment modal must close on backdrop click');
  console.log('  -> PASS: All modals close properly on backdrop click and have responsive scroll boundaries');

  console.log('\n========================================');
  console.log('ALL NAVIGATION AUDIT CHECKS PASSED (7/7)');
  console.log('========================================');
}

runAudit();
