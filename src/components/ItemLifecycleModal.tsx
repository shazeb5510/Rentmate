import React, { useState } from 'react';
import { 
  X, 
  CheckCircle2, 
  ShieldCheck, 
  MapPin, 
  Truck, 
  QrCode, 
  Star, 
  AlertTriangle, 
  RotateCcw,
  Check,
  ChevronRight,
  ArrowRight
} from 'lucide-react';
import { Booking } from '../types/rental';

interface ItemLifecycleModalProps {
  booking: Booking;
  onClose: () => void;
  onUpdateStatus: (bookingId: string, newStatus: Booking['status'], depositStatus?: Booking['depositStatus']) => Promise<void> | void;
  onSubmitReview: (bookingId: string, rating: number, comment: string) => Promise<void> | void;
}

export const ItemLifecycleModal: React.FC<ItemLifecycleModalProps> = ({
  booking,
  onClose,
  onUpdateStatus,
  onSubmitReview,
}) => {
  const [activeStep, setActiveStep] = useState<'pickup' | 'return' | 'review'>(
    booking.status === 'Completed' || booking.returnInspectionPassed ? 'review' :
    booking.status === 'Active Rental' || booking.status === 'Return Initiated' ? 'return' : 'pickup'
  );

  // Pickup checklist
  const [pickupChecks, setPickupChecks] = useState({
    serialNumberVerified: true,
    conditionInspected: true,
    accessoriesCounted: true,
    testedPowerOn: false,
  });

  // Return checklist
  const [returnChecks, setReturnChecks] = useState({
    noPhysicalDamage: true,
    cleanedAndPacked: true,
    allCordsIncluded: true,
    batteryCharged: true,
  });

  // Review states
  const [starRating, setStarRating] = useState<number>(5);
  const [reviewComment, setReviewComment] = useState<string>(
    'Equipment was in top-notch condition and performed flawlessly. Bilal was very helpful, checked CNIC and provided great tips on the camera profile!'
  );
  const [reviewSubmitted, setReviewSubmitted] = useState<boolean>(Boolean(booking.hasReviewed));
  const [isUpdating, setIsUpdating] = useState<boolean>(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const handleAdvanceToActive = async () => {
    setActionError(null);
    setIsUpdating(true);
    try {
      await onUpdateStatus(booking.id, 'Active Rental');
      setActiveStep('return');
    } catch (err: any) {
      setActionError(err?.message || 'Unable to update rental status.');
    } finally {
      setIsUpdating(false);
    }
  };

  const handleInitiateReturn = async () => {
    setActionError(null);
    setIsUpdating(true);
    try {
      await onUpdateStatus(booking.id, 'Return Initiated');
    } catch (err: any) {
      setActionError(err?.message || 'Unable to initiate return.');
    } finally {
      setIsUpdating(false);
    }
  };

  const handleCompleteReturn = async () => {
    setActionError(null);
    setIsUpdating(true);
    try {
      await onUpdateStatus(booking.id, 'Completed', 'Refunded');
      setActiveStep('review');
    } catch (err: any) {
      setActionError(err?.message || 'Unable to complete return and release deposit.');
    } finally {
      setIsUpdating(false);
    }
  };

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setActionError(null);
    setIsUpdating(true);
    try {
      await onSubmitReview(booking.id, starRating, reviewComment);
      setReviewSubmitted(true);
    } catch (err: any) {
      setActionError(err?.message || 'Unable to submit review.');
    } finally {
      setIsUpdating(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-slate-900/60 backdrop-blur-sm overflow-y-auto">
      <div 
        className="bg-white rounded-2xl shadow-2xl max-w-2xl w-full max-h-[92vh] flex flex-col overflow-hidden border border-slate-200 animate-in fade-in zoom-in-95 duration-200"
        role="dialog"
      >
        {/* Header with Dark Navy color */}
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between bg-[#08101E] text-white">
          <div>
            <span className="text-[11px] font-mono uppercase tracking-wider text-sky-400">
              Rental Lifecycle · #{booking.id}
            </span>
            <h3 className="text-base font-bold text-white truncate max-w-md">
              {booking.itemTitle}
            </h3>
          </div>
          <button
            onClick={onClose}
            className="p-1 text-slate-300 hover:text-white hover:bg-white/10 rounded-lg transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Step Indicator */}
        <div className="grid grid-cols-3 bg-slate-50 border-b border-slate-200 text-xs font-semibold">
          
          <button
            onClick={() => setActiveStep('pickup')}
            className={`py-3 px-2 text-center border-b-2 transition-colors flex items-center justify-center gap-1.5 ${
              activeStep === 'pickup'
                ? 'border-sky-600 text-sky-900 bg-white font-bold'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <span className="w-5 h-5 rounded-full bg-slate-200 text-slate-700 text-[10px] flex items-center justify-center font-mono">1</span>
            <span className="hidden sm:inline">1. Pickup / Delivery</span>
            <span className="sm:hidden">Pickup</span>
          </button>

          <button
            onClick={() => setActiveStep('return')}
            className={`py-3 px-2 text-center border-b-2 transition-colors flex items-center justify-center gap-1.5 ${
              activeStep === 'return'
                ? 'border-sky-600 text-sky-900 bg-white font-bold'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <span className="w-5 h-5 rounded-full bg-slate-200 text-slate-700 text-[10px] flex items-center justify-center font-mono">2</span>
            <span className="hidden sm:inline">2. Return & Escrow</span>
            <span className="sm:hidden">Return</span>
          </button>

          <button
            onClick={() => setActiveStep('review')}
            className={`py-3 px-2 text-center border-b-2 transition-colors flex items-center justify-center gap-1.5 ${
              activeStep === 'review'
                ? 'border-sky-600 text-sky-900 bg-white font-bold'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <span className="w-5 h-5 rounded-full bg-slate-200 text-slate-700 text-[10px] flex items-center justify-center font-mono">3</span>
            <span className="hidden sm:inline">3. Review & Rating</span>
            <span className="sm:hidden">Review</span>
          </button>

        </div>

        {/* Content Body */}
        <div className="p-6 overflow-y-auto space-y-6 flex-1 text-slate-800">
          {actionError && (
            <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-700">
              {actionError}
            </div>
          )}
          
          {/* STEP 1: PICKUP / DELIVERY */}
          {activeStep === 'pickup' && (
            <div className="space-y-6">
              
              <div className="p-4 bg-sky-50/70 border border-sky-100 rounded-xl flex items-start justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold uppercase tracking-wider text-sky-900">
                      {booking.deliveryMethod === 'Self Pickup' ? 'Self Pickup Instructions (Pakistan)' : 'Local Courier Delivery'}
                    </span>
                    <span className="text-[11px] font-semibold px-2 py-0.5 bg-emerald-100 text-emerald-800 rounded">
                      Status: {booking.status}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 mt-1">
                    {booking.deliveryMethod === 'Self Pickup'
                      ? `Meet owner ${booking.ownerName} at the address below. Show original CNIC and your 6-digit handshake code.`
                      : `A certified RentMate local rider is dispatched for handoff to ${booking.renterName}.`}
                  </p>
                </div>
              </div>

              {/* Handshake Verification Code */}
              <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 text-center space-y-2">
                <span className="text-[11px] uppercase tracking-wider text-slate-400 font-semibold">
                  Secure Pickup Handshake Token
                </span>
                <div className="text-3xl font-mono font-extrabold tracking-widest text-[#08101E]">
                  {booking.pickupCode}
                </div>
                <p className="text-[11px] text-slate-500">
                  Provide this code to the owner only after physically checking and powering on the item.
                </p>
              </div>

              {/* Location details */}
              <div className="space-y-2 text-xs">
                <span className="font-bold text-slate-700 uppercase tracking-wider">
                  Pickup & Inspection Address
                </span>
                <div className="p-3 bg-white border border-slate-200 rounded-lg flex items-center gap-3">
                  <MapPin className="w-5 h-5 text-sky-600 shrink-0" />
                  <div>
                    <p className="font-bold text-slate-900">{booking.pickupLocation}</p>
                    <p className="text-slate-500">Scheduled: {booking.startDate} (Handoff window: 9:30 AM - 12:00 PM)</p>
                  </div>
                </div>
              </div>

              {/* Checklist */}
              <div className="space-y-3">
                <span className="text-xs font-bold text-slate-700 uppercase tracking-wider block">
                  Pre-Handoff Inspection Checklist
                </span>
                <div className="space-y-2 text-xs">
                  <label className="flex items-center gap-2 p-2.5 bg-slate-50 border border-slate-200 rounded-lg cursor-pointer">
                    <input
                      type="checkbox"
                      checked={pickupChecks.serialNumberVerified}
                      onChange={(e) => setPickupChecks({ ...pickupChecks, serialNumberVerified: e.target.checked })}
                      className="text-sky-600 rounded"
                    />
                    <span>Verified equipment matches description and serial numbers</span>
                  </label>

                  <label className="flex items-center gap-2 p-2.5 bg-slate-50 border border-slate-200 rounded-lg cursor-pointer">
                    <input
                      type="checkbox"
                      checked={pickupChecks.conditionInspected}
                      onChange={(e) => setPickupChecks({ ...pickupChecks, conditionInspected: e.target.checked })}
                      className="text-sky-600 rounded"
                    />
                    <span>Checked lenses/sensors for scratches or dents</span>
                  </label>

                  <label className="flex items-center gap-2 p-2.5 bg-slate-50 border border-slate-200 rounded-lg cursor-pointer">
                    <input
                      type="checkbox"
                      checked={pickupChecks.testedPowerOn}
                      onChange={(e) => setPickupChecks({ ...pickupChecks, testedPowerOn: e.target.checked })}
                      className="text-sky-600 rounded"
                    />
                    <span>Powered on device to confirm functioning battery and buttons</span>
                  </label>
                </div>
              </div>

              {booking.status === 'Pending Approval' ? (
                <div className="p-3 bg-amber-50 border border-amber-200 text-amber-900 rounded-lg text-xs font-medium text-center">
                  Waiting for Rentor ({booking.ownerName}) to accept this booking request before pickup handoff can begin.
                </div>
              ) : booking.status === 'Cancelled' ? (
                <div className="p-3 bg-rose-50 border border-rose-200 text-rose-800 rounded-lg text-xs font-medium text-center">
                  This booking was cancelled.
                </div>
              ) : booking.status !== 'Active Rental' && booking.status !== 'Return Initiated' && booking.status !== 'Completed' ? (
                <button
                  onClick={handleAdvanceToActive}
                  disabled={!pickupChecks.testedPowerOn || isUpdating}
                  className="w-full py-3 bg-[#08101E] hover:bg-slate-800 disabled:opacity-50 text-white font-bold text-xs sm:text-sm rounded-xl transition-colors flex items-center justify-center gap-2"
                >
                  <Check className="w-4 h-4" />
                  <span>{isUpdating ? 'Updating...' : 'Confirm Pickup & Activate Rental'}</span>
                </button>
              ) : (
                <div className="p-3 bg-emerald-50 text-emerald-800 rounded-lg text-xs font-medium text-center">
                  ✓ Equipment is currently with {booking.renterName}. Return due on {booking.endDate}.
                </div>
              )}

            </div>
          )}

          {/* STEP 2: RETURN & ESCROW RELEASE IN PKR */}
          {activeStep === 'return' && (
            <div className="space-y-6">
              
              <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-700">
                    Security Deposit Escrow (PKR)
                  </span>
                  <span className="font-mono tabular-nums font-bold text-emerald-600">
                    Rs. {booking.securityDeposit.toLocaleString()} ({booking.depositStatus})
                  </span>
                </div>
                <p className="text-xs text-slate-500">
                  When return inspection is completed, RentMate instantly releases the full security deposit back to the renter's JazzCash / Bank account.
                </p>
              </div>

              {/* Return Condition Checklist */}
              <div className="space-y-3">
                <span className="text-xs font-bold text-slate-700 uppercase tracking-wider block">
                  Return Condition Inspection Checklist
                </span>
                <div className="space-y-2 text-xs">
                  <label className="flex items-center gap-2 p-2.5 bg-slate-50 border border-slate-200 rounded-lg cursor-pointer">
                    <input
                      type="checkbox"
                      checked={returnChecks.noPhysicalDamage}
                      onChange={(e) => setReturnChecks({ ...returnChecks, noPhysicalDamage: e.target.checked })}
                      className="text-sky-600 rounded"
                    />
                    <span>Gear has zero new cracks, lens scratches, or physical damage</span>
                  </label>

                  <label className="flex items-center gap-2 p-2.5 bg-slate-50 border border-slate-200 rounded-lg cursor-pointer">
                    <input
                      type="checkbox"
                      checked={returnChecks.cleanedAndPacked}
                      onChange={(e) => setReturnChecks({ ...returnChecks, cleanedAndPacked: e.target.checked })}
                      className="text-sky-600 rounded"
                    />
                    <span>Cleaned of dust/dirt and packed into original protective bag</span>
                  </label>

                  <label className="flex items-center gap-2 p-2.5 bg-slate-50 border border-slate-200 rounded-lg cursor-pointer">
                    <input
                      type="checkbox"
                      checked={returnChecks.allCordsIncluded}
                      onChange={(e) => setReturnChecks({ ...returnChecks, allCordsIncluded: e.target.checked })}
                      className="text-sky-600 rounded"
                    />
                    <span>All accessory cables, battery chargers, and caps returned</span>
                  </label>
                </div>
              </div>

              {booking.status !== 'Completed' ? (
                <div className="space-y-3">
                  {booking.status === 'Active Rental' && (
                    <button
                      type="button"
                      onClick={handleInitiateReturn}
                      disabled={isUpdating}
                      className="w-full py-2.5 bg-sky-600 hover:bg-sky-500 disabled:opacity-50 text-white font-bold text-xs rounded-xl transition-colors flex items-center justify-center gap-2 shadow-sm"
                    >
                      <RotateCcw className="w-4 h-4" />
                      <span>{isUpdating ? 'Updating...' : 'Mark Return Initiated'}</span>
                    </button>
                  )}

                  <button
                    onClick={handleCompleteReturn}
                    disabled={!returnChecks.noPhysicalDamage || !returnChecks.cleanedAndPacked || isUpdating}
                    className="w-full py-3 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-bold text-xs sm:text-sm rounded-xl transition-colors flex items-center justify-center gap-2 shadow-sm"
                  >
                    <ShieldCheck className="w-4 h-4" />
                    <span>
                      {isUpdating
                        ? 'Processing...'
                        : `Approve Return & Release Rs. ${booking.securityDeposit.toLocaleString()} Deposit`}
                    </span>
                  </button>

                  <p className="text-[11px] text-slate-400 text-center">
                    Deposit will be credited via JazzCash, Raast, or IBFT within 24 hours.
                  </p>
                </div>
              ) : (
                <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-xl text-center space-y-1">
                  <p className="text-xs font-bold text-emerald-800">✓ Rental Completed & Deposit Refunded</p>
                  <p className="text-[11px] text-emerald-700">Security deposit was refunded to renter via Raast / Bank.</p>
                </div>
              )}

            </div>
          )}

          {/* STEP 3: REVIEW & RATING */}
          {activeStep === 'review' && (
            <div className="space-y-6">
              
              {reviewSubmitted ? (
                <div className="p-6 bg-slate-50 rounded-2xl border border-slate-200 text-center space-y-3">
                  <div className="w-12 h-12 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center mx-auto">
                    <CheckCircle2 className="w-6 h-6" />
                  </div>
                  <h4 className="text-base font-bold text-slate-900">Review Submitted!</h4>
                  <p className="text-xs text-slate-500 max-w-md mx-auto">
                    Thank you for strengthening community trust on RentMate Pakistan.
                  </p>
                  <button
                    onClick={onClose}
                    className="px-4 py-2 bg-[#08101E] text-white text-xs font-semibold rounded-lg hover:bg-slate-800"
                  >
                    Done
                  </button>
                </div>
              ) : (
                <form onSubmit={handleReviewSubmit} className="space-y-5">
                  <div className="text-center space-y-2">
                    <h4 className="text-sm font-bold text-slate-900">
                      Rate your rental experience with {booking.ownerName}
                    </h4>
                    
                    <div className="flex items-center justify-center gap-2 pt-2">
                      {[1, 2, 3, 4, 5].map((star) => (
                        <button
                          key={star}
                          type="button"
                          onClick={() => setStarRating(star)}
                          className="p-1 hover:scale-110 transition-transform"
                        >
                          <Star 
                            className={`w-7 h-7 ${
                              star <= starRating ? 'text-amber-400 fill-amber-400' : 'text-slate-300'
                            }`}
                          />
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                      Feedback
                    </label>
                    <textarea
                      value={reviewComment}
                      onChange={(e) => setReviewComment(e.target.value)}
                      rows={4}
                      className="w-full text-xs bg-slate-50 border border-slate-200 rounded-lg p-3 focus:ring-2 focus:ring-sky-500"
                      required
                    />
                  </div>

                  <div className="flex items-center justify-end gap-3 pt-2">
                    <button
                      type="button"
                      onClick={onClose}
                      className="px-4 py-2 text-xs font-semibold text-slate-600 hover:text-slate-900"
                    >
                      Skip
                    </button>
                    <button
                      type="submit"
                      disabled={isUpdating}
                      className="px-5 py-2.5 bg-[#08101E] hover:bg-slate-800 disabled:opacity-50 text-white text-xs font-bold rounded-lg transition-colors shadow-sm"
                    >
                      {isUpdating ? 'Posting...' : 'Post Review'}
                    </button>
                  </div>
                </form>
              )}

            </div>
          )}

        </div>

        {/* Footer */}
        <div className="px-6 py-3 border-t border-slate-200 bg-slate-50 flex items-center justify-between text-xs text-slate-500">
          <div className="flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4 text-emerald-600" />
            <span>RentMate Pakistan Escrow Active</span>
          </div>
          <button
            onClick={onClose}
            className="text-xs font-semibold text-slate-700 hover:text-slate-900"
          >
            Close Window
          </button>
        </div>

      </div>
    </div>
  );
};
