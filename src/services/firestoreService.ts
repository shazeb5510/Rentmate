import {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  updateDoc,
  deleteDoc,
  query,
  where,
  limit,
  onSnapshot,
  serverTimestamp,
  writeBatch,
  Unsubscribe,
} from 'firebase/firestore';
import { db, auth, ADMIN_EMAIL, OperationType, handleFirestoreError } from '../firebase';
import { RentalItem, Booking, UserAccount, NotificationItem, PaymentRecord, UserRecord } from '../types/rental';
import { INITIAL_ITEMS } from '../data/mockData';

// Blueprint-synchronized payload constraints
const clampStr = (val: string | undefined | null, maxLen: number, fallback = ''): string => {
  const trimmed = (val ?? '').toString().trim();
  const s = trimmed.length > 0 ? trimmed : fallback.toString().trim();
  return s.length > maxLen ? s.slice(0, maxLen) : s;
};

export function resolveUserDisplayName(
  name?: string | null,
  displayName?: string | null,
  email?: string | null
): string {
  const primary = (name ?? '').trim();
  if (primary.length > 0) return primary.slice(0, 100);
  const display = (displayName ?? '').trim();
  if (display.length > 0) return display.slice(0, 100);
  const emailPrefix = (email ?? '').split('@')[0]?.trim() || '';
  if (emailPrefix.length > 0) return emailPrefix.slice(0, 100);
  return 'RentMate Member';
}

const clampList = (arr: string[] | undefined, maxItems: number, maxItemLen: number): string[] => {
  if (!Array.isArray(arr)) return [];
  return arr
    .slice(0, maxItems)
    .map((x) => clampStr(x, maxItemLen))
    .filter((x) => x.length > 0);
};

const normalizeUserRole = (rawRole: unknown, email?: string | null): UserAccount['role'] => {
  if (rawRole === 'admin' || (email && email.toLowerCase() === ADMIN_EMAIL)) {
    return 'admin';
  }
  return rawRole === 'owner' ? 'owner' : 'renter';
};

// ============================================================================
// ADMIN & USER PROFILES
// ============================================================================
export async function checkIsAdmin(
  uid: string,
  email?: string | null,
  emailVerified?: boolean
): Promise<boolean> {
  if (email && email.toLowerCase() === ADMIN_EMAIL && emailVerified) {
    return true;
  }
  const path = `admins/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'admins', uid));
    return snap.exists();
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function getUserProfile(uid: string): Promise<UserAccount | null> {
  const path = `users/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'users', uid));
    if (!snap.exists()) return null;
    const data = snap.data();
    return {
      id: snap.id,
      name: resolveUserDisplayName(
        data.name,
        auth.currentUser?.uid === uid ? auth.currentUser?.displayName : undefined,
        data.email
      ),
      email: data.email || '',
      phone: data.phone || '',
      cnic: data.cnic || '',
      avatar: data.avatar || '',
      role: normalizeUserRole(data.role, data.email),
      isIdentityVerified: Boolean(data.isIdentityVerified),
      memberSince: data.memberSince || 'December 2026',
      city: data.city || 'Karachi, Pakistan',
      bio: data.bio || '',
      payoutMethodSet: Boolean(data.payoutMethodSet),
      rating: typeof data.rating === 'number' ? data.rating : 5.0,
      totalSpent: typeof data.totalSpent === 'number' ? data.totalSpent : 0,
      activeRentalsCount: typeof data.activeRentalsCount === 'number' ? data.activeRentalsCount : 0,
      completedRentalsCount: typeof data.completedRentalsCount === 'number' ? data.completedRentalsCount : 0,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export function subscribeUserProfile(
  uid: string,
  onProfile: (profile: UserAccount | null) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const path = `users/${uid}`;
  return onSnapshot(
    doc(db, 'users', uid),
    (snap) => {
      if (!snap.exists()) {
        onProfile(null);
        return;
      }
      const data = snap.data();
      onProfile({
        id: snap.id,
        name: resolveUserDisplayName(
          data.name,
          auth.currentUser?.uid === uid ? auth.currentUser?.displayName : undefined,
          data.email
        ),
        email: data.email || '',
        phone: data.phone || '',
        cnic: data.cnic || '',
        avatar: data.avatar || '',
        role: normalizeUserRole(data.role, data.email),
        isIdentityVerified: Boolean(data.isIdentityVerified),
        memberSince: data.memberSince || 'December 2026',
        city: data.city || 'Karachi, Pakistan',
        bio: data.bio || '',
        payoutMethodSet: Boolean(data.payoutMethodSet),
        rating: typeof data.rating === 'number' ? data.rating : 5.0,
        totalSpent: typeof data.totalSpent === 'number' ? data.totalSpent : 0,
        activeRentalsCount: typeof data.activeRentalsCount === 'number' ? data.activeRentalsCount : 0,
        completedRentalsCount: typeof data.completedRentalsCount === 'number' ? data.completedRentalsCount : 0,
      });
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.GET, path);
      } catch (wrapped) {
        if (onError && wrapped instanceof Error) onError(wrapped);
      }
    }
  );
}

const sanitizeFirestoreId = (val: string | undefined | null, fallback: string): string => {
  const cleaned = (val ?? '')
    .toString()
    .trim()
    .replace(/[^a-zA-Z0-9_\-]/g, '_');
  const candidate = cleaned.length > 0 ? cleaned : fallback;
  return candidate.slice(0, 128);
};

export async function createUserProfile(
  uid: string,
  input: {
    name: string;
    email: string;
    phone: string;
    cnic?: string;
    city: string;
    role: 'renter' | 'owner' | 'admin';
    bio?: string;
  }
): Promise<UserAccount> {
  const path = `users/${uid}`;
  const memberSince = new Date().toLocaleDateString('en-US', {
    month: 'long',
    year: 'numeric',
  });
  const cityFormatted = input.city.includes('Pakistan') ? input.city : `${input.city}, Pakistan`;
  const isAdminAccount =
    input.role === 'admin' &&
    (auth.currentUser?.email?.toLowerCase() === ADMIN_EMAIL ||
      input.email.toLowerCase() === ADMIN_EMAIL);

  const normalizedRole: UserAccount['role'] = isAdminAccount
    ? 'admin'
    : input.role === 'owner'
    ? 'owner'
    : 'renter';

  const defaultBio =
    normalizedRole === 'admin'
      ? 'Platform Administrator · RentMate Pakistan Admin Console Only.'
      : normalizedRole === 'owner'
      ? 'Verified equipment rentor on RentMate Pakistan.'
      : 'Active equipment buyer and creative professional.';

  const resolvedName = resolveUserDisplayName(
    input.name,
    auth.currentUser?.displayName,
    input.email
  );
  const payload = {
    uid,
    name: resolvedName,
    email: clampStr(input.email, 150, 'user@rentmate.pk'),
    phone: clampStr(input.phone, 30, '+92 300 0000000'),
    cnic: clampStr(input.cnic, 30, ''),
    avatar: '',
    role: normalizedRole,
    isIdentityVerified: isAdminAccount,
    memberSince: clampStr(memberSince, 40),
    city: clampStr(cityFormatted, 80, 'Karachi, Pakistan'),
    bio: clampStr(input.bio || defaultBio, 500),
    payoutMethodSet: !isAdminAccount,
    rating: 5.0,
    totalSpent: 0,
    activeRentalsCount: 0,
    completedRentalsCount: 0,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'users', uid), payload);
    return {
      id: uid,
      name: payload.name,
      email: payload.email,
      phone: payload.phone,
      cnic: payload.cnic,
      avatar: '',
      role: normalizedRole,
      isIdentityVerified: isAdminAccount,
      memberSince: payload.memberSince,
      city: payload.city,
      bio: payload.bio,
      payoutMethodSet: !isAdminAccount,
      rating: 5.0,
      totalSpent: 0,
      activeRentalsCount: 0,
      completedRentalsCount: 0,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateUserProfile(
  uid: string,
  updates: Partial<
    Pick<
      UserAccount,
      | 'name'
      | 'phone'
      | 'cnic'
      | 'city'
      | 'bio'
      | 'avatar'
      | 'role'
      | 'isIdentityVerified'
      | 'payoutMethodSet'
      | 'totalSpent'
      | 'activeRentalsCount'
      | 'completedRentalsCount'
    >
  >
): Promise<void> {
  const path = `users/${uid}`;
  const isAdminSession = auth.currentUser?.email?.toLowerCase() === ADMIN_EMAIL;
  const sanitized: Record<string, unknown> = {
    updatedAt: serverTimestamp(),
  };
  if (updates.name !== undefined) sanitized.name = clampStr(updates.name, 100, 'RentMate Member');
  if (updates.phone !== undefined) sanitized.phone = clampStr(updates.phone, 30);
  if (updates.cnic !== undefined) sanitized.cnic = clampStr(updates.cnic, 30);
  if (updates.city !== undefined) sanitized.city = clampStr(updates.city, 80, 'Karachi, Pakistan');
  if (updates.bio !== undefined) sanitized.bio = clampStr(updates.bio, 500);
  if (updates.avatar !== undefined) sanitized.avatar = clampStr(updates.avatar, 150000);
  if (updates.role !== undefined) {
    sanitized.role =
      updates.role === 'admin' && isAdminSession
        ? 'admin'
        : updates.role === 'owner'
        ? 'owner'
        : 'renter';
  }
  if (updates.isIdentityVerified !== undefined && isAdminSession) {
    sanitized.isIdentityVerified = Boolean(updates.isIdentityVerified);
  }
  if (updates.payoutMethodSet !== undefined) sanitized.payoutMethodSet = Boolean(updates.payoutMethodSet);
  if (updates.totalSpent !== undefined) {
    sanitized.totalSpent = Math.max(0, Math.min(100000000, Number(updates.totalSpent) || 0));
  }
  if (updates.activeRentalsCount !== undefined) {
    sanitized.activeRentalsCount = Math.max(0, Math.min(10000, Number(updates.activeRentalsCount) || 0));
  }
  if (updates.completedRentalsCount !== undefined) {
    sanitized.completedRentalsCount = Math.max(0, Math.min(10000, Number(updates.completedRentalsCount) || 0));
  }

  try {
    await updateDoc(doc(db, 'users', uid), sanitized);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function loadAllUsersForAdmin(): Promise<UserAccount[]> {
  const path = 'users';
  try {
    const q = query(collection(db, path), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        name: resolveUserDisplayName(data.name, undefined, data.email),
        email: data.email || '',
        phone: data.phone || '',
        cnic: data.cnic || '',
        avatar: data.avatar || '',
        role: normalizeUserRole(data.role, data.email),
        isIdentityVerified: Boolean(data.isIdentityVerified),
        memberSince: data.memberSince || '',
        city: data.city || '',
        bio: data.bio || '',
        payoutMethodSet: Boolean(data.payoutMethodSet),
        rating: typeof data.rating === 'number' ? data.rating : 5.0,
        totalSpent: typeof data.totalSpent === 'number' ? data.totalSpent : 0,
        activeRentalsCount: typeof data.activeRentalsCount === 'number' ? data.activeRentalsCount : 0,
        completedRentalsCount: typeof data.completedRentalsCount === 'number' ? data.completedRentalsCount : 0,
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function adminSetUserVerification(
  targetUid: string,
  isIdentityVerified: boolean
): Promise<void> {
  const path = `users/${targetUid}`;
  try {
    await updateDoc(doc(db, 'users', targetUid), {
      isIdentityVerified,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

// ============================================================================
// RENTAL ITEMS CATALOG
// ============================================================================
function mapItemDoc(id: string, data: Record<string, any>): RentalItem {
  return {
    id,
    title: data.title || '',
    category: data.category || 'Cameras & Optics',
    description: data.description || '',
    dailyPrice: Number(data.dailyPrice || 0),
    weeklyPrice: Number(data.weeklyPrice || 0),
    securityDeposit: Number(data.securityDeposit || 0),
    imageUrl: data.imageUrl || '',
    additionalImages: Array.isArray(data.additionalImages) ? data.additionalImages : [],
    location: data.location || '',
    city: data.city || 'Lahore',
    condition: data.condition || 'Excellent',
    deliveryOption: data.deliveryOption || 'Both Available',
    deliveryFee: Number(data.deliveryFee || 0),
    rating: Number(data.rating || 5.0),
    reviewCount: Number(data.reviewCount || 0),
    ownerId: data.ownerId || '',
    ownerName: data.ownerName || 'Verified Rentor',
    ownerAvatar: data.ownerAvatar || '',
    ownerRating: Number(data.ownerRating || 5.0),
    ownerResponseTime: data.ownerResponseTime || '< 30 mins',
    isOwnerVerified: Boolean(data.isOwnerVerified),
    rentalConditions: Array.isArray(data.rentalConditions) ? data.rentalConditions : [],
    features: Array.isArray(data.features) ? data.features : [],
    availability: data.availability || 'Available',
    instantBooking: Boolean(data.instantBooking),
  };
}

export function subscribePublicItems(
  onItems: (items: RentalItem[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const path = 'items';
  const q = query(
    collection(db, path),
    where('availability', 'in', ['Available', 'Rented', 'Reserved']),
    limit(50)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const list = snapshot.docs.map((d) => mapItemDoc(d.id, d.data()));
      onItems(list);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        if (onError && wrapped instanceof Error) onError(wrapped);
      }
    }
  );
}

export async function createRentalItem(item: RentalItem, uid: string): Promise<RentalItem> {
  const itemId = sanitizeFirestoreId(item.id, `item-${Date.now()}`);
  const path = `items/${itemId}`;
  const rawTitle = clampStr(item.title, 160, 'Rental Equipment');
  const safeTitle = rawTitle.length >= 3 ? rawTitle : 'Rental Equipment';
  const fallbackCover =
    'https://images.unsplash.com/photo-1516035069371-29a1b244cc32?auto=format&fit=crop&w=800&q=80';
  const safeOwnerAvatar =
    item.ownerAvatar && !item.ownerAvatar.startsWith('data:')
      ? clampStr(item.ownerAvatar, 500)
      : '';

  const payload = {
    id: itemId,
    title: safeTitle,
    category: item.category === 'All' ? 'Cameras & Optics' : item.category,
    description: clampStr(item.description, 1500, 'Maintained in excellent working order.'),
    dailyPrice: Math.max(0, Math.min(500000, Number(item.dailyPrice) || 0)),
    weeklyPrice: Math.max(0, Math.min(3000000, Number(item.weeklyPrice) || 0)),
    securityDeposit: Math.max(0, Math.min(1000000, Number(item.securityDeposit) || 0)),
    imageUrl: clampStr(item.imageUrl, 150000, fallbackCover),
    additionalImages: clampList(item.additionalImages, 4, 150000),
    location: clampStr(item.location, 120, 'Lahore'),
    city: clampStr(item.city, 60, 'Lahore'),
    condition: item.condition || 'Excellent',
    deliveryOption: item.deliveryOption || 'Both Available',
    deliveryFee: Math.max(0, Math.min(50000, Number(item.deliveryFee) || 0)),
    rating: Math.max(0, Math.min(5, Number(item.rating) || 5.0)),
    reviewCount: Math.max(0, Math.min(100000, Number(item.reviewCount) || 0)),
    ownerId: uid,
    ownerName: clampStr(item.ownerName, 100, 'Verified Rentor'),
    ownerAvatar: safeOwnerAvatar,
    ownerRating: Math.max(0, Math.min(5, Number(item.ownerRating) || 5.0)),
    ownerResponseTime: clampStr(item.ownerResponseTime, 40, '< 30 mins'),
    isOwnerVerified: Boolean(item.isOwnerVerified),
    rentalConditions: clampList(item.rentalConditions, 10, 250),
    features: clampList(item.features, 10, 120),
    availability: item.availability || 'Available',
    instantBooking: Boolean(item.instantBooking),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'items', payload.id), payload);
    return {
      ...item,
      id: payload.id,
      title: payload.title,
      category: payload.category,
      description: payload.description,
      dailyPrice: payload.dailyPrice,
      weeklyPrice: payload.weeklyPrice,
      securityDeposit: payload.securityDeposit,
      imageUrl: payload.imageUrl,
      additionalImages: payload.additionalImages,
      location: payload.location,
      city: payload.city,
      ownerId: payload.ownerId,
      ownerName: payload.ownerName,
      ownerAvatar: payload.ownerAvatar,
      rentalConditions: payload.rentalConditions,
      features: payload.features,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateRentalItem(
  itemId: string,
  updates: Partial<RentalItem>
): Promise<void> {
  const path = `items/${itemId}`;
  const payload: Record<string, unknown> = {
    updatedAt: serverTimestamp(),
  };
  if (updates.title !== undefined) {
    const t = clampStr(updates.title, 160, 'Rental Equipment');
    payload.title = t.length >= 3 ? t : 'Rental Equipment';
  }
  if (updates.category !== undefined) {
    payload.category = updates.category === 'All' ? 'Cameras & Optics' : updates.category;
  }
  if (updates.description !== undefined) {
    payload.description = clampStr(updates.description, 1500, 'Maintained in excellent working order.');
  }
  if (updates.dailyPrice !== undefined) payload.dailyPrice = Math.max(0, Math.min(500000, Number(updates.dailyPrice) || 0));
  if (updates.weeklyPrice !== undefined) payload.weeklyPrice = Math.max(0, Math.min(3000000, Number(updates.weeklyPrice) || 0));
  if (updates.securityDeposit !== undefined) payload.securityDeposit = Math.max(0, Math.min(1000000, Number(updates.securityDeposit) || 0));
  if (updates.imageUrl !== undefined) {
    payload.imageUrl = clampStr(
      updates.imageUrl,
      150000,
      'https://images.unsplash.com/photo-1516035069371-29a1b244cc32?auto=format&fit=crop&w=800&q=80'
    );
  }
  if (updates.additionalImages !== undefined) payload.additionalImages = clampList(updates.additionalImages, 4, 150000);
  if (updates.location !== undefined) payload.location = clampStr(updates.location, 120, 'Lahore');
  if (updates.city !== undefined) payload.city = clampStr(updates.city, 60, 'Lahore');
  if (updates.condition !== undefined) payload.condition = updates.condition;
  if (updates.deliveryOption !== undefined) payload.deliveryOption = updates.deliveryOption;
  if (updates.deliveryFee !== undefined) payload.deliveryFee = Math.max(0, Math.min(50000, Number(updates.deliveryFee) || 0));
  if (updates.rentalConditions !== undefined) payload.rentalConditions = clampList(updates.rentalConditions, 10, 250);
  if (updates.features !== undefined) payload.features = clampList(updates.features, 10, 120);
  if (updates.availability !== undefined) payload.availability = updates.availability;
  if (updates.instantBooking !== undefined) payload.instantBooking = Boolean(updates.instantBooking);

  try {
    await updateDoc(doc(db, 'items', itemId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function toggleItemInstantBooking(
  itemId: string,
  nextValue: boolean
): Promise<void> {
  const path = `items/${itemId}`;
  try {
    await updateDoc(doc(db, 'items', itemId), {
      instantBooking: Boolean(nextValue),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteRentalItem(itemId: string): Promise<void> {
  const path = `items/${itemId}`;
  try {
    await deleteDoc(doc(db, 'items', itemId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function isDemoCatalogSeeded(): Promise<boolean> {
  const path = 'meta/seed_v1';
  try {
    const snap = await getDoc(doc(db, 'meta', 'seed_v1'));
    return snap.exists();
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function seedDemoCatalogOnce(
  uid: string,
  ownerName: string,
  isOwnerVerified: boolean
): Promise<boolean> {
  const seedPath = 'meta/seed_v1';
  try {
    const existingSeed = await getDoc(doc(db, 'meta', 'seed_v1'));
    if (existingSeed.exists()) return false;

    const batch = writeBatch(db);
    const itemsToSeed = INITIAL_ITEMS.slice(0, 8);

    itemsToSeed.forEach((item) => {
      const ref = doc(db, 'items', item.id);
      batch.set(ref, {
        id: item.id,
        title: clampStr(item.title, 160),
        category: item.category,
        description: clampStr(item.description, 1500),
        dailyPrice: item.dailyPrice,
        weeklyPrice: item.weeklyPrice,
        securityDeposit: item.securityDeposit,
        imageUrl: clampStr(item.imageUrl, 150000),
        location: clampStr(item.location, 120),
        city: clampStr(item.city, 60),
        condition: item.condition,
        deliveryOption: item.deliveryOption,
        deliveryFee: item.deliveryFee || 0,
        rating: item.rating,
        reviewCount: item.reviewCount,
        ownerId: uid,
        ownerName: clampStr(ownerName, 100, item.ownerName),
        ownerAvatar: '',
        ownerRating: item.ownerRating,
        ownerResponseTime: clampStr(item.ownerResponseTime, 40),
        isOwnerVerified,
        rentalConditions: clampList(item.rentalConditions, 10, 250),
        features: clampList(item.features, 10, 120),
        availability: item.availability,
        instantBooking: item.instantBooking,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    });

    batch.set(doc(db, 'meta', 'seed_v1'), {
      seededBy: uid,
      itemCount: itemsToSeed.length,
      createdAt: serverTimestamp(),
    });

    await batch.commit();
    return true;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, seedPath);
  }
}

export async function getLiveItemById(itemId: string): Promise<RentalItem | null> {
  const path = `items/${itemId}`;
  try {
    const snap = await getDoc(doc(db, 'items', itemId));
    if (!snap.exists()) return null;
    return mapItemDoc(snap.id, snap.data());
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

// ============================================================================
// BOOKINGS & ESCROW LIFECYCLE
// ============================================================================
function mapBookingDoc(id: string, data: Record<string, any>): Booking {
  const createdTs = data.createdAt?.toDate ? data.createdAt.toDate().toISOString().slice(0, 10) : data.createdAt || '';
  return {
    id,
    itemId: data.itemId || '',
    itemTitle: data.itemTitle || '',
    itemImage: data.itemImage || '',
    category: data.category || 'Cameras & Optics',
    ownerId: data.ownerId || '',
    ownerName: data.ownerName || '',
    renterId: data.renterId || '',
    renterName: data.renterName || '',
    startDate: data.startDate || '',
    endDate: data.endDate || '',
    totalDays: Number(data.totalDays || 1),
    dailyRate: Number(data.dailyRate || 0),
    rentalSubtotal: Number(data.rentalSubtotal || 0),
    securityDeposit: Number(data.securityDeposit || 0),
    serviceFee: Number(data.serviceFee || 0),
    deliveryFee: Number(data.deliveryFee || 0),
    totalPaid: Number(data.totalPaid || 0),
    deliveryMethod: data.deliveryMethod || 'Self Pickup',
    status: data.status || 'Pending Approval',
    pickupLocation: data.pickupLocation || '',
    pickupCode: data.pickupCode || '',
    createdAt: typeof createdTs === 'string' ? createdTs : '',
    depositStatus: data.depositStatus || 'Held in Escrow',
    returnInspectionPassed: data.returnInspectionPassed,
    hasReviewed: data.hasReviewed,
    reviewRating: data.reviewRating,
    reviewText: data.reviewText,
    paymentMethod: data.paymentMethod,
    paymentAccountName: data.paymentAccountName,
    paymentMaskedDetail: data.paymentMaskedDetail,
    paymentStatus: data.paymentStatus,
    paidAt: data.paidAt,
  };
}

export function subscribeUserBookings(
  uid: string,
  isAdmin: boolean,
  onBookings: (bookings: Booking[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const path = 'bookings';

  if (isAdmin) {
    const qAll = query(collection(db, path), limit(50));
    return onSnapshot(
      qAll,
      (snap) => {
        onBookings(snap.docs.map((d) => mapBookingDoc(d.id, d.data())));
      },
      (error) => {
        try {
          handleFirestoreError(error, OperationType.LIST, path);
        } catch (wrapped) {
          if (onError && wrapped instanceof Error) onError(wrapped);
        }
      }
    );
  }

  let renterDocs: Booking[] = [];
  let ownerDocs: Booking[] = [];

  const emitMerged = () => {
    const mergedMap = new Map<string, Booking>();
    [...renterDocs, ...ownerDocs].forEach((b) => mergedMap.set(b.id, b));
    const merged = Array.from(mergedMap.values()).sort((a, b) =>
      b.startDate.localeCompare(a.startDate)
    );
    onBookings(merged);
  };

  const qRenter = query(collection(db, path), where('renterId', '==', uid), limit(50));
  const qOwner = query(collection(db, path), where('ownerId', '==', uid), limit(50));

  const unsubRenter = onSnapshot(
    qRenter,
    (snap) => {
      renterDocs = snap.docs.map((d) => mapBookingDoc(d.id, d.data()));
      emitMerged();
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        if (onError && wrapped instanceof Error) onError(wrapped);
      }
    }
  );

  const unsubOwner = onSnapshot(
    qOwner,
    (snap) => {
      ownerDocs = snap.docs.map((d) => mapBookingDoc(d.id, d.data()));
      emitMerged();
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        if (onError && wrapped instanceof Error) onError(wrapped);
      }
    }
  );

  return () => {
    unsubRenter();
    unsubOwner();
  };
}

const VALID_PAYMENT_METHODS = ['EasyPaisa', 'JazzCash', 'Visa Card', 'Mastercard'] as const;
const normalizePaymentMethod = (
  val: unknown
): 'EasyPaisa' | 'JazzCash' | 'Visa Card' | 'Mastercard' => {
  return VALID_PAYMENT_METHODS.includes(val as any)
    ? (val as 'EasyPaisa' | 'JazzCash' | 'Visa Card' | 'Mastercard')
    : 'EasyPaisa';
};

export async function createBookingRecord(booking: Booking, uid: string): Promise<Booking> {
  const bookingId = sanitizeFirestoreId(booking.id, `BKG-${Date.now()}`);
  const path = `bookings/${bookingId}`;
  const paymentMethod = normalizePaymentMethod(booking.paymentMethod);
  const paymentAccountName = clampStr(
    booking.paymentAccountName || booking.renterName,
    100,
    'RentMate Member'
  );
  const paymentMaskedDetail = clampStr(
    booking.paymentMaskedDetail || paymentMethod,
    60,
    paymentMethod
  );
  const paidAt = clampStr(booking.paidAt || new Date().toISOString(), 40);
  const fallbackImage =
    'https://images.unsplash.com/photo-1516035069371-29a1b244cc32?auto=format&fit=crop&w=800&q=80';

  const payload = {
    id: bookingId,
    itemId: sanitizeFirestoreId(booking.itemId, 'item'),
    itemTitle: clampStr(booking.itemTitle, 160, 'Rental Equipment'),
    itemImage: clampStr(booking.itemImage, 150000, fallbackImage),
    category: booking.category === 'All' ? 'Cameras & Optics' : booking.category,
    ownerId: sanitizeFirestoreId(booking.ownerId, uid),
    ownerName: clampStr(booking.ownerName, 100, 'Verified Rentor'),
    renterId: uid,
    renterName: clampStr(booking.renterName, 100, 'RentMate Member'),
    startDate: clampStr(booking.startDate, 20, new Date().toISOString().slice(0, 10)),
    endDate: clampStr(booking.endDate, 20, new Date().toISOString().slice(0, 10)),
    totalDays: Math.max(1, Math.min(365, Number(booking.totalDays) || 1)),
    dailyRate: Math.max(0, Math.min(500000, Number(booking.dailyRate) || 0)),
    rentalSubtotal: Math.max(0, Math.min(5000000, Number(booking.rentalSubtotal) || 0)),
    securityDeposit: Math.max(0, Math.min(1000000, Number(booking.securityDeposit) || 0)),
    serviceFee: Math.max(0, Math.min(1000000, Number(booking.serviceFee) || 0)),
    deliveryFee: Math.max(0, Math.min(50000, Number(booking.deliveryFee) || 0)),
    totalPaid: Math.max(0, Math.min(10000000, Number(booking.totalPaid) || 0)),
    deliveryMethod:
      booking.deliveryMethod === 'Local Delivery'
        ? ('Local Delivery' as const)
        : ('Self Pickup' as const),
    status:
      booking.status === 'Ready for Pickup'
        ? ('Ready for Pickup' as const)
        : ('Pending Approval' as const),
    pickupLocation: clampStr(booking.pickupLocation, 200, 'Pakistan'),
    pickupCode: clampStr(booking.pickupCode, 20, 'PK-0000'),
    depositStatus: 'Held in Escrow' as const,
    paymentMethod,
    paymentAccountName,
    paymentMaskedDetail,
    paymentStatus: 'Payment Received' as const,
    paidAt,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'bookings', payload.id), payload);
    return {
      ...booking,
      id: payload.id,
      itemId: payload.itemId,
      ownerId: payload.ownerId,
      ownerName: payload.ownerName,
      renterId: payload.renterId,
      renterName: payload.renterName,
      status: payload.status,
      depositStatus: payload.depositStatus,
      paymentMethod: payload.paymentMethod,
      paymentAccountName: payload.paymentAccountName,
      paymentMaskedDetail: payload.paymentMaskedDetail,
      paymentStatus: payload.paymentStatus,
      paidAt: payload.paidAt,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateBookingStatusInDb(
  bookingId: string,
  newStatus: Booking['status'],
  depositStatus?: Booking['depositStatus']
): Promise<void> {
  const path = `bookings/${bookingId}`;
  const updatePayload: Record<string, unknown> = {
    status: newStatus,
    updatedAt: serverTimestamp(),
  };

  if (newStatus === 'Completed') {
    updatePayload.depositStatus = depositStatus || 'Refunded';
    updatePayload.returnInspectionPassed = true;
  } else if (depositStatus) {
    updatePayload.depositStatus = depositStatus;
  }

  try {
    await updateDoc(doc(db, 'bookings', bookingId), updatePayload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function submitBookingReviewInDb(
  bookingId: string,
  rating: number,
  comment: string
): Promise<void> {
  const path = `bookings/${bookingId}`;
  try {
    await updateDoc(doc(db, 'bookings', bookingId), {
      hasReviewed: true,
      reviewRating: Math.max(1, Math.min(5, Number(rating) || 5)),
      reviewText: clampStr(comment, 600),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteBookingRecord(bookingId: string): Promise<void> {
  const path = `bookings/${bookingId}`;
  try {
    await deleteDoc(doc(db, 'bookings', bookingId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ============================================================================
// PAYMENT HISTORY (REAL-TIME SUBSCRIPTION)
// ============================================================================
function mapPaymentDoc(id: string, data: Record<string, any>): PaymentRecord {
  const paidTs = data.paidAt || (data.createdAt?.toDate ? data.createdAt.toDate().toISOString() : new Date().toISOString());
  return {
    id,
    bookingId: data.bookingId || '',
    itemId: data.itemId || '',
    itemTitle: data.itemTitle || '',
    buyerId: data.buyerId || '',
    buyerName: data.buyerName || '',
    ownerId: data.ownerId || '',
    ownerName: data.ownerName || '',
    amount: Number(data.amount || 0),
    rentalEarning: Number(data.rentalEarning || 0),
    securityDeposit: Number(data.securityDeposit || 0),
    paymentMethod: data.paymentMethod || 'EasyPaisa',
    accountHolderName: data.accountHolderName || 'Demo User',
    maskedAccount: data.maskedAccount || data.paymentMethod || 'EasyPaisa',
    status: data.status || 'Payment Received',
    paidAt: typeof paidTs === 'string' ? paidTs : '',
  };
}

export function subscribeUserPayments(
  uid: string,
  isAdmin: boolean,
  onPayments: (payments: PaymentRecord[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const path = 'payments';

  if (isAdmin) {
    const qAll = query(collection(db, path), limit(50));
    return onSnapshot(
      qAll,
      (snap) => {
        const list = snap.docs
          .map((d) => mapPaymentDoc(d.id, d.data()))
          .sort((a, b) => b.paidAt.localeCompare(a.paidAt));
        onPayments(list);
      },
      (error) => {
        try {
          handleFirestoreError(error, OperationType.LIST, path);
        } catch (wrapped) {
          if (onError && wrapped instanceof Error) onError(wrapped);
        }
      }
    );
  }

  let buyerDocs: PaymentRecord[] = [];
  let ownerDocs: PaymentRecord[] = [];

  const emitMerged = () => {
    const mergedMap = new Map<string, PaymentRecord>();
    [...buyerDocs, ...ownerDocs].forEach((p) => mergedMap.set(p.id, p));
    const merged = Array.from(mergedMap.values()).sort((a, b) =>
      b.paidAt.localeCompare(a.paidAt)
    );
    onPayments(merged);
  };

  const qBuyer = query(collection(db, path), where('buyerId', '==', uid), limit(50));
  const qOwner = query(collection(db, path), where('ownerId', '==', uid), limit(50));

  const unsubBuyer = onSnapshot(
    qBuyer,
    (snap) => {
      buyerDocs = snap.docs.map((d) => mapPaymentDoc(d.id, d.data()));
      emitMerged();
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        if (onError && wrapped instanceof Error) onError(wrapped);
      }
    }
  );

  const unsubOwner = onSnapshot(
    qOwner,
    (snap) => {
      ownerDocs = snap.docs.map((d) => mapPaymentDoc(d.id, d.data()));
      emitMerged();
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        if (onError && wrapped instanceof Error) onError(wrapped);
      }
    }
  );

  return () => {
    unsubBuyer();
    unsubOwner();
  };
}

export async function createPaymentRecordInDb(
  payment: PaymentRecord,
  uid: string
): Promise<PaymentRecord> {
  const paymentId = sanitizeFirestoreId(payment.id, `PAY-${Date.now()}`);
  const path = `payments/${paymentId}`;
  const paymentMethod = normalizePaymentMethod(payment.paymentMethod);

  const payload = {
    id: paymentId,
    bookingId: sanitizeFirestoreId(payment.bookingId, `BKG-${Date.now()}`),
    itemId: sanitizeFirestoreId(payment.itemId, 'item'),
    itemTitle: clampStr(payment.itemTitle, 160, 'Rental Equipment'),
    buyerId: uid,
    buyerName: clampStr(payment.buyerName, 100, 'RentMate Member'),
    ownerId: sanitizeFirestoreId(payment.ownerId, uid),
    ownerName: clampStr(payment.ownerName, 100, 'Verified Rentor'),
    amount: Math.max(0, Math.min(10000000, Number(payment.amount) || 0)),
    rentalEarning: Math.max(0, Math.min(5000000, Number(payment.rentalEarning) || 0)),
    securityDeposit: Math.max(0, Math.min(1000000, Number(payment.securityDeposit) || 0)),
    paymentMethod,
    accountHolderName: clampStr(payment.accountHolderName, 100, payment.buyerName || 'Demo User'),
    maskedAccount: clampStr(payment.maskedAccount, 60, paymentMethod),
    status: 'Payment Received' as const,
    paidAt: clampStr(payment.paidAt, 40, new Date().toISOString()),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'payments', payload.id), payload);
    return {
      ...payment,
      id: payload.id,
      bookingId: payload.bookingId,
      itemId: payload.itemId,
      buyerId: payload.buyerId,
      ownerId: payload.ownerId,
      paymentMethod: payload.paymentMethod,
      accountHolderName: payload.accountHolderName,
      maskedAccount: payload.maskedAccount,
      status: payload.status,
      paidAt: payload.paidAt,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updatePaymentStatusInDb(
  paymentId: string,
  status: 'Completed' | 'Refunded'
): Promise<void> {
  const path = `payments/${paymentId}`;
  try {
    await updateDoc(doc(db, 'payments', paymentId), {
      status: status === 'Refunded' ? 'Refunded' : 'Completed',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

// ============================================================================
// PER-USER GROUPED RECORDS (/users/{uid}/records/{recordId})
// ============================================================================
function mapUserRecordDoc(id: string, data: Record<string, any>): UserRecord {
  return {
    id,
    recordType: data.recordType === 'earning' ? 'earning' : 'rental',
    userId: data.userId || '',
    userName: data.userName || 'RentMate Member',
    userEmail: data.userEmail || '',
    bookingId: data.bookingId || '',
    paymentId: data.paymentId || '',
    itemId: data.itemId || '',
    itemTitle: data.itemTitle || '',
    category: data.category || 'Cameras & Optics',
    counterpartyId: data.counterpartyId || '',
    counterpartyName: data.counterpartyName || '',
    amountSpent: Number(data.amountSpent || 0),
    rentalEarning: Number(data.rentalEarning || 0),
    securityDeposit: Number(data.securityDeposit || 0),
    rentedSince: data.rentedSince || data.startDate || '',
    startDate: data.startDate || '',
    endDate: data.endDate || '',
    durationDays: Number(data.durationDays || 1),
    durationLabel: data.durationLabel || '1 day',
    bookingStatus: data.bookingStatus || 'Pending Approval',
    depositStatus: data.depositStatus || 'Held in Escrow',
    paymentMethod: data.paymentMethod || 'EasyPaisa',
    accountHolderName: data.accountHolderName || data.userName || 'Demo User',
    maskedAccount: data.maskedAccount || data.paymentMethod || 'EasyPaisa',
    paymentStatus: data.paymentStatus || 'Payment Received',
    paidAt: data.paidAt || '',
  };
}

export function subscribeUserRecords(
  uid: string,
  onRecords: (records: UserRecord[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const path = `users/${uid}/records`;
  const q = query(collection(db, 'users', uid, 'records'), where('userId', '==', uid), limit(50));

  return onSnapshot(
    q,
    (snapshot) => {
      const list = snapshot.docs
        .map((d) => mapUserRecordDoc(d.id, d.data()))
        .sort((a, b) => (b.paidAt || b.startDate).localeCompare(a.paidAt || a.startDate));
      onRecords(list);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        if (onError && wrapped instanceof Error) onError(wrapped);
      }
    }
  );
}

export async function createUserRecordInDb(
  record: UserRecord,
  uid: string
): Promise<UserRecord> {
  const recordId = sanitizeFirestoreId(record.id, `REC-${Date.now()}`);
  const path = `users/${uid}/records/${recordId}`;
  const paymentMethod = normalizePaymentMethod(record.paymentMethod);
  const startDate = clampStr(record.startDate, 20, new Date().toISOString().slice(0, 10));
  const endDate = clampStr(record.endDate, 20, startDate);

  const payload = {
    id: recordId,
    recordType: record.recordType === 'earning' ? ('earning' as const) : ('rental' as const),
    userId: uid,
    userName: clampStr(record.userName, 100, 'RentMate Member'),
    userEmail: clampStr(record.userEmail, 150, ''),
    bookingId: sanitizeFirestoreId(record.bookingId, `BKG-${Date.now()}`),
    paymentId: sanitizeFirestoreId(record.paymentId, `PAY-${Date.now()}`),
    itemId: sanitizeFirestoreId(record.itemId, 'item'),
    itemTitle: clampStr(record.itemTitle, 160, 'Rental Equipment'),
    category: record.category === 'All' ? 'Cameras & Optics' : record.category,
    counterpartyId: sanitizeFirestoreId(record.counterpartyId, uid),
    counterpartyName: clampStr(record.counterpartyName, 100, 'RentMate Member'),
    amountSpent: Math.max(0, Math.min(10000000, Number(record.amountSpent) || 0)),
    rentalEarning: Math.max(0, Math.min(5000000, Number(record.rentalEarning) || 0)),
    securityDeposit: Math.max(0, Math.min(1000000, Number(record.securityDeposit) || 0)),
    rentedSince: clampStr(record.rentedSince || startDate, 40, startDate),
    startDate,
    endDate,
    durationDays: Math.max(1, Math.min(365, Number(record.durationDays) || 1)),
    durationLabel: clampStr(record.durationLabel, 40, '1 day'),
    bookingStatus: record.bookingStatus || 'Pending Approval',
    depositStatus: record.depositStatus || 'Held in Escrow',
    paymentMethod,
    accountHolderName: clampStr(record.accountHolderName, 100, record.userName || 'Demo User'),
    maskedAccount: clampStr(record.maskedAccount, 60, paymentMethod),
    paymentStatus: record.paymentStatus || 'Payment Received',
    paidAt: clampStr(record.paidAt, 40, new Date().toISOString()),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'users', uid, 'records', payload.id), payload);
    return {
      ...record,
      id: payload.id,
      userId: uid,
      recordType: payload.recordType,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateUserRecordInDb(
  uid: string,
  recordId: string,
  updates: Partial<
    Pick<
      UserRecord,
      | 'userName'
      | 'userEmail'
      | 'counterpartyName'
      | 'bookingStatus'
      | 'depositStatus'
      | 'paymentStatus'
      | 'amountSpent'
      | 'rentalEarning'
    >
  >
): Promise<void> {
  const path = `users/${uid}/records/${recordId}`;
  const payload: Record<string, unknown> = {
    updatedAt: serverTimestamp(),
  };
  if (updates.userName !== undefined) payload.userName = clampStr(updates.userName, 100, 'RentMate Member');
  if (updates.userEmail !== undefined) payload.userEmail = clampStr(updates.userEmail, 150, '');
  if (updates.counterpartyName !== undefined) {
    payload.counterpartyName = clampStr(updates.counterpartyName, 100, 'RentMate Member');
  }
  if (updates.bookingStatus !== undefined) payload.bookingStatus = updates.bookingStatus;
  if (updates.depositStatus !== undefined) payload.depositStatus = updates.depositStatus;
  if (updates.paymentStatus !== undefined) payload.paymentStatus = updates.paymentStatus;
  if (updates.amountSpent !== undefined) {
    payload.amountSpent = Math.max(0, Math.min(10000000, Number(updates.amountSpent) || 0));
  }
  if (updates.rentalEarning !== undefined) {
    payload.rentalEarning = Math.max(0, Math.min(5000000, Number(updates.rentalEarning) || 0));
  }

  try {
    await updateDoc(doc(db, 'users', uid, 'records', recordId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteUserRecordInDb(uid: string, recordId: string): Promise<void> {
  const path = `users/${uid}/records/${recordId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'records', recordId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ============================================================================
// USER NOTIFICATIONS
// ============================================================================
export function subscribeUserNotifications(
  uid: string,
  onNotifs: (notifs: NotificationItem[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const path = 'notifications';
  const q = query(collection(db, path), where('userId', '==', uid), limit(30));

  return onSnapshot(
    q,
    (snap) => {
      const list: NotificationItem[] = snap.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          title: data.title || '',
          message: data.message || '',
          timestamp: data.timestamp || 'Just now',
          type: data.type || 'system',
          isRead: Boolean(data.isRead),
          bookingId: data.bookingId,
        };
      });
      onNotifs(list);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        if (onError && wrapped instanceof Error) onError(wrapped);
      }
    }
  );
}

export async function createNotificationInDb(
  uid: string,
  notif: NotificationItem,
  userName?: string | null
): Promise<void> {
  const path = `notifications/${notif.id}`;
  const resolvedUserName = resolveUserDisplayName(
    userName,
    auth.currentUser?.displayName,
    auth.currentUser?.email
  );
  const payload: Record<string, unknown> = {
    id: clampStr(notif.id, 128),
    userId: uid,
    userName: clampStr(resolvedUserName, 100, 'RentMate Member'),
    title: clampStr(notif.title, 160),
    message: clampStr(notif.message, 400),
    timestamp: clampStr(notif.timestamp, 40, 'Just now'),
    type: notif.type || 'system',
    isRead: Boolean(notif.isRead),
    createdAt: serverTimestamp(),
  };
  if (notif.bookingId) {
    payload.bookingId = clampStr(notif.bookingId, 128);
  }

  try {
    await setDoc(doc(db, 'notifications', String(payload.id)), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function markNotificationReadInDb(notifId: string): Promise<void> {
  const path = `notifications/${notifId}`;
  try {
    await updateDoc(doc(db, 'notifications', notifId), { isRead: true });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function markNotificationsReadInDb(notifIds: string[]): Promise<void> {
  if (notifIds.length === 0) return;
  const path = 'notifications';
  try {
    const batch = writeBatch(db);
    notifIds.slice(0, 30).forEach((id) => {
      batch.update(doc(db, 'notifications', id), { isRead: true });
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteNotificationInDb(notifId: string): Promise<void> {
  const path = `notifications/${notifId}`;
  try {
    await deleteDoc(doc(db, 'notifications', notifId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function clearNotificationsInDb(notifIds: string[]): Promise<void> {
  if (notifIds.length === 0) return;
  const path = 'notifications';
  try {
    const batch = writeBatch(db);
    notifIds.slice(0, 30).forEach((id) => {
      batch.delete(doc(db, 'notifications', id));
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
