import React, { useState, useEffect } from 'react';
import { 
  User, 
  ShieldCheck, 
  Calendar, 
  Clock, 
  MapPin, 
  CheckCircle, 
  PlusCircle, 
  ChevronRight, 
  Check, 
  X, 
  Star, 
  AlertCircle,
  Truck,
  DollarSign,
  PackageCheck,
  RotateCcw,
  LogOut,
  LogIn,
  LayoutDashboard,
  Search,
  Package,
  Receipt,
  FileText,
  Lock,
  ArrowRight,
  Sparkles,
  PhoneCall,
  CheckCircle2,
  Download,
  RefreshCw,
  Loader2,
  Save,
  Camera,
  Pencil,
  Trash2,
  CreditCard,
  Smartphone,
  Wallet
} from 'lucide-react';
import { UserAccount, Booking, RentalItem, PaymentRecord } from '../types/rental';
import { resolveImageUrl, handleItemImageError } from '../utils/imageAssets';

interface UserProfileProps {
  currentUser: UserAccount | null;
  onLogout: () => void;
  onOpenAuth: (mode?: 'signin' | 'signup') => void;
  bookings: Booking[];
  payments?: PaymentRecord[];
  myListings: RentalItem[];
  availableItems?: RentalItem[];
  onSelectItem?: (item: RentalItem) => void;
  onNavigateToBrowse?: () => void;
  onOpenLifecycleModal: (booking: Booking) => void;
  onOpenAddItem: () => void;
  onEditItem?: (item: RentalItem) => void;
  onDeleteItem?: (itemId: string) => Promise<void> | void;
  onAcceptBookingRequest: (bookingId: string) => void;
  onRejectBookingRequest: (bookingId: string) => void;
  onCancelBooking?: (bookingId: string) => Promise<void> | void;
  onDeleteBooking?: (bookingId: string) => Promise<void> | void;
  onToggleInstantBook: (itemId: string) => void;
  onUpdateProfile?: (updates: {
    name: string;
    phone: string;
    cnic: string;
    city: string;
    bio?: string;
    avatar?: string;
    role?: 'renter' | 'owner';
  }) => Promise<void>;
  onSwitchRole?: (nextRole: 'renter' | 'owner') => Promise<void>;
  defaultSubTab?: 'dashboard' | 'bookings' | 'listings' | 'payments' | 'profile';
}

export const UserProfile: React.FC<UserProfileProps> = ({
  currentUser,
  onLogout,
  onOpenAuth,
  bookings,
  payments = [],
  myListings,
  availableItems = [],
  onSelectItem,
  onNavigateToBrowse,
  onOpenLifecycleModal,
  onOpenAddItem,
  onEditItem,
  onDeleteItem,
  onAcceptBookingRequest,
  onRejectBookingRequest,
  onCancelBooking,
  onDeleteBooking,
  onToggleInstantBook,
  onUpdateProfile,
  onSwitchRole,
  defaultSubTab,
}) => {
  const isBuyer = currentUser?.role === 'renter';
  const isRentor = currentUser?.role === 'owner';

  // Choose appropriate initial tab
  const initialTab = defaultSubTab || (isBuyer ? 'dashboard' : 'listings');
  const [activeTab, setActiveTab] = useState<'dashboard' | 'bookings' | 'listings' | 'payments' | 'profile'>(initialTab);
  const [bookingFilter, setBookingFilter] = useState<'all' | 'active' | 'history'>('all');
  const [listingSubView, setListingSubView] = useState<'items' | 'requests' | 'availability'>('items');
  const [receiptToast, setReceiptToast] = useState<string | null>(null);
  const [isSwitchingRole, setIsSwitchingRole] = useState(false);
  const [busyActionId, setBusyActionId] = useState<string | null>(null);

  // Controlled Personal Information form states
  const [profileName, setProfileName] = useState(currentUser?.name || '');
  const [profilePhone, setProfilePhone] = useState(currentUser?.phone || '');
  const [profileCnic, setProfileCnic] = useState(currentUser?.cnic || '');
  const [profileCity, setProfileCity] = useState(currentUser?.city || 'Karachi, Pakistan');
  const [profileBio, setProfileBio] = useState(currentUser?.bio || '');
  const [profileAvatar, setProfileAvatar] = useState(currentUser?.avatar || '');
  const [profileRole, setProfileRole] = useState<'renter' | 'owner'>(
    currentUser?.role === 'owner' ? 'owner' : 'renter'
  );
  const [isSavingProfile, setIsSavingProfile] = useState(false);
  const [profileSavedMsg, setProfileSavedMsg] = useState<string | null>(null);
  const [profileErrorMsg, setProfileErrorMsg] = useState<string | null>(null);
  const [headerAvatarError, setHeaderAvatarError] = useState(false);
  const [previewAvatarError, setPreviewAvatarError] = useState(false);

  useEffect(() => {
    setHeaderAvatarError(false);
  }, [currentUser?.avatar]);

  useEffect(() => {
    setPreviewAvatarError(false);
  }, [profileAvatar]);

  useEffect(() => {
    if (defaultSubTab) {
      if (isBuyer && defaultSubTab === 'listings') {
        setActiveTab('dashboard');
      } else if (isRentor && defaultSubTab === 'dashboard') {
        setActiveTab('listings');
      } else {
        setActiveTab(defaultSubTab);
      }
    }
  }, [defaultSubTab, isBuyer, isRentor]);

  useEffect(() => {
    if (currentUser) {
      setProfileName(currentUser.name || '');
      setProfilePhone(currentUser.phone || '');
      setProfileCnic(currentUser.cnic || '');
      setProfileCity(currentUser.city || 'Karachi, Pakistan');
      setProfileBio(currentUser.bio || '');
      setProfileAvatar(currentUser.avatar || '');
      setProfileRole(currentUser.role === 'owner' ? 'owner' : 'renter');
    }
  }, [currentUser]);

  // If user is not logged in, show clean Sign In prompt page
  if (!currentUser) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-16 text-center space-y-6">
        <div className="w-16 h-16 rounded-2xl bg-sky-100 text-sky-700 flex items-center justify-center mx-auto shadow-sm">
          <User className="w-8 h-8" />
        </div>
        <div>
          <h2 className="text-2xl font-bold text-slate-900">Please Sign In to Access Your Dashboard</h2>
          <p className="text-xs text-slate-500 max-w-md mx-auto mt-1">
            Track your equipment bookings, view pickup codes, manage your listings, and check escrow security deposits in Pakistan.
          </p>
        </div>
        <div className="flex items-center justify-center gap-3">
          <button
            onClick={() => onOpenAuth('signin')}
            className="px-6 py-2.5 bg-[#08101E] hover:bg-slate-800 text-white font-bold text-xs rounded-xl shadow-sm flex items-center gap-2"
          >
            <LogIn className="w-4 h-4 text-sky-400" />
            <span>Sign In</span>
          </button>
          <button
            onClick={() => onOpenAuth('signup')}
            className="px-6 py-2.5 bg-sky-600 hover:bg-sky-500 text-white font-bold text-xs rounded-xl shadow-sm"
          >
            Create New Account
          </button>
        </div>
      </div>
    );
  }

  // Filter bookings & payments based on active role (Buyer vs Rentor)
  const myBookings = bookings.filter(b =>
    isRentor ? b.ownerId === currentUser.id : b.renterId === currentUser.id
  );
  const activeBookings = myBookings.filter(b => b.status !== 'Completed' && b.status !== 'Cancelled');
  const completedBookings = myBookings.filter(b => b.status === 'Completed');

  const buyerPayments = payments.filter(p => p.buyerId === currentUser.id);
  const ownerPayments = payments.filter(p => p.ownerId === currentUser.id);
  const myPayments = isRentor ? ownerPayments : buyerPayments;

  const buyerPaymentBookingIds = new Set(buyerPayments.map(p => p.bookingId));
  const ownerPaymentBookingIds = new Set(ownerPayments.map(p => p.bookingId));

  // Buyer KPI stats (updates immediately on advance payment + preserves older bookings)
  const totalBuyerSpent =
    buyerPayments
      .filter(p => p.status !== 'Refunded')
      .reduce((sum, p) => sum + (p.amount || 0), 0) +
    bookings
      .filter(b => b.renterId === currentUser.id && b.status !== 'Cancelled' && !buyerPaymentBookingIds.has(b.id))
      .reduce((sum, b) => sum + (b.totalPaid || 0), 0);
  const activeEscrowDeposits = activeBookings.reduce((sum, b) => sum + (b.securityDeposit || 0), 0);

  // Filter bookings for current user as owner / rentor
  const incomingBookingRequests = bookings.filter(
    b => b.ownerId === currentUser.id && b.status === 'Pending Approval'
  );

  // Total Earnings calculation in PKR for rentor (updates immediately when buyer pays advance)
  const totalOwnerEarnings =
    ownerPayments
      .filter(p => p.status !== 'Refunded')
      .reduce((sum, p) => sum + (p.rentalEarning || 0), 0) +
    bookings
      .filter(b => b.ownerId === currentUser.id && b.status !== 'Cancelled' && !ownerPaymentBookingIds.has(b.id))
      .reduce((sum, b) => sum + (b.rentalSubtotal || 0), 0);

  const formatPaidTimestamp = (iso?: string) => {
    if (!iso) return 'Just now';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso;
    return d.toLocaleString('en-PK', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    });
  };

  const runBusyAction = async (id: string, fn: () => Promise<void> | void) => {
    setBusyActionId(id);
    try {
      await fn();
    } catch (err: any) {
      setReceiptToast(err?.message || 'Action failed. Please try again.');
      setTimeout(() => setReceiptToast(null), 4000);
    } finally {
      setBusyActionId(null);
    }
  };

  const handleDownloadReceipt = (bookingId: string) => {
    setReceiptToast(`Official RentMate Escrow receipt generated for ${bookingId}. Sent to ${currentUser.email}.`);
    setTimeout(() => {
      setReceiptToast(null);
    }, 4500);
  };

  const handleRoleToggle = async () => {
    if (!onSwitchRole) return;
    setIsSwitchingRole(true);
    try {
      const nextRole = isBuyer ? 'owner' : 'renter';
      await onSwitchRole(nextRole);
    } finally {
      setIsSwitchingRole(false);
    }
  };

  const handleAvatarUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setProfileErrorMsg(null);
    if (!file.type.startsWith('image/')) {
      setProfileErrorMsg('Please choose a valid image file (PNG, JPG, WEBP).');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setProfileErrorMsg('Profile image must be smaller than 10MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = (ev) => {
      const rawUrl = ev.target?.result;
      if (typeof rawUrl !== 'string') return;
      const img = new Image();
      img.onload = () => {
        const maxDim = 320;
        let width = img.width;
        let height = img.height;
        if (width > maxDim || height > maxDim) {
          if (width >= height) {
            height = Math.round((height * maxDim) / width);
            width = maxDim;
          } else {
            width = Math.round((width * maxDim) / height);
            height = maxDim;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        ctx.drawImage(img, 0, 0, width, height);
        const compressed = canvas.toDataURL('image/jpeg', 0.72);
        if (compressed.length > 140000) {
          setProfileErrorMsg('Profile photo is too large after compression. Please pick another image.');
          return;
        }
        setProfileAvatar(compressed);
      };
      img.src = rawUrl;
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleProfileSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onUpdateProfile) return;
    setProfileSavedMsg(null);
    setProfileErrorMsg(null);
    setIsSavingProfile(true);
    try {
      await onUpdateProfile({
        name: profileName.trim() || currentUser.name,
        phone: profilePhone.trim(),
        cnic: profileCnic.trim(),
        city: profileCity.trim() || currentUser.city,
        bio: profileBio.trim(),
        avatar: profileAvatar,
        role: profileRole,
      });
      setProfileSavedMsg('Profile settings saved successfully.');
      setTimeout(() => setProfileSavedMsg(null), 4000);
    } catch (err: any) {
      setProfileErrorMsg(err?.message || 'Unable to save profile changes. Please try again.');
    } finally {
      setIsSavingProfile(false);
    }
  };

  return (
    <div className="w-full max-w-[1800px] mx-auto px-4 sm:px-6 lg:px-10 xl:px-14 py-8 space-y-8">
      
      {/* Toast Notification */}
      {receiptToast && (
        <div className="fixed bottom-6 right-6 z-50 bg-[#08101E] text-white text-xs px-4 py-3 rounded-xl shadow-2xl border border-sky-500/40 flex items-center gap-2 animate-bounce">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{receiptToast}</span>
        </div>
      )}

      {/* User Header Profile Card */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6">
          
          <div className="flex items-center gap-4">
            {currentUser.avatar && !headerAvatarError ? (
              <img
                src={currentUser.avatar}
                alt={currentUser.name}
                onError={() => setHeaderAvatarError(true)}
                className="w-14 h-14 rounded-2xl object-cover shadow-xs ring-2 ring-slate-100 shrink-0"
              />
            ) : (
              <div className={`w-14 h-14 rounded-2xl flex items-center justify-center font-bold text-lg shadow-xs ring-2 ring-slate-100 shrink-0 ${
                isBuyer ? 'bg-sky-100 text-sky-800' : 'bg-emerald-100 text-emerald-800'
              }`}>
                {currentUser.name.split(' ').map(n => n[0]).join('')}
              </div>
            )}
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-xl font-bold text-slate-900">{currentUser.name}</h1>
                <span className={`inline-flex items-center text-[11px] font-bold px-2 py-0.5 rounded ${
                  isBuyer ? 'bg-sky-100 text-sky-800' : 'bg-emerald-100 text-emerald-800'
                }`}>
                  {isBuyer ? 'Buyer Account' : 'Rentor Account'}
                </span>
                {currentUser.isIdentityVerified && (
                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded">
                    <ShieldCheck className="w-3.5 h-3.5" />
                    <span>CNIC Verified</span>
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-500 mt-1 flex items-center gap-2 flex-wrap">
                <span>{currentUser.city}</span>
                <span>·</span>
                <span>Member since {currentUser.memberSince}</span>
                <span>·</span>
                <span className="font-semibold text-slate-800">★ {currentUser.rating.toFixed(2)} Rating</span>
              </p>
              <p className="text-xs text-slate-600 mt-1 max-w-xl">
                {currentUser.bio}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 self-start sm:self-center">
            {onSwitchRole && (
              <button
                type="button"
                disabled={isSwitchingRole}
                onClick={handleRoleToggle}
                className="px-3.5 py-2 border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-semibold rounded-lg transition-colors flex items-center gap-1.5 disabled:opacity-60"
              >
                <RefreshCw className={`w-3.5 h-3.5 text-sky-600 ${isSwitchingRole ? 'animate-spin' : ''}`} />
                <span>{isBuyer ? 'Switch to Rentor' : 'Switch to Buyer'}</span>
              </button>
            )}

            {/* Buyer: Explore Gear to Rent; Rentor: Add New Listing */}
            {isBuyer ? (
              <button
                onClick={onNavigateToBrowse}
                className="px-4 py-2 bg-sky-600 hover:bg-sky-500 text-white text-xs font-semibold rounded-lg transition-colors flex items-center gap-1.5 shadow-sm"
              >
                <Search className="w-3.5 h-3.5" />
                <span>Explore Gear to Rent</span>
              </button>
            ) : (
              <button
                onClick={onOpenAddItem}
                className="px-4 py-2 bg-[#08101E] hover:bg-slate-800 text-white text-xs font-semibold rounded-lg transition-colors flex items-center gap-1.5 shadow-sm"
              >
                <PlusCircle className="w-3.5 h-3.5 text-sky-400" />
                <span>+ Add New Listing</span>
              </button>
            )}

            {/* Log Out button */}
            <button
              onClick={onLogout}
              className="px-3.5 py-2 border border-rose-200 hover:bg-rose-50 text-rose-600 text-xs font-semibold rounded-lg transition-colors flex items-center gap-1.5"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Log Out</span>
            </button>
          </div>

        </div>

        {/* Primary Tab Switcher */}
        <div className="flex items-center gap-2 mt-6 pt-6 border-t border-slate-100 overflow-x-auto">
          
          {/* TAB 1 FOR BUYER: DEDICATED BUYER DASHBOARD */}
          {isBuyer && (
            <button
              onClick={() => setActiveTab('dashboard')}
              className={`px-4 py-2 text-xs font-semibold rounded-lg transition-colors flex items-center gap-2 shrink-0 ${
                activeTab === 'dashboard'
                  ? 'bg-[#08101E] text-white shadow-sm'
                  : 'bg-slate-100 text-slate-600 hover:text-slate-900'
              }`}
            >
              <LayoutDashboard className="w-3.5 h-3.5 text-sky-400" />
              <span>Buyer Dashboard</span>
            </button>
          )}

          {/* TAB FOR RENTOR: MY LISTINGS & INVENTORY (Hidden for Buyer!) */}
          {isRentor && (
            <button
              onClick={() => setActiveTab('listings')}
              className={`px-4 py-2 text-xs font-semibold rounded-lg transition-colors flex items-center gap-2 shrink-0 ${
                activeTab === 'listings'
                  ? 'bg-[#08101E] text-white shadow-sm'
                  : 'bg-slate-100 text-slate-600 hover:text-slate-900'
              }`}
            >
              <Package className="w-3.5 h-3.5 text-amber-400" />
              <span>My Listings & Inventory</span>
              {incomingBookingRequests.length > 0 && (
                <span className="text-[10px] font-bold px-1.5 py-0.2 bg-amber-500 text-white rounded animate-pulse">
                  {incomingBookingRequests.length} new
                </span>
              )}
            </button>
          )}

          {/* MY BOOKINGS / RENTALS (Common to both, customized text) */}
          <button
            onClick={() => setActiveTab('bookings')}
            className={`px-4 py-2 text-xs font-semibold rounded-lg transition-colors flex items-center gap-2 shrink-0 ${
              activeTab === 'bookings'
                ? 'bg-[#08101E] text-white shadow-sm'
                : 'bg-slate-100 text-slate-600 hover:text-slate-900'
            }`}
          >
            <span>{isBuyer ? 'My Rentals & Pickups' : 'Rentor Bookings'}</span>
            {activeBookings.length > 0 && (
              <span className={`text-[10px] font-bold px-1.5 py-0.2 rounded ${
                activeTab === 'bookings' ? 'bg-sky-500 text-white' : 'bg-slate-200 text-slate-700'
              }`}>
                {activeBookings.length}
              </span>
            )}
          </button>

          {/* PAYMENT HISTORY TAB */}
          <button
            onClick={() => setActiveTab('payments')}
            className={`px-4 py-2 text-xs font-semibold rounded-lg transition-colors flex items-center gap-2 shrink-0 ${
              activeTab === 'payments'
                ? 'bg-[#08101E] text-white shadow-sm'
                : 'bg-slate-100 text-slate-600 hover:text-slate-900'
            }`}
          >
            <Wallet className="w-3.5 h-3.5 text-emerald-400" />
            <span>Payment History</span>
            {myPayments.length > 0 && (
              <span className={`text-[10px] font-bold px-1.5 py-0.2 rounded ${
                activeTab === 'payments' ? 'bg-emerald-500 text-white' : 'bg-slate-200 text-slate-700'
              }`}>
                {myPayments.length}
              </span>
            )}
          </button>

          {/* TAB 3: PERSONAL INFORMATION */}
          <button
            onClick={() => setActiveTab('profile')}
            className={`px-4 py-2 text-xs font-semibold rounded-lg transition-colors shrink-0 ${
              activeTab === 'profile'
                ? 'bg-[#08101E] text-white shadow-sm'
                : 'bg-slate-100 text-slate-600 hover:text-slate-900'
            }`}
          >
            Personal Information & CNIC
          </button>
        </div>

      </div>

      {/* ============================================================== */}
      {/* VIEW: DEDICATED PROPER BUYER DASHBOARD                         */}
      {/* (NO Booking Requests, NO All Gear Listings, NO Blockouts!)    */}
      {/* ============================================================== */}
      {isBuyer && activeTab === 'dashboard' && (
        <div className="space-y-8">
          
          {/* Welcome & Security Banner */}
          <div className="bg-gradient-to-r from-[#08101E] via-slate-900 to-sky-950 text-white rounded-2xl p-6 sm:p-8 shadow-md relative overflow-hidden border border-slate-800">
            <div className="relative z-10 max-w-2xl space-y-3">
              <div className="inline-flex items-center gap-2 px-3 py-1 bg-sky-500/20 text-sky-300 rounded-full text-xs font-semibold border border-sky-400/30">
                <ShieldCheck className="w-3.5 h-3.5 text-sky-400" />
                <span>Verified Buyer Hub · 100% Escrow Protection</span>
              </div>
              <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
                Welcome back, {currentUser.name}!
              </h2>
              <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                Manage your active gear hires in Pakistan, track pickup inspection PIN codes, check security deposits held in safe escrow, and download verified digital receipts.
              </p>
              <div className="pt-2 flex items-center gap-3">
                <button
                  onClick={onNavigateToBrowse}
                  className="px-4 py-2 bg-sky-500 hover:bg-sky-400 text-white text-xs font-bold rounded-xl transition-colors shadow-sm flex items-center gap-2"
                >
                  <Search className="w-3.5 h-3.5" />
                  <span>Browse Equipment in {currentUser.city.split(',')[0]}</span>
                </button>
                <button
                  onClick={() => setActiveTab('bookings')}
                  className="px-4 py-2 bg-white/10 hover:bg-white/15 text-white text-xs font-semibold rounded-xl transition-colors border border-white/20"
                >
                  View All Active Rentals ({activeBookings.length})
                </button>
              </div>
            </div>

            {/* Subtle background decoration */}
            <div className="absolute right-0 bottom-0 opacity-10 pointer-events-none translate-x-12 translate-y-12">
              <LayoutDashboard className="w-96 h-96 text-sky-300" />
            </div>
          </div>

          {/* 4 KPI Metrics for Buyer (PKR) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            
            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
              <div className="flex items-center justify-between text-slate-400">
                <span className="text-xs font-semibold uppercase tracking-wider">Active Gear Rented</span>
                <PackageCheck className="w-5 h-5 text-sky-500" />
              </div>
              <p className="text-2xl font-bold font-mono text-slate-900 mt-2">
                {activeBookings.length} {activeBookings.length === 1 ? 'Item' : 'Items'}
              </p>
              <span className="text-[11px] text-emerald-600 font-medium flex items-center gap-1 mt-1">
                <CheckCircle className="w-3 h-3" />
                <span>Inspected & in hand / ready</span>
              </span>
            </div>

            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
              <div className="flex items-center justify-between text-slate-400">
                <span className="text-xs font-semibold uppercase tracking-wider">Total Spent (PKR)</span>
                <DollarSign className="w-5 h-5 text-indigo-500" />
              </div>
              <p className="text-2xl font-bold font-mono text-slate-900 mt-2">
                Rs. {totalBuyerSpent.toLocaleString()}
              </p>
              <button
                type="button"
                onClick={() => setActiveTab('payments')}
                className="text-[11px] text-sky-600 hover:text-sky-700 font-medium mt-1 flex items-center gap-1"
              >
                <span>
                  {buyerPayments[0]
                    ? `Latest: ${buyerPayments[0].maskedAccount}`
                    : `Across ${myBookings.length} verified bookings`}
                </span>
                <ChevronRight className="w-3 h-3" />
              </button>
            </div>

            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
              <div className="flex items-center justify-between text-slate-400">
                <span className="text-xs font-semibold uppercase tracking-wider">Escrow Security Deposits</span>
                <Lock className="w-5 h-5 text-amber-500" />
              </div>
              <p className="text-2xl font-bold font-mono text-slate-900 mt-2">
                Rs. {activeEscrowDeposits.toLocaleString()}
              </p>
              <span className="text-[11px] text-amber-600 font-medium flex items-center gap-1 mt-1">
                <ShieldCheck className="w-3 h-3" />
                <span>100% Refundable upon return</span>
              </span>
            </div>

            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
              <div className="flex items-center justify-between text-slate-400">
                <span className="text-xs font-semibold uppercase tracking-wider">Buyer Reliability</span>
                <Star className="w-5 h-5 text-amber-400 fill-amber-400" />
              </div>
              <p className="text-2xl font-bold font-mono text-slate-900 mt-2">
                {currentUser.rating.toFixed(2)} ★
              </p>
              <span className="text-[11px] text-sky-600 font-medium mt-1 block">
                100% On-Time Returns Record
              </span>
            </div>

          </div>

          {/* ACTIVE RENTALS SECTION */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                  <span>Current Active Hires & Pickups</span>
                  <span className="text-xs px-2 py-0.5 rounded-full bg-sky-100 text-sky-800 font-semibold font-mono">
                    {activeBookings.length}
                  </span>
                </h3>
                <p className="text-xs text-slate-500">
                  Equipment currently in your possession or scheduled for pickup handoff.
                </p>
              </div>

              {activeBookings.length > 0 && (
                <button
                  onClick={() => setActiveTab('bookings')}
                  className="text-xs font-semibold text-sky-600 hover:text-sky-700 flex items-center gap-1"
                >
                  <span>Detailed Tracker</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {activeBookings.length === 0 ? (
              <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center space-y-4">
                <div className="w-12 h-12 rounded-xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto">
                  <Package className="w-6 h-6" />
                </div>
                <div>
                  <h4 className="text-sm font-bold text-slate-800">No Gear Currently on Hire</h4>
                  <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto">
                    You do not have any active equipment rentals right now. Browse top-rated cameras, drones, cinema lighting, and audio rigs across Pakistan.
                  </p>
                </div>
                <button
                  onClick={onNavigateToBrowse}
                  className="px-5 py-2.5 bg-sky-600 hover:bg-sky-500 text-white font-bold text-xs rounded-xl shadow-sm inline-flex items-center gap-2"
                >
                  <Search className="w-3.5 h-3.5" />
                  <span>Browse Gear Catalog</span>
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                {activeBookings.map((b) => (
                  <div
                    key={b.id}
                    className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs hover:border-slate-300 transition-all space-y-4"
                  >
                    <div className="flex items-start gap-4">
                      <img
                        src={resolveImageUrl(b.itemImage, b.category)}
                        alt={b.itemTitle}
                        onError={(e) => handleItemImageError(e, b.category)}
                        className="w-20 h-20 rounded-xl object-cover border border-slate-100 shadow-xs shrink-0"
                        referrerPolicy="no-referrer"
                      />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11px] font-mono text-slate-400 font-semibold">{b.id}</span>
                          <span className={`text-[10px] font-bold px-2 py-0.5 rounded ${
                            b.status === 'Ready for Pickup' ? 'bg-sky-100 text-sky-800' :
                            b.status === 'Active Rental' ? 'bg-indigo-100 text-indigo-800' :
                            'bg-amber-100 text-amber-800'
                          }`}>
                            {b.status}
                          </span>
                        </div>
                        <h4 className="text-sm font-bold text-slate-900 mt-1 truncate" title={b.itemTitle}>
                          {b.itemTitle}
                        </h4>
                        <p className="text-xs text-slate-500 mt-0.5">
                          Owner: <strong>{b.ownerName}</strong> · {b.pickupLocation}
                        </p>
                        <div className="mt-2 flex items-center gap-2 text-xs text-slate-600 font-medium">
                          <Calendar className="w-3.5 h-3.5 text-sky-500" />
                          <span>{b.startDate} to {b.endDate} ({b.totalDays} days)</span>
                        </div>
                      </div>
                    </div>

                    {/* Verification PIN Code & Security Deposit Pill */}
                    <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 flex items-center justify-between text-xs">
                      <div className="space-y-0.5">
                        <span className="text-[10px] uppercase font-semibold text-slate-400 tracking-wider">Pickup Verification Code</span>
                        <p className="font-mono font-bold text-sky-700 text-sm tracking-widest">{b.pickupCode}</p>
                      </div>
                      <div className="text-right space-y-0.5">
                        <span className="text-[10px] uppercase font-semibold text-slate-400 tracking-wider">Security Deposit</span>
                        <p className="font-mono font-bold text-slate-800 text-xs">
                          Rs. {b.securityDeposit.toLocaleString()} <span className="text-emerald-600 font-sans text-[10px]">(Escrow)</span>
                        </p>
                      </div>
                    </div>

                    {/* Action buttons */}
                    <div className="pt-1 flex items-center justify-between gap-2">
                      <button
                        onClick={() => handleDownloadReceipt(b.id)}
                        className="text-xs font-semibold text-slate-600 hover:text-slate-900 flex items-center gap-1.5"
                      >
                        <Receipt className="w-3.5 h-3.5 text-slate-400" />
                        <span>Rental Receipt</span>
                      </button>

                      <button
                        onClick={() => onOpenLifecycleModal(b)}
                        className="px-4 py-2 bg-[#08101E] hover:bg-slate-800 text-white text-xs font-bold rounded-lg transition-colors flex items-center gap-1.5 shadow-sm"
                      >
                        <PackageCheck className="w-3.5 h-3.5 text-sky-400" />
                        <span>Manage Pickup / Return</span>
                      </button>
                    </div>

                  </div>
                ))}
              </div>
            )}
          </div>

          {/* RECENT RENTAL HISTORY & INVOICES */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-slate-900">Rental Order History & Invoices</h3>
                <p className="text-xs text-slate-500">
                  Completed equipment rentals, deposit refund confirmations, and reviews.
                </p>
              </div>
              <button
                onClick={() => {
                  setActiveTab('bookings');
                  setBookingFilter('history');
                }}
                className="text-xs font-semibold text-sky-600 hover:text-sky-700 flex items-center gap-1"
              >
                <span>View Full History</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs">
              {completedBookings.length === 0 ? (
                <div className="p-8 text-center text-xs text-slate-500">
                  No completed rentals yet.
                </div>
              ) : (
                <div className="divide-y divide-slate-100">
                  {completedBookings.map((cb) => (
                    <div key={cb.id} className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-slate-50/60 transition-colors">
                      <div className="flex items-center gap-4">
                        <img
                          src={resolveImageUrl(cb.itemImage, cb.category)}
                          alt={cb.itemTitle}
                          onError={(e) => handleItemImageError(e, cb.category)}
                          className="w-14 h-14 rounded-xl object-cover border border-slate-100 shrink-0"
                          referrerPolicy="no-referrer"
                        />
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="text-[11px] font-mono font-semibold text-slate-400">{cb.id}</span>
                            <span className="text-xs font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded">
                              Returned & Escrow Refunded
                            </span>
                          </div>
                          <h4 className="text-sm font-bold text-slate-900 mt-0.5">{cb.itemTitle}</h4>
                          <p className="text-xs text-slate-500">
                            Host: {cb.ownerName} · Dates: {cb.startDate} to {cb.endDate} · Total: Rs. {cb.totalPaid.toLocaleString()}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 self-start sm:self-center">
                        <button
                          onClick={() => handleDownloadReceipt(cb.id)}
                          className="px-3 py-1.5 border border-slate-200 hover:bg-white text-slate-700 text-xs font-semibold rounded-lg flex items-center gap-1.5 transition-colors"
                        >
                          <Download className="w-3.5 h-3.5 text-slate-500" />
                          <span>Receipt PDF</span>
                        </button>
                        <button
                          onClick={() => onOpenLifecycleModal(cb)}
                          className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold rounded-lg transition-colors"
                        >
                          View Review
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* RENTMATE BUYER ESCROW PROTECTION GUARANTEE */}
          <div className="bg-sky-50/70 border border-sky-200 rounded-2xl p-6 space-y-4">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-sky-600" />
              <h3 className="text-sm font-bold text-slate-900">RentMate Pakistan Buyer Protection Guarantee</h3>
            </div>
            
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
              <div className="bg-white p-4 rounded-xl border border-sky-100 space-y-1">
                <span className="font-bold text-slate-900 block">1. 100% Escrow Security</span>
                <p className="text-slate-600">
                  Your rental payment and security deposit are held safely in RentMate Escrow and are only released to the owner after successful handover.
                </p>
              </div>

              <div className="bg-white p-4 rounded-xl border border-sky-100 space-y-1">
                <span className="font-bold text-slate-900 block">2. In-Person Pre-Check</span>
                <p className="text-slate-600">
                  Inspect the equipment physically with the owner using the digital checklist before sharing your 4-digit verification PIN.
                </p>
              </div>

              <div className="bg-white p-4 rounded-xl border border-sky-100 space-y-1">
                <span className="font-bold text-slate-900 block">3. Immediate Deposit Refund</span>
                <p className="text-slate-600">
                  Once gear is returned in agreed condition, your security deposit is instantly released back to your JazzCash, Raast, or Bank account.
                </p>
              </div>
            </div>
          </div>

          {/* RECOMMENDED GEAR READY FOR INSTANT RENTAL IN PAKISTAN */}
          {availableItems.length > 0 && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-base font-bold text-slate-900">Recommended Gear in Pakistan</h3>
                  <p className="text-xs text-slate-500">Popular cameras, lighting, and gear ready for your next project.</p>
                </div>
                <button
                  onClick={onNavigateToBrowse}
                  className="text-xs font-semibold text-sky-600 hover:text-sky-700 flex items-center gap-1"
                >
                  <span>Explore Full Catalog</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                {availableItems.slice(0, 3).map((item) => (
                  <div
                    key={item.id}
                    className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs hover:shadow-md transition-all group flex flex-col justify-between"
                  >
                    <div>
                      <div className="relative aspect-video overflow-hidden bg-slate-100">
                        <img
                          src={resolveImageUrl(item.imageUrl, item.category)}
                          alt={item.title}
                          onError={(e) => handleItemImageError(e, item.category)}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                          referrerPolicy="no-referrer"
                        />
                        <span className="absolute top-2.5 left-2.5 text-[10px] font-bold bg-white/95 px-2 py-0.5 rounded shadow-xs">
                          {item.category}
                        </span>
                        {item.instantBooking && (
                          <span className="absolute top-2.5 right-2.5 text-[10px] font-bold bg-emerald-500 text-white px-2 py-0.5 rounded shadow-xs">
                            Instant Book
                          </span>
                        )}
                      </div>

                      <div className="p-4 space-y-1">
                        <h4 className="text-sm font-bold text-slate-900 group-hover:text-sky-600 transition-colors line-clamp-1">
                          {item.title}
                        </h4>
                        <p className="text-xs text-slate-500 flex items-center gap-1.5">
                          <MapPin className="w-3.5 h-3.5 text-slate-400" />
                          <span>{item.location}</span>
                        </p>
                      </div>
                    </div>

                    <div className="p-4 pt-0 border-t border-slate-100 mt-2 flex items-center justify-between">
                      <div>
                        <span className="text-sm font-extrabold text-slate-900 font-mono">
                          Rs. {item.dailyPrice.toLocaleString()}
                        </span>
                        <span className="text-slate-400 text-xs"> / day</span>
                      </div>

                      <button
                        onClick={() => onSelectItem && onSelectItem(item)}
                        className="px-3.5 py-1.5 bg-[#08101E] hover:bg-slate-800 text-white text-xs font-semibold rounded-lg transition-colors flex items-center gap-1 shadow-sm"
                      >
                        <span>Rent Gear</span>
                        <ArrowRight className="w-3 h-3 text-sky-400" />
                      </button>
                    </div>

                  </div>
                ))}
              </div>
            </div>
          )}

        </div>
      )}

      {/* ============================================================== */}
      {/* TAB: MY BOOKINGS / RENTALS (Common with filter)                 */}
      {/* ============================================================== */}
      {activeTab === 'bookings' && (
        <div className="space-y-6">
          
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="text-lg font-bold text-slate-900">
                {isBuyer ? 'Your Equipment Rentals in Pakistan' : 'Rentor Bookings & Handoffs'}
              </h2>
              <p className="text-xs text-slate-500">Track pickups, verify conditions, and manage returns.</p>
            </div>

            <div className="flex items-center gap-1.5 p-1 bg-slate-100 rounded-lg text-xs self-start sm:self-auto">
              <button
                onClick={() => setBookingFilter('all')}
                className={`px-3 py-1 rounded-md font-medium transition-colors ${
                  bookingFilter === 'all' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                All ({myBookings.length})
              </button>
              <button
                onClick={() => setBookingFilter('active')}
                className={`px-3 py-1 rounded-md font-medium transition-colors ${
                  bookingFilter === 'active' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Active ({activeBookings.length})
              </button>
              <button
                onClick={() => setBookingFilter('history')}
                className={`px-3 py-1 rounded-md font-medium transition-colors ${
                  bookingFilter === 'history' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                History ({completedBookings.length})
              </button>
            </div>
          </div>

          {/* Bookings List */}
          <div className="space-y-4">
            {(bookingFilter === 'active' ? activeBookings : bookingFilter === 'history' ? completedBookings : myBookings).map((b) => (
              <div 
                key={b.id}
                className="bg-white rounded-xl border border-slate-200 p-5 hover:border-slate-300 transition-all shadow-xs space-y-4"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-100">
                  <div className="flex items-center gap-4">
                    <img
                      src={resolveImageUrl(b.itemImage, b.category)}
                      alt={b.itemTitle}
                      onError={(e) => handleItemImageError(e, b.category)}
                      className="w-16 h-16 rounded-xl object-cover border border-slate-100 shadow-xs"
                      referrerPolicy="no-referrer"
                    />
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-[11px] font-mono text-slate-400 font-semibold">{b.id}</span>
                        <span aria-hidden="true">·</span>
                        <span className="text-xs font-semibold text-slate-700">{b.category}</span>
                      </div>
                      <h3 className="text-sm font-bold text-slate-900 mt-0.5">{b.itemTitle}</h3>
                      <p className="text-xs text-slate-500 mt-0.5 flex items-center gap-1.5 flex-wrap">
                        <span>Owner: <strong>{b.ownerName}</strong></span>
                        <span>·</span>
                        <span>Dates: <strong>{b.startDate} to {b.endDate}</strong> ({b.totalDays} days)</span>
                      </p>
                    </div>
                  </div>

                  {/* Status Badge */}
                  <div className="flex sm:flex-col sm:items-end justify-between items-center gap-1">
                    <span className={`text-xs font-bold px-2.5 py-1 rounded-md ${
                      b.status === 'Completed' ? 'bg-emerald-100 text-emerald-800' :
                      b.status === 'Ready for Pickup' ? 'bg-sky-100 text-sky-800' :
                      b.status === 'Active Rental' ? 'bg-indigo-100 text-indigo-800' :
                      'bg-amber-100 text-amber-800'
                    }`}>
                      {b.status}
                    </span>
                    <span className="text-xs font-mono font-bold text-slate-900">
                      Total: Rs. {b.totalPaid.toLocaleString()}
                    </span>
                    <span className="text-[10px] text-slate-400">
                      Deposit: Rs. {b.securityDeposit.toLocaleString()} ({b.depositStatus})
                    </span>
                    {b.paymentMethod && (
                      <span className="text-[10px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded">
                        {b.paymentMaskedDetail || b.paymentMethod} · {b.paymentStatus || 'Payment Received'}
                      </span>
                    )}
                  </div>
                </div>

                {/* Progress Timeline Tracker */}
                <div className="py-1">
                  <div className="grid grid-cols-4 gap-2 text-center text-xs">
                    <div className={`p-2 rounded-lg ${b.status ? 'bg-sky-50 text-sky-900 font-semibold border border-sky-100' : 'bg-slate-50 text-slate-400'}`}>
                      1. Booked
                    </div>
                    <div className={`p-2 rounded-lg ${b.status === 'Ready for Pickup' || b.status === 'Active Rental' || b.status === 'Completed' ? 'bg-sky-50 text-sky-900 font-semibold border border-sky-100' : 'bg-slate-50 text-slate-400'}`}>
                      2. Ready
                    </div>
                    <div className={`p-2 rounded-lg ${b.status === 'Active Rental' || b.status === 'Completed' ? 'bg-sky-50 text-sky-900 font-semibold border border-sky-100' : 'bg-slate-50 text-slate-400'}`}>
                      3. In Use
                    </div>
                    <div className={`p-2 rounded-lg ${b.status === 'Completed' ? 'bg-emerald-50 text-emerald-900 font-semibold border border-emerald-100' : 'bg-slate-50 text-slate-400'}`}>
                      4. Returned & Released
                    </div>
                  </div>
                </div>

                {/* Interactive Action Row */}
                <div className="pt-2 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2 text-xs text-slate-500">
                    <MapPin className="w-3.5 h-3.5 text-slate-400" />
                    <span>Handoff: {b.deliveryMethod} ({b.pickupLocation})</span>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      onClick={() => handleDownloadReceipt(b.id)}
                      className="px-3 py-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900 border border-slate-200 rounded-lg flex items-center gap-1.5"
                    >
                      <Receipt className="w-3.5 h-3.5 text-slate-400" />
                      <span>Receipt</span>
                    </button>
                    {onCancelBooking && (b.status === 'Pending Approval' || b.status === 'Approved' || b.status === 'Ready for Pickup') && (
                      <button
                        type="button"
                        disabled={busyActionId === b.id}
                        onClick={() => runBusyAction(b.id, () => onCancelBooking(b.id))}
                        className="px-3 py-1.5 text-xs font-semibold text-amber-700 hover:bg-amber-50 border border-amber-200 rounded-lg transition-colors disabled:opacity-50"
                      >
                        Cancel
                      </button>
                    )}
                    {onDeleteBooking && (b.status === 'Pending Approval' || b.status === 'Cancelled' || b.status === 'Completed') && (
                      <button
                        type="button"
                        disabled={busyActionId === b.id}
                        onClick={() => runBusyAction(b.id, () => onDeleteBooking(b.id))}
                        className="px-2.5 py-1.5 text-xs font-semibold text-rose-600 hover:bg-rose-50 border border-rose-200 rounded-lg transition-colors flex items-center gap-1 disabled:opacity-50"
                        title="Delete booking record"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Delete</span>
                      </button>
                    )}
                    <button
                      onClick={() => onOpenLifecycleModal(b)}
                      className="px-4 py-2 bg-[#08101E] hover:bg-slate-800 text-white text-xs font-bold rounded-lg transition-colors flex items-center gap-1.5 shadow-sm"
                    >
                      <PackageCheck className="w-3.5 h-3.5 text-sky-400" />
                      <span>
                        {b.status === 'Completed' ? 'View Return & Review' : 'Manage Pickup / Return'}
                      </span>
                    </button>
                  </div>
                </div>

              </div>
            ))}
          </div>

        </div>
      )}

      {/* ============================================================== */}
      {/* TAB: MY LISTINGS (OWNER / RENTOR VIEW ONLY)                    */}
      {/* Kept fully intact for Rentor as requested!                     */}
      {/* ============================================================== */}
      {isRentor && activeTab === 'listings' && (
        <div className="space-y-6">
          
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
            <div className="bg-white p-4 rounded-xl border border-slate-200">
              <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">Total Earnings (PKR)</span>
              <p className="text-2xl font-bold font-mono text-slate-900 mt-1">Rs. {totalOwnerEarnings.toLocaleString()}</p>
              <button
                type="button"
                onClick={() => setActiveTab('payments')}
                className="text-[11px] text-emerald-600 hover:text-emerald-700 font-medium mt-0.5 flex items-center gap-1"
              >
                <span>
                  {ownerPayments[0]
                    ? `Latest via ${ownerPayments[0].paymentMethod}`
                    : 'Advance & escrow payouts'}
                </span>
                <ChevronRight className="w-3 h-3" />
              </button>
            </div>
            <div className="bg-white p-4 rounded-xl border border-slate-200">
              <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">Active Inventory</span>
              <p className="text-2xl font-bold font-mono text-slate-900 mt-1">{myListings.length} Gear Items</p>
              <span className="text-[11px] text-slate-500">Listed across Pakistan</span>
            </div>
            <div className="bg-white p-4 rounded-xl border border-slate-200">
              <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">Pending Requests</span>
              <p className="text-2xl font-bold font-mono text-amber-600 mt-1">{incomingBookingRequests.length}</p>
              <span className="text-[11px] text-slate-500">Requires your approval</span>
            </div>
            <div className="bg-white p-4 rounded-xl border border-slate-200">
              <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">Owner Rating</span>
              <p className="text-2xl font-bold font-mono text-slate-900 mt-1">{currentUser.rating.toFixed(2)} ★</p>
              <span className="text-[11px] text-sky-600 font-medium">Top Rated Host</span>
            </div>
          </div>

          <div className="flex items-center justify-between border-b border-slate-200 pb-3 flex-wrap gap-2">
            <div className="flex items-center gap-2 text-xs font-semibold overflow-x-auto">
              <button
                onClick={() => setListingSubView('items')}
                className={`px-3 py-1.5 rounded-lg transition-colors shrink-0 ${
                  listingSubView === 'items' ? 'bg-[#08101E] text-white' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                All Gear Listings ({myListings.length})
              </button>
              <button
                onClick={() => setListingSubView('requests')}
                className={`px-3 py-1.5 rounded-lg transition-colors flex items-center gap-1.5 shrink-0 ${
                  listingSubView === 'requests' ? 'bg-[#08101E] text-white' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <span>Booking Requests</span>
                {incomingBookingRequests.length > 0 && (
                  <span className="w-2 h-2 rounded-full bg-amber-400" />
                )}
              </button>
              <button
                onClick={() => setListingSubView('availability')}
                className={`px-3 py-1.5 rounded-lg transition-colors shrink-0 ${
                  listingSubView === 'availability' ? 'bg-[#08101E] text-white' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Calendar Blockouts
              </button>
            </div>

            <button
              onClick={onOpenAddItem}
              className="px-3.5 py-1.5 bg-sky-600 hover:bg-sky-500 text-white text-xs font-semibold rounded-lg transition-colors flex items-center gap-1.5"
            >
              <PlusCircle className="w-3.5 h-3.5" />
              <span>+ Add Gear Item</span>
            </button>
          </div>

          {/* Subview 1: Listings Inventory */}
          {listingSubView === 'items' && (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {myListings.map((item) => (
                <div key={item.id} className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-xs space-y-3 p-4">
                  <div className="relative aspect-video rounded-lg overflow-hidden bg-slate-100">
                    <img
                      src={resolveImageUrl(item.imageUrl, item.category)}
                      alt={item.title}
                      onError={(e) => handleItemImageError(e, item.category)}
                      className="w-full h-full object-cover"
                      referrerPolicy="no-referrer"
                    />
                    <span className="absolute top-2 left-2 text-[10px] font-bold bg-white/95 px-2 py-0.5 rounded shadow-xs">
                      {item.category}
                    </span>
                  </div>

                  <div>
                    <h3 className="text-sm font-bold text-slate-900 truncate">{item.title}</h3>
                    <p className="text-xs text-slate-500 mt-0.5">Location: {item.location}</p>
                  </div>

                  <div className="flex items-center justify-between gap-2 text-xs pt-2 border-t border-slate-100">
                    <div>
                      <span className="font-bold text-slate-900 font-mono">Rs. {item.dailyPrice.toLocaleString()}</span>
                      <span className="text-slate-500">/day · Rs. {item.securityDeposit.toLocaleString()} dep</span>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        onClick={() => onToggleInstantBook(item.id)}
                        className={`text-[11px] font-semibold px-2 py-1 rounded transition-colors ${
                          item.instantBooking ? 'bg-sky-50 text-sky-800 border border-sky-200' : 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        {item.instantBooking ? 'Instant: ON' : 'Instant: OFF'}
                      </button>
                      {onEditItem && (
                        <button
                          type="button"
                          onClick={() => onEditItem(item)}
                          className="p-1.5 text-slate-600 hover:text-sky-700 hover:bg-sky-50 border border-slate-200 rounded transition-colors"
                          title="Edit listing"
                          aria-label="Edit listing"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                      )}
                      {onDeleteItem && (
                        <button
                          type="button"
                          disabled={busyActionId === item.id}
                          onClick={() => runBusyAction(item.id, () => onDeleteItem(item.id))}
                          className="p-1.5 text-rose-600 hover:bg-rose-50 border border-rose-200 rounded transition-colors disabled:opacity-50"
                          title="Delete listing"
                          aria-label="Delete listing"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Subview 2: Incoming Requests */}
          {listingSubView === 'requests' && (
            <div className="space-y-4">
              {incomingBookingRequests.length === 0 ? (
                <div className="bg-white p-8 rounded-xl border border-slate-200 text-center text-xs text-slate-500">
                  No pending booking requests right now. Your items are live and available!
                </div>
              ) : (
                incomingBookingRequests.map((req) => (
                  <div key={req.id} className="bg-white p-5 rounded-xl border border-amber-200 shadow-xs space-y-3">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-[11px] font-mono text-amber-700 font-bold bg-amber-50 px-2 py-0.5 rounded">
                            Pending Your Approval
                          </span>
                          <span className="text-xs text-slate-500">Request #{req.id}</span>
                        </div>
                        <h4 className="text-sm font-bold text-slate-900 mt-1">{req.itemTitle}</h4>
                        <p className="text-xs text-slate-600 mt-0.5">
                          Renter: <strong>{req.renterName}</strong> · Dates: {req.startDate} to {req.endDate} ({req.totalDays} days)
                        </p>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => onRejectBookingRequest(req.id)}
                          className="px-3.5 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-50 border border-rose-200 rounded-lg transition-colors"
                        >
                          Decline
                        </button>
                        <button
                          onClick={() => onAcceptBookingRequest(req.id)}
                          className="px-4 py-1.5 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg transition-colors shadow-sm"
                        >
                          Accept Booking (Rs. {req.rentalSubtotal.toLocaleString()})
                        </button>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {/* Subview 3: Availability */}
          {listingSubView === 'availability' && (
            <div className="bg-white p-6 rounded-xl border border-slate-200 space-y-4">
              <h3 className="text-sm font-bold text-slate-900">Manage Calendar Availability</h3>
              <p className="text-xs text-slate-500">
                Block out specific dates when your equipment is booked or undergoing maintenance.
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-7 gap-2 text-center text-xs pt-2">
                {['Mon Oct 14', 'Tue Oct 15', 'Wed Oct 16', 'Thu Oct 17', 'Fri Oct 18', 'Sat Oct 19', 'Sun Oct 20'].map((day, idx) => (
                  <div key={idx} className="p-3 bg-slate-50 border border-slate-200 rounded-lg">
                    <p className="font-semibold text-slate-700">{day}</p>
                    <span className="text-[10px] text-emerald-600 font-bold block mt-1">Available</span>
                  </div>
                ))}
              </div>
            </div>
          )}

        </div>
      )}

      {/* ============================================================== */}
      {/* TAB: PAYMENT HISTORY (BUYER SPENT & RENTOR EARNINGS LEDGER)    */}
      {/* ============================================================== */}
      {activeTab === 'payments' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
              <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
                {isRentor ? 'Total Rentor Earnings (PKR)' : 'Total Buyer Spent (PKR)'}
              </span>
              <p className="text-2xl font-bold font-mono text-slate-900 mt-1.5">
                Rs. {(isRentor ? totalOwnerEarnings : totalBuyerSpent).toLocaleString()}
              </p>
              <span className="text-[11px] text-emerald-600 font-medium mt-1 block">
                {isRentor ? 'Credited upon advance payment' : 'Includes rental, fee & escrow deposit'}
              </span>
            </div>

            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
              <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
                Recorded Transactions
              </span>
              <p className="text-2xl font-bold font-mono text-slate-900 mt-1.5">
                {myPayments.length}
              </p>
              <span className="text-[11px] text-slate-500 mt-1 block">
                {myPayments.filter((p) => p.status !== 'Refunded').length} received / active
              </span>
            </div>

            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
              <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
                Latest Payment Method
              </span>
              <p className="text-lg font-bold text-slate-900 mt-1.5 truncate">
                {myPayments[0] ? myPayments[0].maskedAccount : 'None yet'}
              </p>
              <span className="text-[11px] text-sky-600 font-medium mt-1 block">
                {myPayments[0]
                  ? `${myPayments[0].paymentMethod} · ${formatPaidTimestamp(myPayments[0].paidAt)}`
                  : 'Complete a booking to record payment'}
              </span>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs">
            <div className="px-6 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  {isRentor ? 'Incoming Rentor Payment History' : 'Buyer Payment History'}
                </h2>
                <p className="text-xs text-slate-500">
                  Real-time log of every EasyPaisa, JazzCash, Visa, and Mastercard payment with exact arrival time.
                </p>
              </div>
              <span className="text-[11px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-lg">
                Live Payment Ledger
              </span>
            </div>

            {myPayments.length === 0 ? (
              <div className="p-10 text-center space-y-3">
                <div className="w-12 h-12 rounded-xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto">
                  <Wallet className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-800">No Payments Recorded Yet</h3>
                  <p className="text-xs text-slate-500 max-w-md mx-auto mt-1">
                    {isRentor
                      ? 'When buyers pay advance rent via EasyPaisa, JazzCash, Visa, or Mastercard for your gear, each transaction appears here with the method and timestamp.'
                      : 'When you book equipment and pay the advance via EasyPaisa, JazzCash, Visa, or Mastercard, your payment receipt and timestamp will appear here.'}
                  </p>
                </div>
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {myPayments.map((p) => {
                  const isCard = p.paymentMethod === 'Visa Card' || p.paymentMethod === 'Mastercard';
                  const displayAmount = isRentor ? p.rentalEarning : p.amount;
                  return (
                    <div
                      key={p.id}
                      className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-slate-50/70 transition-colors"
                    >
                      <div className="flex items-start gap-3.5">
                        <div
                          className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border ${
                            isCard
                              ? 'bg-sky-50 text-sky-700 border-sky-200'
                              : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                          }`}
                        >
                          {isCard ? <CreditCard className="w-5 h-5" /> : <Smartphone className="w-5 h-5" />}
                        </div>
                        <div className="space-y-1 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-xs font-bold text-slate-900">{p.itemTitle}</span>
                            <span className="text-[11px] font-mono text-slate-400">{p.id}</span>
                          </div>
                          <div className="flex items-center gap-2 flex-wrap text-xs text-slate-600">
                            <span className="font-semibold text-slate-800">{p.paymentMethod}</span>
                            <span className="text-slate-300">·</span>
                            <span className="font-mono text-[11px] bg-slate-100 px-2 py-0.5 rounded text-slate-700">
                              {p.maskedAccount}
                            </span>
                            <span className="text-slate-300">·</span>
                            <span>{p.accountHolderName}</span>
                          </div>
                          <div className="flex items-center gap-2 flex-wrap text-[11px] text-slate-500">
                            <span className="flex items-center gap-1">
                              <Clock className="w-3 h-3 text-slate-400" />
                              <span>{formatPaidTimestamp(p.paidAt)}</span>
                            </span>
                            <span>·</span>
                            <span>Booking #{p.bookingId}</span>
                            <span>·</span>
                            <span>
                              {isRentor ? `From Buyer: ${p.buyerName}` : `Paid to Rentor: ${p.ownerName}`}
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="flex sm:flex-col sm:items-end justify-between items-center gap-1 shrink-0">
                        <span className="text-base font-extrabold font-mono text-slate-900">
                          {isRentor ? '+' : ''}Rs. {displayAmount.toLocaleString()}
                        </span>
                        <span
                          className={`text-[11px] font-bold px-2.5 py-0.5 rounded ${
                            p.status === 'Refunded'
                              ? 'bg-amber-100 text-amber-800'
                              : p.status === 'Completed'
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-sky-100 text-sky-800'
                          }`}
                        >
                          {p.status}
                        </span>
                        {isRentor && (
                          <span className="text-[10px] text-slate-400">
                            Total Buyer Paid: Rs. {p.amount.toLocaleString()}
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* TAB: PERSONAL INFORMATION & CNIC                               */}
      {/* ============================================================== */}
      {activeTab === 'profile' && (
        <form onSubmit={handleProfileSave} className="bg-white rounded-xl border border-slate-200 p-6 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-slate-900">Personal Information & CNIC Verification</h2>
              <p className="text-xs text-slate-500">Manage identity, JazzCash/Bank payout accounts, and communication preferences.</p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="submit"
                disabled={isSavingProfile || !onUpdateProfile}
                className="px-4 py-1.5 bg-[#08101E] hover:bg-slate-800 disabled:opacity-60 text-white text-xs font-semibold rounded-lg flex items-center gap-1.5"
              >
                {isSavingProfile ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-sky-400" />
                    <span>Saving...</span>
                  </>
                ) : (
                  <>
                    <Save className="w-3.5 h-3.5 text-sky-400" />
                    <span>Save Changes</span>
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={onLogout}
                className="px-3 py-1.5 text-xs font-semibold text-rose-600 hover:bg-rose-50 border border-rose-200 rounded-lg flex items-center gap-1.5"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Log Out</span>
              </button>
            </div>
          </div>

          {profileSavedMsg && (
            <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-lg text-xs text-emerald-800 font-medium flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>{profileSavedMsg}</span>
            </div>
          )}

          {profileErrorMsg && (
            <div className="p-3 bg-rose-50 border border-rose-200 rounded-lg text-xs text-rose-700 font-medium flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
              <span>{profileErrorMsg}</span>
            </div>
          )}

          {/* Profile Picture Uploader */}
          <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              {profileAvatar && !previewAvatarError ? (
                <img
                  src={profileAvatar}
                  alt={profileName || currentUser.name}
                  onError={() => setPreviewAvatarError(true)}
                  className="w-16 h-16 rounded-2xl object-cover border border-slate-200 shadow-xs"
                />
              ) : (
                <div className={`w-16 h-16 rounded-2xl flex items-center justify-center font-bold text-lg border border-slate-200 ${
                  isBuyer ? 'bg-sky-100 text-sky-800' : 'bg-emerald-100 text-emerald-800'
                }`}>
                  {(profileName || currentUser.name).split(' ').map(n => n[0]).join('')}
                </div>
              )}
              <div>
                <p className="text-xs font-bold text-slate-900">Profile Picture</p>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Upload a clear photo (PNG, JPG, WEBP) so owners and renters recognize you at handoff.
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <label className="px-3.5 py-2 bg-white hover:bg-slate-100 border border-slate-200 text-slate-800 text-xs font-semibold rounded-lg cursor-pointer flex items-center gap-1.5 shadow-xs">
                <Camera className="w-3.5 h-3.5 text-sky-600" />
                <span>{profileAvatar ? 'Change Photo' : 'Upload Photo'}</span>
                <input
                  type="file"
                  accept="image/png, image/jpeg, image/jpg, image/webp"
                  onChange={handleAvatarUpload}
                  className="hidden"
                />
              </label>
              {profileAvatar && (
                <button
                  type="button"
                  onClick={() => setProfileAvatar('')}
                  className="px-3 py-2 text-xs font-semibold text-rose-600 hover:bg-rose-50 border border-rose-200 rounded-lg"
                >
                  Remove
                </button>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Full Legal Name</label>
              <input 
                type="text" 
                required
                maxLength={100}
                value={profileName}
                onChange={(e) => setProfileName(e.target.value)}
                className="w-full bg-white border border-slate-200 rounded-lg px-3 py-2 text-slate-800 focus:outline-none focus:ring-2 focus:ring-sky-500"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">Email Address</label>
              <input 
                type="email" 
                readOnly
                value={currentUser.email}
                className="w-full bg-slate-100 border border-slate-200 rounded-lg px-3 py-2 text-slate-500 cursor-not-allowed"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">Phone Number (+92)</label>
              <input 
                type="text" 
                maxLength={30}
                value={profilePhone}
                onChange={(e) => setProfilePhone(e.target.value)}
                className="w-full bg-white border border-slate-200 rounded-lg px-3 py-2 text-slate-800 focus:outline-none focus:ring-2 focus:ring-sky-500"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">CNIC Number</label>
              <input 
                type="text" 
                maxLength={30}
                value={profileCnic}
                onChange={(e) => setProfileCnic(e.target.value)}
                placeholder="42201-XXXXXXX-X"
                className="w-full bg-white border border-slate-200 rounded-lg px-3 py-2 text-slate-800 font-mono focus:outline-none focus:ring-2 focus:ring-sky-500"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">City / Neighborhood</label>
              <input 
                type="text" 
                required
                maxLength={80}
                value={profileCity}
                onChange={(e) => setProfileCity(e.target.value)}
                className="w-full bg-white border border-slate-200 rounded-lg px-3 py-2 text-slate-800 focus:outline-none focus:ring-2 focus:ring-sky-500"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">Account Role</label>
              <select
                value={profileRole}
                onChange={(e) => setProfileRole(e.target.value === 'owner' ? 'owner' : 'renter')}
                className="w-full bg-white border border-slate-200 rounded-lg px-3 py-2 text-slate-800 focus:outline-none focus:ring-2 focus:ring-sky-500 font-medium"
              >
                <option value="renter">Buyer (Rent Equipment)</option>
                <option value="owner">Rentor (List Equipment)</option>
              </select>
            </div>

            <div className="sm:col-span-2">
              <label className="block font-semibold text-slate-700 mb-1">About / Bio</label>
              <textarea
                rows={2}
                maxLength={500}
                value={profileBio}
                onChange={(e) => setProfileBio(e.target.value)}
                placeholder="Share a short bio about your equipment or creative work..."
                className="w-full bg-white border border-slate-200 rounded-lg px-3 py-2 text-slate-800 focus:outline-none focus:ring-2 focus:ring-sky-500"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block font-semibold text-slate-700 mb-1">Payout & Escrow Account (JazzCash / Raast / Bank)</label>
              <input 
                type="text" 
                readOnly
                value="JazzCash / Raast Escrow Active"
                className="w-full bg-slate-100 border border-slate-200 rounded-lg px-3 py-2 text-slate-600 font-mono"
              />
            </div>
          </div>

          <div className="p-4 bg-emerald-50/70 border border-emerald-200 rounded-xl flex items-center justify-between text-xs">
            <div className="flex items-center gap-3">
              <ShieldCheck className="w-5 h-5 text-emerald-600 shrink-0" />
              <div>
                <p className="font-bold text-emerald-950">
                  CNIC Verification Status: {currentUser.isIdentityVerified ? 'Verified' : 'Submitted / Pending Review'}
                </p>
                <p className="text-emerald-800 text-[11px]">
                  {currentUser.isIdentityVerified
                    ? 'NADRA Verified identity record. Eligible for full escrow release.'
                    : 'Identity details saved and eligible for admin CNIC verification.'}
                </p>
              </div>
            </div>
            <span className="font-semibold text-emerald-700 font-mono">100% Escrow Protected</span>
          </div>
        </form>
      )}

    </div>
  );
};
