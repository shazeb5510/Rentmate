export type CategoryType = 
  | 'All'
  | 'Cameras & Optics'
  | 'Projectors & AV'
  | 'Camping & Outdoor'
  | 'Power Tools'
  | 'Event & Audio'
  | 'Drones & Tech';

export type ItemCondition = 'Like New' | 'Excellent' | 'Good' | 'Fair';

export type DeliveryMethod = 'Self Pickup' | 'Local Delivery' | 'Both Available';

export interface RentalItem {
  id: string;
  title: string;
  category: CategoryType;
  description: string;
  dailyPrice: number; // in PKR
  weeklyPrice: number; // in PKR
  securityDeposit: number; // in PKR
  imageUrl: string;
  additionalImages?: string[];
  location: string;
  city: string;
  distanceKm?: number;
  condition: ItemCondition;
  deliveryOption: DeliveryMethod;
  deliveryFee?: number; // in PKR
  rating: number;
  reviewCount: number;
  ownerId: string;
  ownerName: string;
  ownerAvatar: string;
  ownerRating: number;
  ownerResponseTime: string;
  isOwnerVerified: boolean;
  rentalConditions: string[];
  features: string[];
  availability: 'Available' | 'Rented' | 'Reserved';
  blockedDates?: string[];
  instantBooking: boolean;
}

export type BookingStatus = 
  | 'Pending Approval'
  | 'Approved'
  | 'Ready for Pickup'
  | 'In Transit'
  | 'Active Rental'
  | 'Return Initiated'
  | 'Completed'
  | 'Cancelled';

export interface Booking {
  id: string;
  itemId: string;
  itemTitle: string;
  itemImage: string;
  category: CategoryType;
  ownerId: string;
  ownerName: string;
  renterId: string;
  renterName: string;
  startDate: string;
  endDate: string;
  totalDays: number;
  dailyRate: number; // in PKR
  rentalSubtotal: number; // in PKR
  securityDeposit: number; // in PKR
  serviceFee: number; // in PKR
  deliveryFee: number; // in PKR
  totalPaid: number; // in PKR
  deliveryMethod: 'Self Pickup' | 'Local Delivery';
  status: BookingStatus;
  pickupLocation: string;
  pickupCode: string;
  createdAt: string;
  depositStatus: 'Held in Escrow' | 'Refunded' | 'Deduction Pending';
  returnInspectionPassed?: boolean;
  hasReviewed?: boolean;
  reviewRating?: number;
  reviewText?: string;
  paymentMethod?: PaymentMethodType;
  paymentAccountName?: string;
  paymentMaskedDetail?: string;
  paymentStatus?: 'Payment Received' | 'Refunded';
  paidAt?: string;
}

export type PaymentMethodType = 'EasyPaisa' | 'JazzCash' | 'Visa Card' | 'Mastercard';

export interface PaymentRecord {
  id: string;
  bookingId: string;
  itemId: string;
  itemTitle: string;
  buyerId: string;
  buyerName: string;
  ownerId: string;
  ownerName: string;
  amount: number;
  rentalEarning: number;
  securityDeposit: number;
  paymentMethod: PaymentMethodType;
  accountHolderName: string;
  maskedAccount: string;
  status: 'Payment Received' | 'Completed' | 'Refunded';
  paidAt: string;
}

export interface Review {
  id: string;
  itemId: string;
  authorName: string;
  authorAvatar: string;
  rating: number;
  date: string;
  content: string;
  isVerifiedRental: boolean;
}

export interface NotificationItem {
  id: string;
  title: string;
  message: string;
  timestamp: string;
  type: 'booking' | 'deposit' | 'reminder' | 'system';
  isRead: boolean;
  bookingId?: string;
}

export interface UserAccount {
  id: string;
  name: string;
  email: string;
  phone: string;
  cnic?: string;
  avatar: string;
  role: 'renter' | 'owner' | 'admin';
  isIdentityVerified: boolean;
  memberSince: string;
  city: string;
  bio: string;
  payoutMethodSet: boolean;
  rating: number;
  totalSpent?: number;
  activeRentalsCount?: number;
  completedRentalsCount?: number;
}

export interface UserRecord {
  id: string;
  recordType: 'rental' | 'earning';
  userId: string;
  userName: string;
  userEmail: string;
  bookingId: string;
  paymentId: string;
  itemId: string;
  itemTitle: string;
  category: CategoryType;
  counterpartyId: string;
  counterpartyName: string;
  amountSpent: number;
  rentalEarning: number;
  securityDeposit: number;
  rentedSince: string;
  startDate: string;
  endDate: string;
  durationDays: number;
  durationLabel: string;
  bookingStatus: BookingStatus;
  depositStatus: Booking['depositStatus'];
  paymentMethod: PaymentMethodType;
  accountHolderName: string;
  maskedAccount: string;
  paymentStatus: 'Payment Received' | 'Completed' | 'Refunded';
  paidAt: string;
}
