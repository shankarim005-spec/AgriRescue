import React, { useState, useRef } from 'react';
import {
  X,
  User,
  Mail,
  Lock,
  Phone,
  MapPin,
  Tractor,
  Sprout,
  ShieldAlert,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  AlertCircle,
  ShieldCheck,
} from 'lucide-react';
import { useAuth } from '../context/useAuth';

export default function AuthModal({
  isOpen,
  onClose,
  initialMode = 'signin',
  onSuccess,
}) {
  const { user, signIn, signUp, signOut, authError, clearAuthError, isConfigured } = useAuth();

  const [mode, setMode] = useState(initialMode); // 'signin' | 'signup'
  const [role, setRole] = useState('farmer'); // 'farmer' | 'equipment_owner'
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [localError, setLocalError] = useState(null);
  const [successInfo, setSuccessInfo] = useState(null);
  const isSubmittingRef = useRef(false);

  // Form inputs
  const [formData, setFormData] = useState({
    email: '',
    password: '',
    fullName: '',
    phone: '',
    location: '',
    villageOrTaluk: '',
  });

  if (!isOpen) return null;

  const handleInputChange = (field, value) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
    if (localError) setLocalError(null);
    if (authError) clearAuthError();
  };

  const handleSwitchMode = (newMode) => {
    setMode(newMode);
    setLocalError(null);
    clearAuthError();
    setSuccessInfo(null);
  };

  const handleSignInSubmit = async (e) => {
    e.preventDefault();
    if (isSubmittingRef.current || loading) return;

    isSubmittingRef.current = true;
    setLocalError(null);
    setLoading(true);

    try {
      const result = await signIn({
        email: formData.email,
        password: formData.password,
      });

      if (result.success) {
        if (onSuccess) {
          onSuccess(result.user, 'Logged in successfully');
        }
        onClose();
      } else {
        setLocalError(result.error);
      }
    } finally {
      isSubmittingRef.current = false;
      setLoading(false);
    }
  };

  const handleSignUpSubmit = async (e) => {
    e.preventDefault();
    if (isSubmittingRef.current || loading) return;

    setLocalError(null);

    // Validation
    if (formData.password.length < 6) {
      setLocalError('Password must be at least 6 characters long.');
      return;
    }

    const cleanPhone = formData.phone.replace(/\D/g, '');
    if (cleanPhone.length < 10) {
      setLocalError('Please enter a valid phone number (at least 10 digits).');
      return;
    }

    isSubmittingRef.current = true;
    setLoading(true);

    try {
      // If user is currently signed in from a previous test/account, sign out cleanly first
      if (user) {
        await signOut();
      }

      const result = await signUp({
        email: formData.email,
        password: formData.password,
        fullName: formData.fullName,
        phone: cleanPhone,
        location: formData.location,
        villageOrTaluk: formData.villageOrTaluk,
        role,
      });

      if (result.success) {
        if (result.needsEmailConfirmation) {
          setSuccessInfo({
            type: 'email_confirmation',
            email: formData.email,
            message: 'Account created! Please check your email to verify and activate your AgriResQ access.',
          });
        } else {
          setSuccessInfo({
            type: 'signed_up',
            name: formData.fullName,
            role,
            message:
              role === 'equipment_owner'
                ? 'Welcome to AgriResQ! Your account has been created. Equipment listing privileges are submitted for verification.'
                : 'Welcome to AgriResQ! Your farmer account is now active.',
          });
          if (onSuccess) {
            onSuccess(result.user, 'Account created successfully');
          }
        }
      } else {
        setLocalError(result.error);
      }
    } finally {
      isSubmittingRef.current = false;
      setLoading(false);
    }
  };

  const displayedError = localError || authError;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/80 backdrop-blur-md animate-in fade-in duration-200"
      onClick={onClose}
    >
      <div
        className="bg-[#071F14] border border-[#1E4D34] rounded-3xl max-w-lg w-full shadow-[0_20px_60px_rgba(0,0,0,0.9),0_0_30px_rgba(37,169,87,0.2)] overflow-hidden animate-in zoom-in-95 duration-200 text-[#F1F4D8] max-h-[92vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header with Botanical Brand Styling */}
        <div className="p-5 sm:p-6 bg-[#0A2619] border-b border-[#1E4D34] flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-[#133F27] border border-[#25A957]/50 text-[#48D47E] flex items-center justify-center shadow-[0_0_12px_rgba(37,169,87,0.3)] shrink-0">
              {mode === 'signup' && role === 'equipment_owner' ? (
                <Tractor className="w-5 h-5" />
              ) : (
                <Sprout className="w-5 h-5" />
              )}
            </div>
            <div>
              <h3 className="font-serif text-xl sm:text-2xl font-bold text-[#F1F4D8] leading-tight">
                {mode === 'signin' ? 'Sign In to AgriResQ' : 'Create Your Account'}
              </h3>
              <p className="text-xs text-[#7FA88B]">
                {mode === 'signin'
                  ? 'Access your equipment bookings & farm rescue network'
                  : 'Join the community of verified farmers & machinery owners'}
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            aria-label="Close dialog"
            className="w-9 h-9 rounded-full bg-[#102D1E] text-[#D0D9CB] hover:bg-[#16432C] hover:text-[#F1F4D8] border border-[#1E4D34] flex items-center justify-center transition-colors cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Configuration Notice if Supabase not ready */}
        {!isConfigured && (
          <div className="bg-[#2D1B12] px-5 py-2.5 border-b border-[#6E3B21] flex items-center gap-2.5 text-xs text-[#F2C09C]">
            <AlertCircle className="w-4 h-4 text-[#F39C12] shrink-0" />
            <span>Supabase client is running in mock mode. Add credentials in .env to enable cloud storage.</span>
          </div>
        )}

        {/* Modal Scrollable Body */}
        <div className="p-5 sm:p-6 overflow-y-auto space-y-4">

          {/* Mode Switcher Tabs */}
          {!successInfo && (
            <div className="flex rounded-xl bg-[#092618] p-1 border border-[#1E4D34]">
              <button
                type="button"
                onClick={() => handleSwitchMode('signin')}
                className={`flex-1 py-2 text-xs sm:text-sm font-semibold rounded-lg transition-all ${
                  mode === 'signin'
                    ? 'bg-[#134928] text-white shadow-xs border border-[#25A957]/50'
                    : 'text-[#8EA898] hover:text-[#F1F4D8]'
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => handleSwitchMode('signup')}
                className={`flex-1 py-2 text-xs sm:text-sm font-semibold rounded-lg transition-all ${
                  mode === 'signup'
                    ? 'bg-[#134928] text-white shadow-xs border border-[#25A957]/50'
                    : 'text-[#8EA898] hover:text-[#F1F4D8]'
                }`}
              >
                Create Account
              </button>
            </div>
          )}

          {/* Error Banner */}
          {displayedError && !successInfo && (
            <div className="p-3.5 rounded-xl bg-[#2A1211] border border-[#8C3A30] text-[#FF9285] text-xs flex items-start gap-2.5 animate-in fade-in duration-150">
              <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5 text-[#FF6550]" />
              <div className="flex-1">
                <span className="font-semibold block mb-0.5">Authentication Error</span>
                <span>{displayedError}</span>
              </div>
              <button
                onClick={() => {
                  setLocalError(null);
                  clearAuthError();
                }}
                className="text-[#FF9285]/70 hover:text-[#FF9285]"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* Success Screen */}
          {successInfo ? (
            <div className="py-6 text-center space-y-4 animate-in zoom-in-95 duration-200">
              <div className="w-16 h-16 rounded-full bg-[#134928] border border-[#25A957] text-[#48D47E] flex items-center justify-center mx-auto shadow-[0_0_25px_rgba(37,169,87,0.35)]">
                <CheckCircle2 className="w-8 h-8" />
              </div>

              <div>
                <h4 className="font-serif text-xl sm:text-2xl font-bold text-[#F1F4D8]">
                  {successInfo.type === 'email_confirmation'
                    ? 'Check Your Email'
                    : 'Account Ready!'}
                </h4>
                <p className="text-xs sm:text-sm text-[#B5D4BC] mt-2 max-w-sm mx-auto leading-relaxed">
                  {successInfo.message}
                </p>
              </div>

              {successInfo.type === 'email_confirmation' ? (
                <div className="p-3 rounded-xl bg-[#092618] border border-[#1E4D34] text-xs text-[#7FA88B] text-left space-y-1">
                  <div className="font-semibold text-[#D0D9CB] flex items-center gap-1.5">
                    <Mail className="w-3.5 h-3.5 text-[#48D47E]" />
                    <span>Sent to: {successInfo.email}</span>
                  </div>
                  <p>Click the verification link in the email to activate your account and start booking machinery.</p>
                </div>
              ) : (
                <div className="p-3 rounded-xl bg-[#092618] border border-[#1E4D34] text-xs text-[#7FA88B] text-left space-y-1">
                  <div className="font-semibold text-[#48D47E] flex items-center gap-1.5">
                    <ShieldCheck className="w-3.5 h-3.5" />
                    <span>Role: {successInfo.role === 'equipment_owner' ? 'Equipment Owner (Pending Verification)' : 'Farmer'}</span>
                  </div>
                  <p>Profile information saved through the secure database signup trigger.</p>
                </div>
              )}

              <button
                type="button"
                onClick={onClose}
                className="mt-2 w-full py-3 rounded-full bg-[#134928] hover:bg-[#185A32] text-white text-xs sm:text-sm font-bold border border-[#25A957] shadow-[0_0_18px_rgba(37,169,87,0.3)] transition-all cursor-pointer"
              >
                Continue to AgriResQ
              </button>
            </div>
          ) : mode === 'signin' ? (
            /* ==================== SIGN IN FORM ==================== */
            <form onSubmit={handleSignInSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-[#D0D9CB] mb-1.5">
                  Email Address
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-[#557662] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="email"
                    required
                    placeholder="farmer@agriresq.org"
                    value={formData.email}
                    onChange={(e) => handleInputChange('email', e.target.value)}
                    className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-[#092618] border border-[#1E4D34] text-sm text-[#F1F4D8] placeholder-[#557662] focus:outline-none focus:border-[#25A957] transition-colors"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#D0D9CB] mb-1.5">
                  Password
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-[#557662] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    placeholder="Enter your account password"
                    value={formData.password}
                    onChange={(e) => handleInputChange('password', e.target.value)}
                    className="w-full pl-10 pr-10 py-2.5 rounded-xl bg-[#092618] border border-[#1E4D34] text-sm text-[#F1F4D8] placeholder-[#557662] focus:outline-none focus:border-[#25A957] transition-colors"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    aria-label="Toggle password visibility"
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[#557662] hover:text-[#D0D9CB] transition-colors"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div className="pt-2">
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-3 rounded-full bg-[#134928] hover:bg-[#185A32] disabled:opacity-60 text-white text-xs sm:text-sm font-bold border border-[#25A957] shadow-[0_0_18px_rgba(37,169,87,0.3)] transition-all flex items-center justify-center gap-2 cursor-pointer"
                >
                  {loading ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin text-[#48D47E]" />
                      <span>Authenticating...</span>
                    </>
                  ) : (
                    <span>Sign In to Account →</span>
                  )}
                </button>
              </div>

              <div className="text-center pt-2">
                <button
                  type="button"
                  onClick={() => handleSwitchMode('signup')}
                  className="text-xs text-[#7FA88B] hover:text-[#48D47E] transition-colors"
                >
                  Don't have an account yet? <span className="underline font-semibold">Create account</span>
                </button>
              </div>
            </form>
          ) : (
            /* ==================== SIGN UP FORM ==================== */
            <form onSubmit={handleSignUpSubmit} className="space-y-4">

              {/* Role Selection */}
              <div>
                <label className="block text-xs font-semibold text-[#D0D9CB] mb-2">
                  Select Account Type
                </label>
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => setRole('farmer')}
                    className={`p-3 rounded-2xl border text-left transition-all cursor-pointer ${
                      role === 'farmer'
                        ? 'bg-[#134928] border-[#25A957] text-[#F1F4D8] shadow-[0_0_15px_rgba(37,169,87,0.25)]'
                        : 'bg-[#092618] border-[#1E4D34] text-[#8EA898] hover:border-[#25A957]/50 hover:text-[#D0D9CB]'
                    }`}
                  >
                    <div className="flex items-center gap-2 mb-1">
                      <Sprout className={`w-4 h-4 ${role === 'farmer' ? 'text-[#48D47E]' : 'text-[#557662]'}`} />
                      <span className="font-semibold text-xs sm:text-sm">Farmer</span>
                    </div>
                    <p className="text-[10.5px] leading-snug opacity-80">
                      Rent machinery & request fast field assistance
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() => setRole('equipment_owner')}
                    className={`p-3 rounded-2xl border text-left transition-all cursor-pointer ${
                      role === 'equipment_owner'
                        ? 'bg-[#1E3B27] border-[#E5A83B] text-[#F1F4D8] shadow-[0_0_15px_rgba(229,168,59,0.25)]'
                        : 'bg-[#092618] border-[#1E4D34] text-[#8EA898] hover:border-[#E5A83B]/50 hover:text-[#D0D9CB]'
                    }`}
                  >
                    <div className="flex items-center gap-2 mb-1">
                      <Tractor className={`w-4 h-4 ${role === 'equipment_owner' ? 'text-[#F4C542]' : 'text-[#557662]'}`} />
                      <span className="font-semibold text-xs sm:text-sm">Equipment Owner</span>
                    </div>
                    <p className="text-[10.5px] leading-snug opacity-80">
                      List farm machinery & earn rental revenue
                    </p>
                  </button>
                </div>

                {role === 'equipment_owner' && (
                  <div className="mt-2.5 p-2.5 rounded-xl bg-[#1C2C1D] border border-[#3E6547] text-[11px] text-[#C4DEC8] flex items-start gap-2">
                    <ShieldCheck className="w-4 h-4 text-[#F4C542] shrink-0 mt-0.5" />
                    <span>
                      <strong>Security Note:</strong> Equipment listing privileges require operational verification. Your account is immediately created with Farmer privileges while owner verification is processed.
                    </span>
                  </div>
                )}
              </div>

              {/* Full Name */}
              <div>
                <label className="block text-xs font-semibold text-[#D0D9CB] mb-1.5">
                  Full Name / Organization
                </label>
                <div className="relative">
                  <User className="w-4 h-4 text-[#557662] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    required
                    placeholder="e.g. Ramesh Patel"
                    value={formData.fullName}
                    onChange={(e) => handleInputChange('fullName', e.target.value)}
                    className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-[#092618] border border-[#1E4D34] text-sm text-[#F1F4D8] placeholder-[#557662] focus:outline-none focus:border-[#25A957] transition-colors"
                  />
                </div>
              </div>

              {/* Phone & Location in 2 Columns */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#D0D9CB] mb-1.5">
                    Phone Number
                  </label>
                  <div className="relative">
                    <Phone className="w-4 h-4 text-[#557662] absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="tel"
                      required
                      placeholder="+91 98765 43210"
                      value={formData.phone}
                      onChange={(e) => handleInputChange('phone', e.target.value)}
                      className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-[#092618] border border-[#1E4D34] text-sm text-[#F1F4D8] placeholder-[#557662] focus:outline-none focus:border-[#25A957] transition-colors"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#D0D9CB] mb-1.5">
                    District / State
                  </label>
                  <div className="relative">
                    <MapPin className="w-4 h-4 text-[#557662] absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      required
                      placeholder="Nashik, Maharashtra"
                      value={formData.location}
                      onChange={(e) => handleInputChange('location', e.target.value)}
                      className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-[#092618] border border-[#1E4D34] text-sm text-[#F1F4D8] placeholder-[#557662] focus:outline-none focus:border-[#25A957] transition-colors"
                    />
                  </div>
                </div>
              </div>

              {/* Email Address */}
              <div>
                <label className="block text-xs font-semibold text-[#D0D9CB] mb-1.5">
                  Email Address
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-[#557662] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="email"
                    required
                    placeholder="you@domain.com"
                    value={formData.email}
                    onChange={(e) => handleInputChange('email', e.target.value)}
                    className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-[#092618] border border-[#1E4D34] text-sm text-[#F1F4D8] placeholder-[#557662] focus:outline-none focus:border-[#25A957] transition-colors"
                  />
                </div>
              </div>

              {/* Password */}
              <div>
                <label className="block text-xs font-semibold text-[#D0D9CB] mb-1.5">
                  Create Password (min. 6 characters)
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-[#557662] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    placeholder="Create a strong password"
                    value={formData.password}
                    onChange={(e) => handleInputChange('password', e.target.value)}
                    className="w-full pl-10 pr-10 py-2.5 rounded-xl bg-[#092618] border border-[#1E4D34] text-sm text-[#F1F4D8] placeholder-[#557662] focus:outline-none focus:border-[#25A957] transition-colors"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    aria-label="Toggle password visibility"
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[#557662] hover:text-[#D0D9CB] transition-colors"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {/* Submit Button */}
              <div className="pt-2">
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-3 rounded-full bg-[#134928] hover:bg-[#185A32] disabled:opacity-60 text-white text-xs sm:text-sm font-bold border border-[#25A957] shadow-[0_0_18px_rgba(37,169,87,0.3)] transition-all flex items-center justify-center gap-2 cursor-pointer"
                >
                  {loading ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin text-[#48D47E]" />
                      <span>Creating Profile...</span>
                    </>
                  ) : (
                    <span>Register as {role === 'equipment_owner' ? 'Equipment Owner' : 'Farmer'} →</span>
                  )}
                </button>
              </div>

              <div className="text-center pt-1">
                <button
                  type="button"
                  onClick={() => handleSwitchMode('signin')}
                  className="text-xs text-[#7FA88B] hover:text-[#48D47E] transition-colors"
                >
                  Already registered? <span className="underline font-semibold">Sign In</span>
                </button>
              </div>
            </form>
          )}

        </div>
      </div>
    </div>
  );
}
