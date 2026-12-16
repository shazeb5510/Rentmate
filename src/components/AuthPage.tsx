import React, { useState, useEffect } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  ShieldCheck,
  ChevronLeft,
  ChevronRight,
  LogOut,
  AlertCircle,
  Loader2,
  Mail,
  Lock,
  Eye,
  EyeOff,
  CheckCircle2,
  RefreshCw,
} from 'lucide-react';
import {
  User as FirebaseUser,
  signInWithPopup,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  sendEmailVerification,
  sendPasswordResetEmail,
  updateProfile,
} from 'firebase/auth';
import { auth, googleProvider } from '../firebase';
import { UserAccount } from '../types/rental';
import { RentMateLogo } from './RentMateLogo';
import sonyCameraImg from '../assets/images/item_sony_camera_1791991921683.jpg';
import laserProjectorImg from '../assets/images/item_laser_projector_1791991916729.jpg';
import campingGearImg from '../assets/images/item_camping_gear_1791991916634.jpg';
import { handleItemImageError } from '../utils/imageAssets';

interface AuthPageProps {
  initialMode?: 'signin' | 'signup';
  currentUser: UserAccount | null;
  firebaseUser: FirebaseUser | null;
  needsOnboarding: boolean;
  onCompleteOnboarding: (profileData: {
    name: string;
    phone: string;
    cnic: string;
    city: string;
    role: 'renter' | 'owner';
  }) => Promise<void>;
  onRefreshVerifiedUser: () => Promise<boolean>;
  onLogout: () => Promise<void> | void;
  onBackToHome: () => void;
}

const getPendingStorageKey = (uid: string) => `rentmate_pending_profile_${uid}`;

export const AuthPage: React.FC<AuthPageProps> = ({
  initialMode = 'signin',
  currentUser,
  firebaseUser,
  needsOnboarding,
  onCompleteOnboarding,
  onRefreshVerifiedUser,
  onLogout,
  onBackToHome,
}) => {
  const [mode, setMode] = useState<'signin' | 'signup'>(initialMode);
  const [authError, setAuthError] = useState<string | null>(null);
  const [authNotice, setAuthNotice] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);
  const [isCheckingVerification, setIsCheckingVerification] = useState(false);
  const [isResendingEmail, setIsResendingEmail] = useState(false);
  const [isSavingProfile, setIsSavingProfile] = useState(false);
  const [avatarError, setAvatarError] = useState(false);

  useEffect(() => {
    setAvatarError(false);
  }, [currentUser?.avatar]);

  // Email & Password states
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // Profile / Onboarding fields
  const [name, setName] = useState(firebaseUser?.displayName || '');
  const [phone, setPhone] = useState('');
  const [cnic, setCnic] = useState('');
  const [city, setCity] = useState('Karachi');
  const [role, setRole] = useState<'renter' | 'owner'>('renter');

  useEffect(() => {
    setMode(initialMode);
  }, [initialMode]);

  useEffect(() => {
    if (firebaseUser?.displayName && !name) {
      setName(firebaseUser.displayName);
    }
  }, [firebaseUser, name]);

  // Auto-sliding carousel of 3 rental equipment pictures with captions
  const carouselItems = [
    {
      id: 1,
      title: 'Sony Alpha a7 IV 33MP Cinema Rig',
      category: 'Cameras & Optics',
      rate: 'Rs. 6,500/day',
      location: 'Gulberg III, Lahore',
      image: sonyCameraImg,
      badge: 'Ready for Handoff',
      tagline: 'Inspected optics & dual batteries',
    },
    {
      id: 2,
      title: 'Aurora 4K Laser Cinema Projector',
      category: 'Projectors & AV',
      rate: 'Rs. 5,500/day',
      location: 'DHA Phase 5, Karachi',
      image: laserProjectorImg,
      badge: 'Instant Booking',
      tagline: '150-inch 4K HDR home theatre',
    },
    {
      id: 3,
      title: 'Mammut 4-Season Alpine Expedition Tent',
      category: 'Camping & Outdoor',
      rate: 'Rs. 3,500/day',
      location: 'F-7 Markaz, Islamabad',
      image: campingGearImg,
      badge: 'Northern Tour Ready',
      tagline: 'All-weather 10,000mm waterproofing',
    },
  ];

  const [currentSlide, setCurrentSlide] = useState(0);

  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentSlide((prev) => (prev + 1) % carouselItems.length);
    }, 3500);
    return () => clearInterval(timer);
  }, [carouselItems.length]);

  const mapFirebaseAuthError = (err: any): string => {
    const code = err?.code || '';
    switch (code) {
      case 'auth/operation-not-allowed':
        return 'Email/Password authentication is not enabled yet in Firebase Console (Authentication → Sign-in method → Email/Password).';
      case 'auth/email-already-in-use':
        return 'An account with this email already exists. Please sign in instead.';
      case 'auth/invalid-email':
        return 'Please enter a valid email address.';
      case 'auth/weak-password':
        return 'Password must be at least 6 characters long.';
      case 'auth/invalid-credential':
      case 'auth/wrong-password':
      case 'auth/user-not-found':
        return 'Invalid email or password. Please check your credentials and try again.';
      case 'auth/too-many-requests':
        return 'Too many attempts. Please wait a moment and try again.';
      case 'auth/popup-closed-by-user':
        return 'Google sign-in popup was closed before completing.';
      case 'auth/popup-blocked':
        return 'Popup was blocked by your browser. Please allow popups for this site.';
      default:
        return err?.message || 'Authentication failed. Please try again.';
    }
  };

  const handleGoogleSignIn = async () => {
    setAuthError(null);
    setAuthNotice(null);
    setIsGoogleLoading(true);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err: any) {
      setAuthError(mapFirebaseAuthError(err));
    } finally {
      setIsGoogleLoading(false);
    }
  };

  const handleEmailAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthNotice(null);

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !password) {
      setAuthError('Please enter both your email address and password.');
      return;
    }

    setIsSubmitting(true);
    try {
      if (mode === 'signup') {
        if (password.length < 6) {
          setAuthError('Password must be at least 6 characters long.');
          setIsSubmitting(false);
          return;
        }
        const cleanName = name.trim() || 'RentMate Member';
        const cred = await createUserWithEmailAndPassword(auth, trimmedEmail, password);

        // Store pending profile fields so they write to Cloud Firestore right after email verification
        try {
          sessionStorage.setItem(
            getPendingStorageKey(cred.user.uid),
            JSON.stringify({
              name: cleanName,
              phone: phone.trim() || '+92 300 0000000',
              cnic: cnic.trim(),
              city,
              role,
            })
          );
        } catch {
          // Ignore storage failures; Step 2 onboarding handles fallback
        }

        await updateProfile(cred.user, { displayName: cleanName }).catch(() => {});
        await sendEmailVerification(cred.user).catch(() => {});
        setAuthNotice(`Verification link sent to ${trimmedEmail}. Please check your inbox (and spam folder).`);
      } else {
        await signInWithEmailAndPassword(auth, trimmedEmail, password);
      }
    } catch (err: any) {
      setAuthError(mapFirebaseAuthError(err));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleForgotPassword = async () => {
    setAuthError(null);
    setAuthNotice(null);
    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      setAuthError('Enter your email address above first so we can send a password reset link.');
      return;
    }
    try {
      await sendPasswordResetEmail(auth, trimmedEmail);
      setAuthNotice(`Password reset email sent to ${trimmedEmail}.`);
    } catch (err: any) {
      setAuthError(mapFirebaseAuthError(err));
    }
  };

  const formatUiError = (err: any, fallback: string): string => {
    const raw = err?.message;
    if (!raw || typeof raw !== 'string') return fallback;
    try {
      const parsed = JSON.parse(raw);
      if (parsed?.error) return String(parsed.error);
    } catch {
      // Plain error message
    }
    return raw;
  };

  const handleCheckEmailVerification = async () => {
    setAuthError(null);
    setAuthNotice(null);
    setIsCheckingVerification(true);
    try {
      const verified = await onRefreshVerifiedUser();
      if (!verified) {
        setAuthError('Your email is not verified yet. Please click the verification link in your inbox, then click Continue.');
      }
    } catch (err: any) {
      setAuthError(formatUiError(err, 'Could not refresh verification status.'));
    } finally {
      setIsCheckingVerification(false);
    }
  };

  const handleResendVerification = async () => {
    if (!firebaseUser) return;
    setAuthError(null);
    setAuthNotice(null);
    setIsResendingEmail(true);
    try {
      await sendEmailVerification(firebaseUser);
      setAuthNotice(`Verification email resent to ${firebaseUser.email}.`);
    } catch (err: any) {
      setAuthError(mapFirebaseAuthError(err));
    } finally {
      setIsResendingEmail(false);
    }
  };

  const handleOnboardingSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setIsSavingProfile(true);
    try {
      await onCompleteOnboarding({
        name: name.trim() || firebaseUser?.displayName || 'RentMate Member',
        phone: phone.trim() || '+92 300 0000000',
        cnic: cnic.trim(),
        city,
        role,
      });
    } catch (err: any) {
      setAuthError(formatUiError(err, 'Failed to save your profile.'));
    } finally {
      setIsSavingProfile(false);
    }
  };

  return (
    <div className="min-h-screen bg-white flex flex-col lg:flex-row font-sans selection:bg-sky-500 selection:text-white">
      {/* LEFT COLUMN: Brand Story & Auto-Sliding Animated Equipment */}
      <div className="lg:w-1/2 bg-[#F7F6F2] p-8 sm:p-12 lg:p-16 flex flex-col justify-between relative overflow-hidden border-b lg:border-b-0 lg:border-r border-slate-200">
        <div className="absolute top-12 right-12 text-[#2D4A3E]/30 pointer-events-none select-none text-2xl">
          ✦
        </div>
        <div className="absolute bottom-20 right-20 text-[#2D4A3E]/20 pointer-events-none select-none text-xl">
          ✱
        </div>

        {/* Top: Brand Header */}
        <div>
          <div className="flex items-center gap-3">
            <RentMateLogo size={36} />
            <div className="flex items-center gap-2">
              <span className="text-xl font-bold tracking-tight text-[#1C2826] font-sans">
                Rent<span className="text-sky-500">Mate</span>
              </span>
              <span className="text-[10px] font-mono uppercase tracking-widest text-slate-500 pl-1 font-semibold border-l border-slate-300">
                PAKISTAN WORKSPACE
              </span>
            </div>
          </div>
        </div>

        {/* Middle: Editorial Headline & Auto-Sliding Carousel */}
        <div className="my-10 space-y-8 max-w-lg">
          <div className="space-y-3">
            <span className="text-[11px] font-mono tracking-widest text-[#2D4A3E] uppercase font-semibold block">
              GEAR TO DO YOUR BEST WORK
            </span>

            <h1 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold text-[#1C2826] tracking-tight leading-[1.15]">
              Good things <br />
              start with <br />
              <span className="italic font-serif text-[#2D4A3E] font-normal">
                shared gear.
              </span>
            </h1>

            <p className="text-sm sm:text-base text-slate-600 leading-relaxed pt-1">
              Bring your creative ideas to life. Rent cinema cameras, 4K laser projectors, camping kits, and power tools across Karachi, Lahore, and Islamabad.
            </p>
          </div>

          <div className="relative pt-2">
            <div className="relative rounded-2xl overflow-hidden bg-white shadow-xl shadow-slate-900/10 border border-slate-200/80 group">
              <div className="relative aspect-[16/10] overflow-hidden bg-slate-900">
                {carouselItems.map((item, idx) => (
                  <div
                    key={item.id}
                    className={`absolute inset-0 transition-opacity duration-700 ease-in-out ${
                      idx === currentSlide ? 'opacity-100 scale-100' : 'opacity-0 scale-105 pointer-events-none'
                    }`}
                  >
                    <img
                      src={item.image}
                      alt={item.title}
                      className="w-full h-full object-cover"
                      referrerPolicy="no-referrer"
                      onError={(e) => handleItemImageError(e, item.category)}
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />
                  </div>
                ))}

                <div className="absolute top-3 left-3 z-10 flex items-center gap-1.5 px-2.5 py-1 bg-white/90 backdrop-blur-md rounded-lg text-[11px] font-bold text-slate-800 shadow-sm">
                  <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                  <span>{carouselItems[currentSlide].badge}</span>
                </div>

                <div className="absolute bottom-3 left-3 right-3 z-10 text-white flex items-end justify-between">
                  <div>
                    <span className="text-[10px] font-semibold text-sky-400 uppercase tracking-wider block">
                      {carouselItems[currentSlide].category} · {carouselItems[currentSlide].location}
                    </span>
                    <h4 className="text-sm sm:text-base font-bold text-white leading-tight truncate">
                      {carouselItems[currentSlide].title}
                    </h4>
                    <p className="text-[11px] text-slate-300 mt-0.5">
                      {carouselItems[currentSlide].tagline}
                    </p>
                  </div>
                  <div className="text-right shrink-0 pl-2">
                    <span className="text-sm font-extrabold font-mono tabular-nums text-white block">
                      {carouselItems[currentSlide].rate}
                    </span>
                  </div>
                </div>
              </div>

              <div className="p-3 bg-white border-t border-slate-100 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  {carouselItems.map((_, i) => (
                    <button
                      key={i}
                      type="button"
                      onClick={() => setCurrentSlide(i)}
                      className={`h-2 rounded-full transition-all ${
                        i === currentSlide ? 'w-8 bg-[#2D4A3E]' : 'w-2.5 bg-slate-200 hover:bg-slate-300'
                      }`}
                      aria-label={`Go to slide ${i + 1}`}
                    />
                  ))}
                  <span className="text-[10px] font-mono text-slate-400 pl-1">
                    0{currentSlide + 1} / 0{carouselItems.length}
                  </span>
                </div>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setCurrentSlide((prev) => (prev - 1 + carouselItems.length) % carouselItems.length)}
                    className="p-1 rounded-md text-slate-500 hover:text-slate-900 hover:bg-slate-100"
                    aria-label="Previous slide"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setCurrentSlide((prev) => (prev + 1) % carouselItems.length)}
                    className="p-1 rounded-md text-slate-500 hover:text-slate-900 hover:bg-slate-100"
                    aria-label="Next slide"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>

            <div className="hidden sm:flex absolute -bottom-4 -right-2 bg-[#E9EFE9] text-[#2D4A3E] border border-[#C5D7C5] rounded-xl px-3 py-1.5 shadow-md items-center gap-1.5 text-xs font-semibold">
              <Check className="w-3.5 h-3.5" />
              <span>NADRA CNIC & Escrow Protected</span>
            </div>
          </div>
        </div>

        <div className="pt-4 flex items-center justify-between text-xs text-slate-500">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-emerald-500" />
            <span>Escrow guarantee up to Rs. 200,000</span>
          </div>
          <span className="text-[11px] text-slate-400">Karachi · Lahore · Islamabad</span>
        </div>
      </div>

      {/* RIGHT COLUMN: Full Email/Password Sign-Up & Sign-In + Google Auth + Firestore Onboarding */}
      <div className="lg:w-1/2 p-8 sm:p-12 lg:p-16 flex flex-col justify-between bg-white">
        <div className="flex items-center justify-between pb-6">
          <button
            onClick={onBackToHome}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-slate-900 transition-colors"
          >
            <ChevronLeft className="w-4 h-4" />
            <span>Back to Home</span>
          </button>

          <button
            onClick={onBackToHome}
            className="text-xs font-semibold text-slate-600 hover:text-slate-900 flex items-center gap-1 transition-colors"
          >
            <span>Explore catalog</span>
            <ArrowUpRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="max-w-md w-full mx-auto my-auto space-y-5">
          {authError && (
            <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl flex items-start gap-2 text-xs text-rose-700">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{authError}</span>
            </div>
          )}

          {authNotice && (
            <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl flex items-start gap-2 text-xs text-emerald-800">
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-600" />
              <span>{authNotice}</span>
            </div>
          )}

          {/* CASE 1: Authenticated in Firebase & Profile Loaded */}
          {currentUser && !needsOnboarding ? (
            <div className="space-y-6 text-left">
              <div>
                <span className="text-xs font-mono text-slate-400 uppercase tracking-widest font-semibold">
                  ACCOUNT OVERVIEW
                </span>
                <h2 className="text-3xl font-extrabold text-slate-900 tracking-tight mt-1">
                  Signed in as {currentUser.name}
                </h2>
                <p className="text-xs text-slate-500 mt-1">
                  Your RentMate Pakistan account is synced and ready.
                </p>
              </div>

              <div className="p-5 bg-slate-50 border border-slate-200 rounded-2xl space-y-3">
                <div className="flex items-center gap-3">
                  {currentUser.avatar && !avatarError ? (
                    <img
                      src={currentUser.avatar}
                      alt={currentUser.name}
                      onError={() => setAvatarError(true)}
                      className="w-12 h-12 rounded-2xl object-cover shadow-xs ring-2 ring-sky-300"
                    />
                  ) : (
                    <div
                      className={`w-12 h-12 rounded-2xl flex items-center justify-center font-bold text-base shadow-xs ring-2 ${
                        currentUser.role === 'admin'
                          ? 'bg-amber-100 text-amber-900 ring-amber-300'
                          : currentUser.role === 'renter'
                          ? 'bg-sky-100 text-sky-800 ring-sky-300'
                          : 'bg-emerald-100 text-emerald-800 ring-emerald-300'
                      }`}
                    >
                      {currentUser.name
                        .split(' ')
                        .map((n) => n[0])
                        .join('')}
                    </div>
                  )}
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="text-sm font-bold text-slate-900">{currentUser.name}</h3>
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded ${
                          currentUser.role === 'admin'
                            ? 'bg-amber-100 text-amber-900'
                            : 'bg-sky-100 text-sky-800'
                        }`}
                      >
                        {currentUser.role === 'admin'
                          ? 'Admin Console'
                          : currentUser.role === 'renter'
                          ? 'Buyer'
                          : 'Rentor'}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500">{currentUser.email}</p>
                    <p className="text-[11px] text-slate-600 mt-0.5">
                      Location: {currentUser.city}
                      {currentUser.phone ? ` · ${currentUser.phone}` : ''}
                    </p>
                  </div>
                </div>

                <div className="pt-2 border-t border-slate-200 text-xs text-emerald-700 flex items-center gap-1.5 font-medium">
                  <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>
                    {currentUser.isIdentityVerified
                      ? `CNIC Verified (${currentUser.cnic || 'Verified'})`
                      : 'Email Verified · Account Active'}
                  </span>
                </div>
              </div>

              <div className="space-y-2 pt-2">
                <button
                  type="button"
                  onClick={onBackToHome}
                  className="w-full py-3 bg-[#2D4A3E] hover:bg-[#233B31] text-white font-bold text-xs rounded-xl transition-all shadow-md flex items-center justify-center gap-2"
                >
                  <span>Continue to Workspace</span>
                  <ArrowRight className="w-4 h-4" />
                </button>

                <button
                  type="button"
                  onClick={onLogout}
                  className="w-full py-2.5 border border-rose-200 text-rose-600 hover:bg-rose-50 font-bold text-xs rounded-xl transition-colors flex items-center justify-center gap-2"
                >
                  <LogOut className="w-4 h-4" />
                  <span>Sign Out of RentMate</span>
                </button>
              </div>
            </div>
          ) : firebaseUser && !firebaseUser.emailVerified ? (
            /* CASE 2: Email/Password Sign-Up Verification Gate */
            <div className="p-6 bg-slate-50 border border-slate-200 rounded-2xl space-y-5">
              <div className="w-12 h-12 rounded-2xl bg-sky-100 text-sky-700 flex items-center justify-center">
                <Mail className="w-6 h-6" />
              </div>

              <div>
                <span className="text-[11px] font-mono text-sky-700 uppercase tracking-widest font-bold">
                  EMAIL VERIFICATION REQUIRED
                </span>
                <h2 className="text-2xl font-extrabold text-[#1C2826] tracking-tight mt-1">
                  Verify your email address
                </h2>
                <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">
                  We sent a verification link to <strong>{firebaseUser.email}</strong>. Click the link in your inbox, then press the button below to activate your account and enter your dashboard.
                </p>
              </div>

              <div className="space-y-2.5">
                <button
                  type="button"
                  disabled={isCheckingVerification}
                  onClick={handleCheckEmailVerification}
                  className="w-full py-3 px-4 bg-[#2D4A3E] hover:bg-[#233B31] disabled:opacity-60 text-white font-bold text-xs sm:text-sm rounded-xl transition-all shadow-md flex items-center justify-center gap-2"
                >
                  {isCheckingVerification ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Checking Verification...</span>
                    </>
                  ) : (
                    <>
                      <RefreshCw className="w-4 h-4" />
                      <span>I've Verified My Email — Continue</span>
                    </>
                  )}
                </button>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={isResendingEmail}
                    onClick={handleResendVerification}
                    className="py-2.5 px-3 bg-white hover:bg-slate-100 border border-slate-200 text-slate-700 font-semibold text-xs rounded-xl transition-colors flex items-center justify-center gap-1.5"
                  >
                    {isResendingEmail ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Mail className="w-3.5 h-3.5 text-sky-600" />
                    )}
                    <span>Resend Link</span>
                  </button>

                  <button
                    type="button"
                    onClick={onLogout}
                    className="py-2.5 px-3 bg-white hover:bg-rose-50 border border-rose-200 text-rose-600 font-semibold text-xs rounded-xl transition-colors flex items-center justify-center gap-1.5"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    <span>Sign Out</span>
                  </button>
                </div>
              </div>
            </div>
          ) : firebaseUser && needsOnboarding ? (
            /* CASE 3: Verified Firebase User -> Complete Firestore Profile */
            <div className="space-y-5">
              <div>
                <span className="text-xs font-mono text-emerald-600 uppercase tracking-widest font-semibold">
                  STEP 2 / COMPLETE PROFILE
                </span>
                <h2 className="text-3xl font-extrabold text-[#1C2826] tracking-tight mt-1">
                  Set up your account.
                </h2>
                <p className="text-xs text-slate-500 mt-1">
                  Signed in as <strong>{firebaseUser.email}</strong>. Choose your role and city in Pakistan to finish setting up your account.
                </p>
              </div>

              <form onSubmit={handleOnboardingSubmit} className="space-y-3.5">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Full Legal Name *
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={100}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Shazeb Ahmed"
                    className="w-full px-3.5 py-2.5 text-xs bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#2D4A3E]"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Phone (+92) *
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={30}
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="+92 300 1234567"
                      className="w-full px-3.5 py-2 text-xs bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#2D4A3E]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      City in Pakistan *
                    </label>
                    <select
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#2D4A3E]"
                    >
                      <option value="Karachi">Karachi</option>
                      <option value="Lahore">Lahore</option>
                      <option value="Islamabad">Islamabad</option>
                      <option value="Rawalpindi">Rawalpindi</option>
                      <option value="Peshawar">Peshawar</option>
                      <option value="Faisalabad">Faisalabad</option>
                      <option value="Multan">Multan</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    CNIC Number (Optional for Escrow)
                  </label>
                  <input
                    type="text"
                    maxLength={30}
                    value={cnic}
                    onChange={(e) => setCnic(e.target.value)}
                    placeholder="42201-XXXXXXX-X"
                    className="w-full px-3.5 py-2 text-xs bg-white border border-slate-200 rounded-xl font-mono focus:outline-none focus:ring-2 focus:ring-[#2D4A3E]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Account Type *
                  </label>
                  <div className="grid grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={() => setRole('renter')}
                      className={`p-3 rounded-xl border text-left transition-colors ${
                        role === 'renter'
                          ? 'border-[#2D4A3E] bg-[#2D4A3E] text-white font-bold'
                          : 'border-slate-200 bg-slate-50 text-slate-700'
                      }`}
                    >
                      <span className="block text-xs font-bold">Buyer</span>
                      <span
                        className={`text-[10px] block ${
                          role === 'renter' ? 'text-slate-300' : 'text-slate-500'
                        }`}
                      >
                        Rent gear & cameras
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setRole('owner')}
                      className={`p-3 rounded-xl border text-left transition-colors ${
                        role === 'owner'
                          ? 'border-[#2D4A3E] bg-[#2D4A3E] text-white font-bold'
                          : 'border-slate-200 bg-slate-50 text-slate-700'
                      }`}
                    >
                      <span className="block text-xs font-bold">Rentor</span>
                      <span
                        className={`text-[10px] block ${
                          role === 'owner' ? 'text-slate-300' : 'text-slate-500'
                        }`}
                      >
                        List gear & earn PKR
                      </span>
                    </button>
                  </div>
                </div>

                <div className="flex items-center gap-2 pt-2">
                  <button
                    type="button"
                    onClick={onLogout}
                    className="px-4 py-3 border border-slate-200 text-slate-600 hover:bg-slate-50 font-semibold text-xs rounded-xl"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isSavingProfile}
                    className="flex-1 py-3 px-4 bg-[#2D4A3E] hover:bg-[#233B31] disabled:opacity-60 text-white font-bold text-xs sm:text-sm rounded-xl transition-all shadow-md flex items-center justify-center gap-2"
                  >
                    {isSavingProfile ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>Saving Profile...</span>
                      </>
                    ) : (
                      <>
                        <span>Save & Enter Workspace</span>
                        <ArrowUpRight className="w-4 h-4" />
                      </>
                    )}
                  </button>
                </div>
              </form>
            </div>
          ) : (
            /* CASE 4: Not Signed In -> Full Email/Password Form Box + Google Sign-In */
            <div className="space-y-5">
              <div>
                <span className="text-xs font-mono text-slate-400 uppercase tracking-widest font-semibold">
                  {mode === 'signup' ? '01 / CREATE ACCOUNT' : '01 / SIGN IN'}
                </span>

                <h2 className="text-3xl font-extrabold text-[#1C2826] tracking-tight mt-1">
                  {mode === 'signup' ? 'Create your account.' : 'Welcome back.'}
                </h2>

                <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                  {mode === 'signup'
                    ? 'Sign up with your email to rent verified gear or list your equipment on RentMate Pakistan.'
                    : 'Sign in with your email and password or continue with Google.'}
                </p>
              </div>

              {/* Clean Full Auth Box */}
              <div className="p-5 sm:p-6 bg-slate-50/70 border border-slate-200 rounded-2xl space-y-4">
                {/* Mode Switch Tabs */}
                <div className="grid grid-cols-2 p-1 bg-slate-200/70 rounded-xl text-xs font-semibold">
                  <button
                    type="button"
                    onClick={() => {
                      setMode('signin');
                      setAuthError(null);
                      setAuthNotice(null);
                    }}
                    className={`py-2 rounded-lg transition-all ${
                      mode === 'signin'
                        ? 'bg-white text-slate-900 shadow-xs font-bold'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Sign In
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMode('signup');
                      setAuthError(null);
                      setAuthNotice(null);
                    }}
                    className={`py-2 rounded-lg transition-all ${
                      mode === 'signup'
                        ? 'bg-white text-slate-900 shadow-xs font-bold'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Create Account
                  </button>
                </div>

                <form onSubmit={handleEmailAuthSubmit} className="space-y-3">
                  {mode === 'signup' && (
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Full Legal Name *
                      </label>
                      <input
                        type="text"
                        required
                        maxLength={100}
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="e.g. Shazeb Ahmed"
                        className="w-full px-3.5 py-2.5 text-xs bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#2D4A3E]"
                      />
                    </div>
                  )}

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Email Address *
                    </label>
                    <div className="relative">
                      <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="name@example.com"
                        className="w-full pl-9 pr-3.5 py-2.5 text-xs bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#2D4A3E]"
                      />
                    </div>
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="block text-xs font-semibold text-slate-700">
                        Password *
                      </label>
                      {mode === 'signin' && (
                        <button
                          type="button"
                          onClick={handleForgotPassword}
                          className="text-[11px] font-semibold text-[#2D4A3E] hover:underline"
                        >
                          Forgot password?
                        </button>
                      )}
                    </div>
                    <div className="relative">
                      <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type={showPassword ? 'text' : 'password'}
                        required
                        minLength={6}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder={mode === 'signup' ? 'Create password (min 6 characters)' : 'Enter your password'}
                        className="w-full pl-9 pr-9 py-2.5 text-xs bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#2D4A3E]"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  {mode === 'signup' && (
                    <>
                      <div className="grid grid-cols-2 gap-2.5">
                        <div>
                          <label className="block text-xs font-semibold text-slate-700 mb-1">
                            Phone (+92) *
                          </label>
                          <input
                            type="text"
                            required
                            maxLength={30}
                            value={phone}
                            onChange={(e) => setPhone(e.target.value)}
                            placeholder="+92 300 1234567"
                            className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#2D4A3E]"
                          />
                        </div>

                        <div>
                          <label className="block text-xs font-semibold text-slate-700 mb-1">
                            City *
                          </label>
                          <select
                            value={city}
                            onChange={(e) => setCity(e.target.value)}
                            className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#2D4A3E]"
                          >
                            <option value="Karachi">Karachi</option>
                            <option value="Lahore">Lahore</option>
                            <option value="Islamabad">Islamabad</option>
                            <option value="Rawalpindi">Rawalpindi</option>
                            <option value="Peshawar">Peshawar</option>
                            <option value="Faisalabad">Faisalabad</option>
                            <option value="Multan">Multan</option>
                          </select>
                        </div>
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          CNIC Number (Optional)
                        </label>
                        <input
                          type="text"
                          maxLength={30}
                          value={cnic}
                          onChange={(e) => setCnic(e.target.value)}
                          placeholder="42201-XXXXXXX-X"
                          className="w-full px-3.5 py-2 text-xs bg-white border border-slate-200 rounded-xl font-mono focus:outline-none focus:ring-2 focus:ring-[#2D4A3E]"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                          I want to join as *
                        </label>
                        <div className="grid grid-cols-2 gap-2.5">
                          <button
                            type="button"
                            onClick={() => setRole('renter')}
                            className={`p-2.5 rounded-xl border text-left transition-colors ${
                              role === 'renter'
                                ? 'border-[#2D4A3E] bg-[#2D4A3E] text-white font-bold'
                                : 'border-slate-200 bg-white text-slate-700'
                            }`}
                          >
                            <span className="block text-xs font-bold">Buyer</span>
                            <span
                              className={`text-[10px] block ${
                                role === 'renter' ? 'text-slate-300' : 'text-slate-500'
                              }`}
                            >
                              Rent gear & cameras
                            </span>
                          </button>

                          <button
                            type="button"
                            onClick={() => setRole('owner')}
                            className={`p-2.5 rounded-xl border text-left transition-colors ${
                              role === 'owner'
                                ? 'border-[#2D4A3E] bg-[#2D4A3E] text-white font-bold'
                                : 'border-slate-200 bg-white text-slate-700'
                            }`}
                          >
                            <span className="block text-xs font-bold">Rentor</span>
                            <span
                              className={`text-[10px] block ${
                                role === 'owner' ? 'text-slate-300' : 'text-slate-500'
                              }`}
                            >
                              List gear & earn PKR
                            </span>
                          </button>
                        </div>
                      </div>
                    </>
                  )}

                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="w-full py-3 px-4 bg-[#2D4A3E] hover:bg-[#233B31] disabled:opacity-60 text-white font-bold text-xs sm:text-sm rounded-xl transition-all shadow-md flex items-center justify-center gap-2 mt-1"
                  >
                    {isSubmitting ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>{mode === 'signup' ? 'Creating Account...' : 'Signing In...'}</span>
                      </>
                    ) : (
                      <>
                        <span>{mode === 'signup' ? 'Create Account with Email' : 'Sign In with Email'}</span>
                        <ArrowRight className="w-4 h-4" />
                      </>
                    )}
                  </button>
                </form>

                {/* Divider */}
                <div className="relative flex items-center py-1">
                  <div className="flex-grow border-t border-slate-200" />
                  <span className="shrink mx-3 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    or
                  </span>
                  <div className="flex-grow border-t border-slate-200" />
                </div>

                {/* Continue with Google */}
                <button
                  type="button"
                  disabled={isGoogleLoading}
                  onClick={handleGoogleSignIn}
                  className="w-full py-2.5 px-4 bg-white hover:bg-slate-50 disabled:opacity-60 text-slate-800 text-xs font-bold rounded-xl border border-slate-200 hover:border-slate-300 transition-all flex items-center justify-center gap-2.5 shadow-xs"
                >
                  {isGoogleLoading ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin text-[#2D4A3E]" />
                      <span>Connecting to Google...</span>
                    </>
                  ) : (
                    <>
                      <svg className="w-4 h-4" viewBox="0 0 24 24">
                        <path
                          fill="#4285F4"
                          d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                        />
                        <path
                          fill="#34A853"
                          d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                        />
                        <path
                          fill="#FBBC05"
                          d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
                        />
                        <path
                          fill="#EA4335"
                          d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
                        />
                      </svg>
                      <span>Continue with Google</span>
                    </>
                  )}
                </button>

                {/* Switch between Sign In and Create Account */}
                <p className="text-center text-xs text-slate-600 pt-1">
                  {mode === 'signup' ? (
                    <>
                      Already have an account?{' '}
                      <button
                        type="button"
                        onClick={() => {
                          setMode('signin');
                          setAuthError(null);
                          setAuthNotice(null);
                        }}
                        className="font-bold text-[#2D4A3E] hover:underline"
                      >
                        Continue to log in
                      </button>
                    </>
                  ) : (
                    <>
                      Don&apos;t have an account?{' '}
                      <button
                        type="button"
                        onClick={() => {
                          setMode('signup');
                          setAuthError(null);
                          setAuthNotice(null);
                        }}
                        className="font-bold text-[#2D4A3E] hover:underline"
                      >
                        Sign up with email
                      </button>
                    </>
                  )}
                </p>
              </div>
            </div>
          )}
        </div>

        <div className="pt-6 text-center">
          <p className="text-[11px] text-slate-400">
            RentMate Pakistan · Escrow & Identity Protected
          </p>
        </div>
      </div>
    </div>
  );
};
