import React, { useState, useEffect } from 'react';
import { 
  X, 
  Star, 
  MapPin, 
  ShieldCheck, 
  Calendar, 
  Truck, 
  Clock, 
  Check, 
  Info, 
  AlertCircle,
  Sparkles,
  User,
  ArrowRight,
  LogIn,
  CreditCard,
  Smartphone
} from 'lucide-react';
import { RentalItem, Booking, UserAccount, PaymentMethodType } from '../types/rental';
import { resolveImageUrl, handleItemImageError } from '../utils/imageAssets';

interface ItemDetailModalProps {
  item: RentalItem;
  currentUser: UserAccount | null;
  onClose: () => void;
  onSubmitBooking: (bookingData: Partial<Booking>) => Promise<void> | void;
  onOpenAIChatWithQuery: (query: string) => void;
  onOpenAuth: (mode?: 'signin' | 'signup') => void;
  isPreviewItem?: boolean;
  onSeedDemoCatalog?: () => Promise<void>;
}

export const ItemDetailModal: React.FC<ItemDetailModalProps> = ({
  item,
  currentUser,
  onClose,
  onSubmitBooking,
  onOpenAIChatWithQuery,
  onOpenAuth,
  isPreviewItem = false,
  onSeedDemoCatalog,
}) => {
  const [startDate, setStartDate] = useState<string>('2026-10-16');
  const [endDate, setEndDate] = useState<string>('2026-10-18');
  const [deliveryMethod, setDeliveryMethod] = useState<'Self Pickup' | 'Local Delivery'>(
    item.deliveryOption === 'Local Delivery' ? 'Local Delivery' : 'Self Pickup'
  );
  const [renterNotes, setRenterNotes] = useState<string>('');
  const [agreedToTerms, setAgreedToTerms] = useState<boolean>(true);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [selectedPhotoIndex, setSelectedPhotoIndex] = useState<number>(0);

  // Demo Advance Payment Checkout State (expiry & CVV remain strictly local demo inputs)
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethodType>('EasyPaisa');
  const [accountHolderName, setAccountHolderName] = useState<string>(currentUser?.name || '');
  const [walletNumber, setWalletNumber] = useState<string>(currentUser?.phone || '0300-1234567');
  const [cardNumber, setCardNumber] = useState<string>('4242 4242 4242 4242');
  const [cardExpiry, setCardExpiry] = useState<string>('12/28');
  const [cardCvv, setCardCvv] = useState<string>('123');

  const galleryPhotos = Array.from(
    new Set([item.imageUrl, ...(item.additionalImages || [])].filter((u) => typeof u === 'string' && u.trim().length > 0))
  ).slice(0, 4);

  useEffect(() => {
    setSelectedPhotoIndex(0);
  }, [item.id]);

  useEffect(() => {
    if (currentUser?.name) {
      setAccountHolderName((prev) => prev || currentUser.name);
    }
    if (currentUser?.phone) {
      setWalletNumber((prev) => prev || currentUser.phone);
    }
  }, [currentUser]);

  // Compute duration and costs in PKR
  const calculateDays = () => {
    try {
      const start = new Date(startDate);
      const end = new Date(endDate);
      const diffTime = end.getTime() - start.getTime();
      const days = Math.ceil(diffTime / (1000 * 60 * 60 * 24)) + 1;
      return days > 0 ? days : 1;
    } catch {
      return 1;
    }
  };

  const totalDays = calculateDays();
  const rentalSubtotal = totalDays * item.dailyPrice;
  const serviceFee = Math.round(rentalSubtotal * 0.10);
  const deliveryCost = deliveryMethod === 'Local Delivery' ? (item.deliveryFee || 600) : 0;
  const grandTotal = rentalSubtotal + serviceFee + deliveryCost + item.securityDeposit;

  const handleBookingSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!agreedToTerms) return;

    if (!currentUser) {
      onOpenAuth('signin');
      return;
    }
    if (currentUser.role === 'admin') {
      setSubmitError('Platform Admin account is for Admin Console moderation only and cannot place buyer bookings.');
      return;
    }

    const isCardMethod = paymentMethod === 'Visa Card' || paymentMethod === 'Mastercard';
    const holderName = accountHolderName.trim() || currentUser.name;
    const rawDigits = (isCardMethod ? cardNumber : walletNumber).replace(/\D/g, '');
    if (rawDigits.length < 4) {
      setSubmitError(
        isCardMethod
          ? 'Please enter at least 4 digits for the demo card number.'
          : 'Please enter a valid demo mobile wallet number.'
      );
      return;
    }

    const last4 = rawDigits.slice(-4);
    const shortMethodLabel =
      paymentMethod === 'Visa Card'
        ? 'Visa'
        : paymentMethod === 'Mastercard'
        ? 'Mastercard'
        : paymentMethod;
    const maskedDetail = `${shortMethodLabel} •••• ${last4}`;

    setSubmitError(null);
    setIsSubmitting(true);
    try {
      const uniqueSuffix = `${Date.now().toString().slice(-5)}${Math.floor(10 + Math.random() * 89)}`;
      const paidAtIso = new Date().toISOString();
      const newBooking: Partial<Booking> = {
        id: `BKG-${uniqueSuffix}`,
        itemId: item.id,
        itemTitle: item.title,
        itemImage: item.imageUrl,
        category: item.category,
        ownerId: item.ownerId,
        ownerName: item.ownerName,
        renterId: currentUser.id,
        renterName: currentUser.name,
        startDate,
        endDate,
        totalDays,
        dailyRate: item.dailyPrice,
        rentalSubtotal,
        securityDeposit: item.securityDeposit,
        serviceFee,
        deliveryFee: deliveryCost,
        totalPaid: grandTotal,
        deliveryMethod,
        status: item.instantBooking ? 'Ready for Pickup' : 'Pending Approval',
        pickupLocation: `${item.location}, ${item.city}`,
        pickupCode: `PK-${Math.floor(1000 + Math.random() * 9000)}`,
        createdAt: paidAtIso.slice(0, 10),
        depositStatus: 'Held in Escrow',
        paymentMethod,
        paymentAccountName: holderName,
        paymentMaskedDetail: maskedDetail,
        paymentStatus: 'Payment Received',
        paidAt: paidAtIso,
      };
      await onSubmitBooking(newBooking);
      onClose();
    } catch (err: any) {
      setSubmitError(err?.message || 'Unable to create booking. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-slate-900/60 backdrop-blur-sm overflow-y-auto">
      <div 
        className="bg-white rounded-2xl shadow-2xl max-w-4xl w-full max-h-[92vh] flex flex-col overflow-hidden border border-slate-200 animate-in fade-in zoom-in-95 duration-200"
        role="dialog"
      >
        {/* Modal Header */}
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between bg-[#08101E] text-white">
          <div className="flex items-center gap-2 text-xs">
            <span className="font-semibold text-sky-400">{item.category}</span>
            <span aria-hidden="true" className="text-slate-500">·</span>
            <span className="text-slate-300">Listing #{item.id}</span>
            <span aria-hidden="true" className="text-slate-500">·</span>
            <span className="text-emerald-400 font-medium">CNIC & Escrow Verified</span>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-white rounded-lg transition-colors"
            aria-label="Close modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Scrollable Body */}
        <div className="overflow-y-auto p-6 space-y-8 flex-1">
          
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            
            {/* Left Column: Media & Overview */}
            <div className="lg:col-span-7 space-y-4">
              <div className="relative aspect-[4/3] rounded-xl overflow-hidden bg-slate-100 border border-slate-200 shadow-sm">
                <img
                  src={resolveImageUrl(galleryPhotos[selectedPhotoIndex] || item.imageUrl, item.category)}
                  alt={item.title}
                  className="w-full h-full object-cover"
                  referrerPolicy="no-referrer"
                  onError={(e) => handleItemImageError(e, item.category)}
                />
                {galleryPhotos.length > 1 && (
                  <span className="absolute top-3 left-3 text-[11px] font-mono font-bold text-white bg-slate-900/75 backdrop-blur-sm px-2.5 py-1 rounded">
                    {selectedPhotoIndex + 1} / {galleryPhotos.length}
                  </span>
                )}
                <span className="absolute bottom-3 right-3 text-xs font-semibold text-white bg-slate-900/80 backdrop-blur-sm px-2.5 py-1 rounded flex items-center gap-1.5">
                  <Star className="w-3.5 h-3.5 text-amber-400 fill-amber-400" />
                  <span className="font-mono tabular-nums">{item.rating.toFixed(2)}</span>
                  <span className="text-slate-300">({item.reviewCount} reviews)</span>
                </span>
              </div>

              {galleryPhotos.length > 1 && (
                <div className="grid grid-cols-4 gap-2">
                  {galleryPhotos.map((photo, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => setSelectedPhotoIndex(idx)}
                      className={`relative aspect-[4/3] rounded-lg overflow-hidden border transition-all ${
                        selectedPhotoIndex === idx
                          ? 'border-[#08101E] ring-2 ring-sky-500/40'
                          : 'border-slate-200 opacity-80 hover:opacity-100'
                      }`}
                    >
                      <img
                        src={resolveImageUrl(photo, item.category)}
                        alt={`${item.title} view ${idx + 1}`}
                        className="w-full h-full object-cover"
                        referrerPolicy="no-referrer"
                        onError={(e) => handleItemImageError(e, item.category)}
                      />
                    </button>
                  ))}
                </div>
              )}

              {/* Owner Micro Card */}
              <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-emerald-100 text-emerald-800 flex items-center justify-center font-bold text-sm shadow-xs border border-emerald-200">
                    {item.ownerName.split(' ').map(n => n[0]).join('')}
                  </div>
                  <div>
                    <div className="flex items-center gap-1.5">
                      <h4 className="text-sm font-bold text-slate-900">{item.ownerName}</h4>
                      {item.isOwnerVerified && (
                        <span title="CNIC Verified Owner">
                          <ShieldCheck className="w-4 h-4 text-sky-600" />
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-slate-500 flex items-center gap-2 mt-0.5">
                      <span>Rating: {item.ownerRating} ★</span>
                      <span>·</span>
                      <span>{item.city}</span>
                      <span>·</span>
                      <span>Responds {item.ownerResponseTime}</span>
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => onOpenAIChatWithQuery(`What questions should I ask owner ${item.ownerName} about ${item.title}?`)}
                  className="px-3 py-1.5 text-xs font-semibold text-sky-700 bg-sky-50 border border-sky-200 rounded-lg hover:bg-sky-100 transition-colors flex items-center gap-1"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Ask AI about gear</span>
                </button>
              </div>

              {/* Description */}
              <div>
                <h3 className="text-sm font-bold text-slate-900 mb-2">Item Overview</h3>
                <p className="text-sm text-slate-600 leading-relaxed">
                  {item.description}
                </p>
              </div>

              {/* Features / Kit Includes */}
              <div>
                <h3 className="text-sm font-bold text-slate-900 mb-2">Included in this Rental</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {item.features.map((feat, i) => (
                    <div key={i} className="flex items-center gap-2 text-xs text-slate-700 bg-slate-50 p-2.5 rounded-lg border border-slate-100">
                      <Check className="w-4 h-4 text-emerald-600 shrink-0" />
                      <span>{feat}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Owner Rental Conditions & Rules */}
              <div className="p-4 bg-amber-50/60 border border-amber-200/80 rounded-xl space-y-2">
                <h3 className="text-xs font-bold text-amber-900 flex items-center gap-1.5 uppercase tracking-wider">
                  <AlertCircle className="w-4 h-4 text-amber-600" />
                  <span>Owner Rental Conditions in Pakistan</span>
                </h3>
                <ul className="space-y-1.5 text-xs text-amber-950">
                  {item.rentalConditions.map((rule, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <span className="text-amber-600 font-bold">•</span>
                      <span>{rule}</span>
                    </li>
                  ))}
                </ul>
              </div>

            </div>

            {/* Right Column: Pricing & Booking in PKR */}
            <div className="lg:col-span-5">
              <div className="bg-slate-50 p-5 rounded-2xl border border-slate-200 space-y-5 sticky top-4">
                
                {/* Header Price in PKR */}
                <div className="pb-4 border-b border-slate-200">
                  <div className="flex items-baseline justify-between">
                    <div>
                      <span className="text-2xl sm:text-3xl font-extrabold text-[#08101E] font-mono tabular-nums">
                        Rs. {item.dailyPrice.toLocaleString()}
                      </span>
                      <span className="text-sm text-slate-500 font-medium ml-1">/ day</span>
                    </div>
                    <span className="text-xs font-semibold text-slate-500 font-mono">
                      Rs. {item.weeklyPrice.toLocaleString()}/week
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 mt-1 flex items-center gap-1">
                    <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                    <span>Refundable deposit: Rs. {item.securityDeposit.toLocaleString()}</span>
                  </p>
                </div>

                <form onSubmit={handleBookingSubmit} className="space-y-4">
                  
                  {/* Date Pickers */}
                  <div className="space-y-2">
                    <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider">
                      Rental Period
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <span className="block text-[11px] text-slate-500 mb-1">Pickup Date</span>
                        <input
                          type="date"
                          value={startDate}
                          onChange={(e) => setStartDate(e.target.value)}
                          className="w-full text-xs font-medium bg-white border border-slate-200 rounded-lg px-2.5 py-2 focus:ring-2 focus:ring-sky-500"
                          required
                        />
                      </div>
                      <div>
                        <span className="block text-[11px] text-slate-500 mb-1">Return Date</span>
                        <input
                          type="date"
                          value={endDate}
                          onChange={(e) => setEndDate(e.target.value)}
                          className="w-full text-xs font-medium bg-white border border-slate-200 rounded-lg px-2.5 py-2 focus:ring-2 focus:ring-sky-500"
                          required
                        />
                      </div>
                    </div>
                    <p className="text-[11px] text-slate-500 text-right font-medium">
                      Duration: <span className="font-bold text-slate-800 font-mono">{totalDays} days</span>
                    </p>
                  </div>

                  {/* Delivery / Pickup Choice */}
                  <div className="space-y-2">
                    <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider">
                      Handoff Preference
                    </label>
                    <div className="grid grid-cols-2 gap-2 text-xs">
                      <button
                        type="button"
                        onClick={() => setDeliveryMethod('Self Pickup')}
                        className={`p-2.5 rounded-lg border text-left transition-colors flex flex-col justify-between ${
                          deliveryMethod === 'Self Pickup'
                            ? 'border-[#08101E] bg-white ring-1 ring-[#08101E]'
                            : 'border-slate-200 bg-white hover:border-slate-300'
                        }`}
                      >
                        <span className="font-bold text-slate-800">Self Pickup</span>
                        <span className="text-[11px] text-slate-500 mt-0.5">Free ({item.city})</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setDeliveryMethod('Local Delivery')}
                        disabled={item.deliveryOption === 'Self Pickup'}
                        className={`p-2.5 rounded-lg border text-left transition-colors flex flex-col justify-between ${
                          deliveryMethod === 'Local Delivery'
                            ? 'border-[#08101E] bg-white ring-1 ring-[#08101E]'
                            : 'border-slate-200 bg-white hover:border-slate-300'
                        } ${item.deliveryOption === 'Self Pickup' ? 'opacity-50 cursor-not-allowed' : ''}`}
                      >
                        <span className="font-bold text-slate-800">Rider Delivery</span>
                        <span className="text-[11px] text-slate-500 mt-0.5">
                          {item.deliveryOption === 'Self Pickup' ? 'Unavailable' : `+Rs. ${item.deliveryFee || 600}`}
                        </span>
                      </button>
                    </div>
                  </div>

                  {/* Note */}
                  <div>
                    <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                      Note to Owner
                    </label>
                    <textarea
                      value={renterNotes}
                      onChange={(e) => setRenterNotes(e.target.value)}
                      placeholder="e.g. Shooting a commercial in DHA Karachi, need pickup around 10:00 AM."
                      rows={2}
                      className="w-full text-xs bg-white border border-slate-200 rounded-lg p-2.5 focus:ring-2 focus:ring-sky-500"
                    />
                  </div>

                  {/* Cost Breakdown in PKR */}
                  <div className="pt-3 border-t border-slate-200 space-y-2 text-xs">
                    <div className="flex justify-between text-slate-600">
                      <span>Rs. {item.dailyPrice.toLocaleString()} × {totalDays} days</span>
                      <span className="font-mono tabular-nums text-slate-800">Rs. {rentalSubtotal.toLocaleString()}</span>
                    </div>

                    <div className="flex justify-between text-slate-600">
                      <span>RentMate Protection & Fee (10%)</span>
                      <span className="font-mono tabular-nums text-slate-800">Rs. {serviceFee.toLocaleString()}</span>
                    </div>

                    {deliveryMethod === 'Local Delivery' && (
                      <div className="flex justify-between text-slate-600">
                        <span>Local Courier Delivery</span>
                        <span className="font-mono tabular-nums text-slate-800">Rs. {deliveryCost.toLocaleString()}</span>
                      </div>
                    )}

                    <div className="flex justify-between text-sky-900 bg-sky-50 p-2 rounded-lg font-medium">
                      <span className="flex items-center gap-1">
                        <ShieldCheck className="w-3.5 h-3.5 text-sky-600" />
                        <span>Refundable Security Deposit</span>
                      </span>
                      <span className="font-mono tabular-nums font-bold">Rs. {item.securityDeposit.toLocaleString()}</span>
                    </div>

                    <div className="flex justify-between text-sm font-bold text-[#08101E] pt-2 border-t border-slate-200">
                      <span>Total Due Today (PKR)</span>
                      <span className="font-mono tabular-nums text-base">Rs. {grandTotal.toLocaleString()}</span>
                    </div>
                  </div>

                  {/* Demo Advance Payment Method Selector */}
                  <div className="pt-3 border-t border-slate-200 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider">
                        Advance Payment Method
                      </label>
                      <span className="text-[10px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded">
                        Demo Checkout
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-2 text-xs">
                      {(
                        [
                          { id: 'EasyPaisa', label: 'EasyPaisa', sub: 'Mobile Wallet', isCard: false },
                          { id: 'JazzCash', label: 'JazzCash', sub: 'Mobile Wallet', isCard: false },
                          { id: 'Visa Card', label: 'Visa Card', sub: 'Debit / Credit', isCard: true },
                          { id: 'Mastercard', label: 'Mastercard', sub: 'Debit / Credit', isCard: true },
                        ] as const
                      ).map((method) => {
                        const isSelected = paymentMethod === method.id;
                        return (
                          <button
                            key={method.id}
                            type="button"
                            onClick={() => {
                              setPaymentMethod(method.id);
                              if (method.id === 'Mastercard' && cardNumber.startsWith('4242')) {
                                setCardNumber('5412 7500 1234 5412');
                              } else if (method.id === 'Visa Card' && cardNumber.startsWith('5412')) {
                                setCardNumber('4242 4242 4242 4242');
                              }
                            }}
                            className={`p-2 rounded-lg border text-left transition-colors flex items-center gap-2 ${
                              isSelected
                                ? 'border-[#08101E] bg-white ring-1 ring-[#08101E]'
                                : 'border-slate-200 bg-white hover:border-slate-300'
                            }`}
                          >
                            {method.isCard ? (
                              <CreditCard className={`w-4 h-4 shrink-0 ${isSelected ? 'text-sky-600' : 'text-slate-400'}`} />
                            ) : (
                              <Smartphone className={`w-4 h-4 shrink-0 ${isSelected ? 'text-emerald-600' : 'text-slate-400'}`} />
                            )}
                            <div className="min-w-0">
                              <span className="font-bold text-slate-800 block leading-tight">{method.label}</span>
                              <span className="text-[10px] text-slate-500 block leading-tight">{method.sub}</span>
                            </div>
                          </button>
                        );
                      })}
                    </div>

                    <div className="bg-white border border-slate-200 rounded-xl p-3 space-y-2.5 text-xs">
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                          {paymentMethod === 'Visa Card' || paymentMethod === 'Mastercard'
                            ? 'Cardholder Name (Demo)'
                            : `${paymentMethod} Account Title`}
                        </label>
                        <input
                          type="text"
                          value={accountHolderName}
                          onChange={(e) => setAccountHolderName(e.target.value)}
                          placeholder="e.g. Ali Raza"
                          maxLength={80}
                          className="w-full text-xs bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 focus:ring-2 focus:ring-sky-500 focus:bg-white"
                          required
                        />
                      </div>

                      {paymentMethod === 'EasyPaisa' || paymentMethod === 'JazzCash' ? (
                        <div>
                          <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                            {paymentMethod} Mobile Number
                          </label>
                          <input
                            type="text"
                            value={walletNumber}
                            onChange={(e) => setWalletNumber(e.target.value)}
                            placeholder="0300-1234567"
                            maxLength={24}
                            className="w-full text-xs font-mono bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 focus:ring-2 focus:ring-sky-500 focus:bg-white"
                            required
                          />
                        </div>
                      ) : (
                        <>
                          <div>
                            <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                              {paymentMethod} Number (Demo)
                            </label>
                            <input
                              type="text"
                              value={cardNumber}
                              onChange={(e) => setCardNumber(e.target.value)}
                              placeholder={paymentMethod === 'Visa Card' ? '4242 4242 4242 4242' : '5412 7500 1234 5412'}
                              maxLength={24}
                              className="w-full text-xs font-mono bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 focus:ring-2 focus:ring-sky-500 focus:bg-white"
                              required
                            />
                          </div>
                          <div className="grid grid-cols-2 gap-2">
                            <div>
                              <label className="block text-[11px] font-semibold text-slate-600 mb-1">Expiry</label>
                              <input
                                type="text"
                                value={cardExpiry}
                                onChange={(e) => setCardExpiry(e.target.value)}
                                placeholder="MM/YY"
                                maxLength={7}
                                className="w-full text-xs font-mono bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 focus:ring-2 focus:ring-sky-500 focus:bg-white"
                              />
                            </div>
                            <div>
                              <label className="block text-[11px] font-semibold text-slate-600 mb-1">CVV</label>
                              <input
                                type="password"
                                value={cardCvv}
                                onChange={(e) => setCardCvv(e.target.value)}
                                placeholder="123"
                                maxLength={4}
                                className="w-full text-xs font-mono bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 focus:ring-2 focus:ring-sky-500 focus:bg-white"
                              />
                            </div>
                          </div>
                        </>
                      )}

                      <p className="text-[10px] text-slate-500 leading-snug">
                        Demo payment mode — enter any sample details. Advance payment is marked as Payment Received immediately.
                      </p>
                    </div>
                  </div>

                  {/* Agreement checkbox */}
                  <label className="flex items-start gap-2 text-[11px] text-slate-600 cursor-pointer pt-1">
                    <input
                      type="checkbox"
                      checked={agreedToTerms}
                      onChange={(e) => setAgreedToTerms(e.target.checked)}
                      className="mt-0.5 text-sky-600 focus:ring-sky-500 rounded"
                    />
                    <span>
                      I agree to present my CNIC upon handoff and adhere to the RentMate Escrow Policy.
                    </span>
                  </label>

                  {submitError && (
                    <div className="p-2.5 bg-rose-50 border border-rose-200 rounded-lg text-[11px] text-rose-700">
                      {submitError}
                    </div>
                  )}

                  {/* Submit Button */}
                  {!currentUser ? (
                    <button
                      type="button"
                      onClick={() => onOpenAuth('signin')}
                      className="w-full py-3 px-4 bg-[#08101E] hover:bg-slate-800 text-white text-xs sm:text-sm font-bold rounded-xl transition-all shadow-md flex items-center justify-center gap-2"
                    >
                      <LogIn className="w-4 h-4 text-sky-400" />
                      <span>Sign In to Pay & Book</span>
                    </button>
                  ) : currentUser.role === 'admin' ? (
                    <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-[11px] text-amber-900 font-medium leading-relaxed">
                      Signed in as <strong>Admin Console</strong> ({currentUser.email}). Admin accounts manage platform moderation only and do not place buyer bookings.
                    </div>
                  ) : (
                    <button
                      type="submit"
                      disabled={!agreedToTerms || isSubmitting}
                      className="w-full py-3 px-4 bg-[#08101E] hover:bg-slate-800 text-white text-xs sm:text-sm font-bold rounded-xl transition-all shadow-md flex items-center justify-center gap-2 disabled:opacity-50"
                    >
                      {isSubmitting ? (
                        <span>Processing Payment...</span>
                      ) : (
                        <>
                          <span>Pay Advance & Confirm (Rs. {grandTotal.toLocaleString()})</span>
                          <ArrowRight className="w-4 h-4" />
                        </>
                      )}
                    </button>
                  )}

                </form>

              </div>
            </div>

          </div>

        </div>

      </div>
    </div>
  );
};
