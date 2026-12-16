import React, { useState, useEffect, useRef } from 'react';
import { onAuthStateChanged, signOut, User as FirebaseUser } from 'firebase/auth';
import { auth, ADMIN_EMAIL, resetFirestoreConnection } from './firebase';
import {
  checkIsAdmin,
  getUserProfile,
  subscribeUserProfile,
  loadAllUsersForAdmin,
  adminSetUserVerification,
  subscribePublicItems,
  isDemoCatalogSeeded,
  seedDemoCatalogOnce,
  getLiveItemById,
  subscribeUserBookings,
  subscribeUserPayments,
  subscribeUserRecords,
  subscribeUserNotifications,
  createNotificationInDb,
  markNotificationReadInDb,
  markNotificationsReadInDb,
  deleteNotificationInDb,
  clearNotificationsInDb,
  resolveUserDisplayName,
} from './services/firestoreService';
import {
  createItemViaApi,
  updateItemViaApi,
  deleteItemViaApi,
  createBookingViaApi,
  updateBookingViaApi,
  deleteBookingViaApi,
  createPaymentViaApi,
  updatePaymentStatusViaApi,
  createProfileViaApi,
  updateProfileViaApi,
  createUserRecordViaApi,
  updateUserRecordViaApi,
  deleteUserRecordViaApi,
} from './services/apiClient';

import { Header } from './components/Header';
import { HomeHero } from './components/HomeHero';
import { BrowseItems } from './components/BrowseItems';
import { ItemDetailModal } from './components/ItemDetailModal';
import { ItemLifecycleModal } from './components/ItemLifecycleModal';
import { UserProfile } from './components/UserProfile';
import { AddItemModal } from './components/AddItemModal';
import { AuthModal } from './components/AuthModal';
import { AuthPage } from './components/AuthPage';
import { AIChatbot } from './components/AIChatbot';
import { NotificationsDrawer } from './components/NotificationsDrawer';
import { AdminPanel } from './components/AdminPanel';
import { Footer } from './components/Footer';

import {
  RentalItem,
  Booking,
  PaymentRecord,
  UserRecord,
  UserAccount,
  NotificationItem,
  CategoryType,
} from './types/rental';

import { INITIAL_ITEMS } from './data/mockData';

const DEMO_ADMIN_NAME = 'Shazeb Admin';
const DEMO_ADMIN_PHONE = '+92 300 9876543';
const DEMO_ADMIN_CNIC = '42201-7654321-1';
const DEMO_ADMIN_CITY = 'Karachi';

export default function App() {
  // Navigation State
  const [currentTab, setCurrentTab] = useState<string>('home');

  // Firebase Auth & Profile State
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [authReady, setAuthReady] = useState<boolean>(false);
  const [needsOnboarding, setNeedsOnboarding] = useState<boolean>(false);
  const [isAdmin, setIsAdmin] = useState<boolean>(false);
  const [currentUser, setCurrentUser] = useState<UserAccount | null>(null);
  const [fatalError, setFatalError] = useState<Error | null>(null);

  // Core Firestore-Backed State
  const [firestoreItems, setFirestoreItems] = useState<RentalItem[]>([]);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [payments, setPayments] = useState<PaymentRecord[]>([]);
  const [userRecords, setUserRecords] = useState<UserRecord[]>([]);
  const [bookingsReady, setBookingsReady] = useState<boolean>(false);
  const [paymentsReady, setPaymentsReady] = useState<boolean>(false);
  const [recordsReady, setRecordsReady] = useState<boolean>(false);
  const [allUsers, setAllUsers] = useState<UserAccount[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [catalogSeeded, setCatalogSeeded] = useState<boolean>(false);
  const [isSeedingCatalog, setIsSeedingCatalog] = useState<boolean>(false);
  const lastSummarySyncRef = useRef<string>('');

  // Search & Filter routing
  const [browseCategory, setBrowseCategory] = useState<CategoryType>('All');
  const [browseQuery, setBrowseQuery] = useState<string>('');
  const [browseCity, setBrowseCity] = useState<string>('All');

  // Modals & Drawers
  const [selectedItemForDetail, setSelectedItemForDetail] = useState<RentalItem | null>(null);
  const [activeLifecycleBookingId, setActiveLifecycleBookingId] = useState<string | null>(null);
  const [isAddItemOpen, setIsAddItemOpen] = useState<boolean>(false);
  const [editingItem, setEditingItem] = useState<RentalItem | null>(null);
  const [isNotificationsOpen, setIsNotificationsOpen] = useState<boolean>(false);
  const [isAIChatOpen, setIsAIChatOpen] = useState<boolean>(false);
  const [aiChatInitialQuery, setAIChatInitialQuery] = useState<string>('');

  // Auth Modal State
  const [isAuthOpen, setIsAuthOpen] = useState<boolean>(false);
  const [authMode, setAuthMode] = useState<'signin' | 'signup'>('signin');

  // Throw fatal Firestore errors so React ErrorBoundary renders recovery UI
  if (fatalError) {
    throw fatalError;
  }

  // Subscribe to Public Catalog
  useEffect(() => {
    const unsub = subscribePublicItems(
      (liveItems) => {
        setFirestoreItems(liveItems);
        if (liveItems.length > 0) {
          setCatalogSeeded(true);
        }
      },
      (err) => setFatalError(err)
    );
    return () => unsub();
  }, []);

  // Helper to apply loaded/verified user session
  const syncVerifiedSession = async (fbUser: FirebaseUser) => {
    if (!fbUser.emailVerified) {
      setCurrentUser(null);
      setIsAdmin(false);
      setNeedsOnboarding(true);
      setCurrentTab('auth');
      return;
    }

    // Ensure the ID token claims reflect email_verified: true and reset any stale Firestore WebChannel
    try {
      const tokenResult = await fbUser.getIdTokenResult();
      if (!tokenResult?.claims?.email_verified) {
        await fbUser.getIdToken(true);
        await resetFirestoreConnection();
      }
    } catch {
      await fbUser.getIdToken(true).catch(() => {});
      await resetFirestoreConnection();
    }

    const [adminFlag, profile, seededFlag] = await Promise.all([
      checkIsAdmin(fbUser.uid, fbUser.email, fbUser.emailVerified),
      getUserProfile(fbUser.uid),
      isDemoCatalogSeeded().catch(() => false),
    ]);

    setIsAdmin(adminFlag);
    setCatalogSeeded(seededFlag);

    if (!profile) {
      // Single dedicated Admin Console account (shazeb8aug@gmail.com) — Admin-only, never Buyer or Seller
      if (adminFlag) {
        const resolvedAdminName = resolveUserDisplayName(
          fbUser.displayName,
          fbUser.displayName,
          fbUser.email || ADMIN_EMAIL
        ) || DEMO_ADMIN_NAME;
        const createdAdmin = await createProfileViaApi({
          name: resolvedAdminName,
          email: fbUser.email || ADMIN_EMAIL,
          phone: DEMO_ADMIN_PHONE,
          cnic: DEMO_ADMIN_CNIC,
          city: DEMO_ADMIN_CITY,
          role: 'admin',
          bio: 'Platform Administrator · RentMate Pakistan Admin Console Only.',
        });
        try {
          sessionStorage.removeItem(`rentmate_pending_profile_${fbUser.uid}`);
        } catch {
          // Ignore storage removal errors
        }
        const normalizedAdmin: UserAccount = {
          ...createdAdmin,
          role: 'admin',
          phone: createdAdmin.phone || DEMO_ADMIN_PHONE,
          cnic: createdAdmin.cnic || DEMO_ADMIN_CNIC,
          isIdentityVerified: true,
          payoutMethodSet: false,
        };
        setCurrentUser(normalizedAdmin);
        setNeedsOnboarding(false);
        const adminWelcome: NotificationItem = {
          id: `notif-${Date.now()}`,
          title: 'Admin Console Active',
          message: `Signed in as ${normalizedAdmin.email} (Admin Console Only).`,
          timestamp: 'Just now',
          type: 'system',
          isRead: false,
        };
        await createNotificationInDb(fbUser.uid, adminWelcome, normalizedAdmin.name).catch(() => {});
        setCurrentTab('admin');
        return;
      }

      // Check if user just verified after Email/Password signup with pending form data
      let pendingRaw: string | null = null;
      try {
        pendingRaw = sessionStorage.getItem(`rentmate_pending_profile_${fbUser.uid}`);
      } catch {
        pendingRaw = null;
      }

      if (pendingRaw) {
        try {
          const parsed = JSON.parse(pendingRaw);
          const resolvedPendingName = resolveUserDisplayName(
            parsed.name,
            fbUser.displayName,
            fbUser.email
          );
          const createdProfile = await createProfileViaApi({
            name: resolvedPendingName,
            email: fbUser.email || 'user@rentmate.pk',
            phone: parsed.phone || '+92 300 0000000',
            cnic: parsed.cnic || '',
            city: parsed.city || 'Karachi',
            role: parsed.role === 'owner' ? 'owner' : 'renter',
          });
          try {
            sessionStorage.removeItem(`rentmate_pending_profile_${fbUser.uid}`);
          } catch {
            // Ignore storage removal errors
          }
          setCurrentUser(createdProfile);
          setNeedsOnboarding(false);
          if (!seededFlag) {
            seedDemoCatalogOnce(fbUser.uid, createdProfile.name, createdProfile.isIdentityVerified)
              .then((seeded) => {
                if (seeded) setCatalogSeeded(true);
              })
              .catch(() => {});
          }
          const welcomeNotif: NotificationItem = {
            id: `notif-${Date.now()}`,
            title: 'Welcome to RentMate Pakistan',
            message: `Your ${createdProfile.role === 'owner' ? 'Rentor' : 'Buyer'} profile in ${createdProfile.city} is now active with PKR escrow protection.`,
            timestamp: 'Just now',
            type: 'system',
            isRead: false,
          };
          await createNotificationInDb(fbUser.uid, welcomeNotif, createdProfile.name).catch(() => {});
          setCurrentTab(createdProfile.role === 'owner' ? 'listings' : 'dashboard');
          return;
        } catch {
          // Fall through to manual onboarding form
        }
      }

      setCurrentUser(null);
      setNeedsOnboarding(true);
      setCurrentTab('auth');
    } else {
      if (adminFlag) {
        const nextCnic = profile.cnic?.trim() ? profile.cnic : DEMO_ADMIN_CNIC;
        const nextPhone = profile.phone?.trim() ? profile.phone : DEMO_ADMIN_PHONE;
        const needsAdminNormalization =
          profile.role !== 'admin' ||
          !profile.cnic?.trim() ||
          !profile.phone?.trim() ||
          !profile.isIdentityVerified ||
          profile.payoutMethodSet;

        if (needsAdminNormalization) {
          await updateProfileViaApi({
            role: 'admin',
            cnic: nextCnic,
            phone: nextPhone,
            isIdentityVerified: true,
            payoutMethodSet: false,
            bio: profile.bio || 'Platform Administrator · RentMate Pakistan Admin Console Only.',
          }).catch(() => {});
        }

        const normalizedAdminProfile: UserAccount = {
          ...profile,
          role: 'admin',
          cnic: nextCnic,
          phone: nextPhone,
          isIdentityVerified: true,
          payoutMethodSet: false,
        };
        setCurrentUser(normalizedAdminProfile);
        setNeedsOnboarding(false);
        setCurrentTab((prevTab) =>
          prevTab === 'auth' ||
          prevTab === 'dashboard' ||
          prevTab === 'bookings' ||
          prevTab === 'listings' ||
          prevTab === 'profile'
            ? 'admin'
            : prevTab
        );
        return;
      }

      setCurrentUser(profile);
      setNeedsOnboarding(false);
      if (!seededFlag) {
        seedDemoCatalogOnce(fbUser.uid, profile.name, profile.isIdentityVerified)
          .then((seeded) => {
            if (seeded) setCatalogSeeded(true);
          })
          .catch(() => {});
      }
      setCurrentTab((prevTab) => {
        if (prevTab !== 'auth') return prevTab;
        return profile.role === 'owner' ? 'listings' : 'dashboard';
      });
    }
  };

  // Firebase Auth State Subscription
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (fbUser) => {
      if (!fbUser) {
        setFirebaseUser(null);
        setCurrentUser(null);
        setNeedsOnboarding(false);
        setIsAdmin(false);
        setBookings([]);
        setPayments([]);
        setUserRecords([]);
        setBookingsReady(false);
        setPaymentsReady(false);
        setRecordsReady(false);
        lastSummarySyncRef.current = '';
        setNotifications([]);
        setAllUsers([]);
        setAuthReady(true);
        return;
      }

      setFirebaseUser(fbUser);
      try {
        await syncVerifiedSession(fbUser);
      } catch (err) {
        setFatalError(err instanceof Error ? err : new Error('Failed to load user session'));
      } finally {
        setAuthReady(true);
      }
    });

    return () => unsub();
  }, []);

  const handleRefreshVerifiedUser = async (): Promise<boolean> => {
    const user = auth.currentUser;
    if (!user) return false;
    await user.reload();
    const refreshedUser = auth.currentUser;
    if (!refreshedUser || !refreshedUser.emailVerified) {
      setFirebaseUser(refreshedUser);
      return false;
    }
    await refreshedUser.getIdToken(true);
    await resetFirestoreConnection();
    setFirebaseUser(refreshedUser);
    await syncVerifiedSession(refreshedUser);
    return true;
  };

  // Scoped Profile, Bookings & Notifications Subscriptions (Authenticated verified users only)
  useEffect(() => {
    if (!authReady || !firebaseUser || !firebaseUser.emailVerified || needsOnboarding) {
      return;
    }

    const unsubProfile = subscribeUserProfile(
      firebaseUser.uid,
      (liveProfile) => {
        if (liveProfile) {
          setCurrentUser(liveProfile);
        }
      },
      (err) => setFatalError(err)
    );

    const unsubBookings = subscribeUserBookings(
      firebaseUser.uid,
      isAdmin,
      (liveBookings) => {
        setBookings(liveBookings);
        setBookingsReady(true);
      },
      (err) => setFatalError(err)
    );

    const unsubPayments = subscribeUserPayments(
      firebaseUser.uid,
      isAdmin,
      (livePayments) => {
        setPayments(livePayments);
        setPaymentsReady(true);
      },
      (err) => setFatalError(err)
    );

    const unsubRecords = subscribeUserRecords(
      firebaseUser.uid,
      (liveRecords) => {
        setUserRecords(liveRecords);
        setRecordsReady(true);
      },
      (err) => setFatalError(err)
    );

    const unsubNotifs = subscribeUserNotifications(
      firebaseUser.uid,
      (liveNotifs) => setNotifications(liveNotifs),
      (err) => setFatalError(err)
    );

    return () => {
      unsubProfile();
      unsubBookings();
      unsubPayments();
      unsubRecords();
      unsubNotifs();
    };
  }, [authReady, firebaseUser, needsOnboarding, isAdmin]);

  // Helper: compute live summary metrics & grouped UserRecord payloads for /users/{uid}
  const computeLiveUserSummary = (
    uid: string,
    allBookings: Booking[],
    allPayments: PaymentRecord[]
  ) => {
    const buyerPayments = allPayments.filter((p) => p.buyerId === uid);
    const buyerPaymentBookingIds = new Set(buyerPayments.map((p) => p.bookingId));

    const totalSpent =
      buyerPayments
        .filter((p) => p.status !== 'Refunded')
        .reduce((sum, p) => sum + (p.amount || 0), 0) +
      allBookings
        .filter((b) => b.renterId === uid && b.status !== 'Cancelled' && !buyerPaymentBookingIds.has(b.id))
        .reduce((sum, b) => sum + (b.totalPaid || 0), 0);

    const myRelevant = allBookings.filter((b) => b.renterId === uid || b.ownerId === uid);
    const activeRentalsCount = myRelevant.filter(
      (b) => b.status !== 'Completed' && b.status !== 'Cancelled'
    ).length;
    const completedRentalsCount = myRelevant.filter((b) => b.status === 'Completed').length;

    return { totalSpent, activeRentalsCount, completedRentalsCount };
  };

  const buildUserRecordPayload = (
    b: Booking,
    p: PaymentRecord | undefined,
    recordType: 'rental' | 'earning',
    uid: string,
    resolvedName: string,
    userEmail: string
  ): UserRecord => {
    const paymentMethod = p?.paymentMethod || b.paymentMethod || 'EasyPaisa';
    const recordId = recordType === 'rental' ? `RENT-${b.id}` : `EARN-${b.id}`;
    const paymentStatus: UserRecord['paymentStatus'] =
      p?.status ||
      (b.status === 'Completed'
        ? 'Completed'
        : b.status === 'Cancelled'
        ? 'Refunded'
        : 'Payment Received');

    return {
      id: recordId,
      recordType,
      userId: uid,
      userName: resolvedName,
      userEmail,
      bookingId: b.id,
      paymentId: p?.id || `PAY-${b.id.replace(/^BKG-/, '')}`,
      itemId: b.itemId,
      itemTitle: b.itemTitle,
      category: b.category,
      counterpartyId: recordType === 'rental' ? b.ownerId : b.renterId,
      counterpartyName:
        recordType === 'rental'
          ? resolveUserDisplayName(b.ownerName, null, null)
          : resolveUserDisplayName(b.renterName, null, null),
      amountSpent:
        recordType === 'rental' ? (b.status === 'Cancelled' ? 0 : p?.amount ?? b.totalPaid) : 0,
      rentalEarning:
        recordType === 'earning' ? (b.status === 'Cancelled' ? 0 : p?.rentalEarning ?? b.rentalSubtotal) : 0,
      securityDeposit: b.securityDeposit,
      rentedSince: b.startDate,
      startDate: b.startDate,
      endDate: b.endDate,
      durationDays: b.totalDays,
      durationLabel: `${b.totalDays} ${b.totalDays === 1 ? 'day' : 'days'}`,
      bookingStatus: b.status,
      depositStatus: b.depositStatus,
      paymentMethod,
      accountHolderName: p?.accountHolderName || b.paymentAccountName || resolvedName,
      maskedAccount: p?.maskedAccount || b.paymentMaskedDetail || paymentMethod,
      paymentStatus,
      paidAt: p?.paidAt || b.paidAt || new Date().toISOString(),
    };
  };

  // Reconcile /users/{uid}/records and /users/{uid} live summary when data changes (skips no-op writes)
  useEffect(() => {
    if (
      !authReady ||
      !firebaseUser ||
      !firebaseUser.emailVerified ||
      needsOnboarding ||
      !currentUser ||
      isAdmin ||
      currentUser.role === 'admin' ||
      !bookingsReady ||
      !paymentsReady ||
      !recordsReady
    ) {
      return;
    }

    const uid = firebaseUser.uid;
    const resolvedName = resolveUserDisplayName(
      currentUser.name,
      firebaseUser.displayName,
      firebaseUser.email
    );
    const userEmail = firebaseUser.email || currentUser.email || 'user@rentmate.pk';
    const paymentByBookingId = new Map<string, PaymentRecord>();
    payments.forEach((p) => paymentByBookingId.set(p.bookingId, p));

    const expectedRecords: UserRecord[] = [];
    bookings.forEach((b) => {
      const p = paymentByBookingId.get(b.id);
      if (b.renterId === uid) {
        expectedRecords.push(buildUserRecordPayload(b, p, 'rental', uid, resolvedName, userEmail));
      }
      if (b.ownerId === uid) {
        expectedRecords.push(buildUserRecordPayload(b, p, 'earning', uid, resolvedName, userEmail));
      }
    });

    const existingMap = new Map<string, UserRecord>();
    userRecords.forEach((r) => existingMap.set(r.id, r));

    const missingRecords = expectedRecords.filter((rec) => !existingMap.has(rec.id));
    const outOfSyncRecords = expectedRecords.filter((rec) => {
      const cur = existingMap.get(rec.id);
      if (!cur) return false;
      if (cur.bookingStatus === 'Completed' || cur.bookingStatus === 'Cancelled') return false;
      return (
        cur.bookingStatus !== rec.bookingStatus ||
        cur.depositStatus !== rec.depositStatus ||
        cur.paymentStatus !== rec.paymentStatus ||
        cur.userName !== rec.userName
      );
    });

    const summary = computeLiveUserSummary(uid, bookings, payments);
    const summaryDiffers =
      (currentUser.totalSpent ?? -1) !== summary.totalSpent ||
      (currentUser.activeRentalsCount ?? -1) !== summary.activeRentalsCount ||
      (currentUser.completedRentalsCount ?? -1) !== summary.completedRentalsCount;

    if (missingRecords.length === 0 && outOfSyncRecords.length === 0 && !summaryDiffers) {
      return;
    }

    const syncSignature = `${uid}|m:${missingRecords.map((r) => r.id).join(',')}|u:${outOfSyncRecords
      .map((r) => `${r.id}:${r.bookingStatus}:${r.paymentStatus}`)
      .join(',')}|s:${summary.totalSpent}:${summary.activeRentalsCount}:${summary.completedRentalsCount}`;

    if (lastSummarySyncRef.current === syncSignature) {
      return;
    }
    lastSummarySyncRef.current = syncSignature;

    (async () => {
      try {
        for (const rec of missingRecords) {
          await createUserRecordViaApi(rec).catch(() => {});
        }
        for (const rec of outOfSyncRecords) {
          await updateUserRecordViaApi(rec.id, {
            userName: rec.userName,
            userEmail: rec.userEmail,
            counterpartyName: rec.counterpartyName,
            bookingStatus: rec.bookingStatus,
            depositStatus: rec.depositStatus,
            paymentStatus: rec.paymentStatus,
            amountSpent: rec.amountSpent,
            rentalEarning: rec.rentalEarning,
          }).catch(() => {});
        }
        if (summaryDiffers) {
          await updateProfileViaApi(summary).catch(() => {});
        }
      } catch {
        // Non-blocking background sync
      }
    })();
  }, [
    authReady,
    firebaseUser,
    needsOnboarding,
    currentUser,
    bookings,
    payments,
    userRecords,
    bookingsReady,
    paymentsReady,
    recordsReady,
  ]);

  // Admin Users List Loader
  useEffect(() => {
    if (!authReady || !firebaseUser || !isAdmin || currentTab !== 'admin') {
      return;
    }

    loadAllUsersForAdmin()
      .then((usersList) => setAllUsers(usersList))
      .catch((err) => setFatalError(err instanceof Error ? err : new Error('Failed to load users')));
  }, [authReady, firebaseUser, isAdmin, currentTab]);

  // Computed Catalog (Live Firestore items when available, otherwise sample preview)
  const isPreviewCatalog = firestoreItems.length === 0;
  const items = isPreviewCatalog ? INITIAL_ITEMS : firestoreItems;

  // Live Lifecycle Booking Lookup
  const activeLifecycleBooking = activeLifecycleBookingId
    ? bookings.find((b) => b.id === activeLifecycleBookingId) || null
    : null;

  // Counts for Header
  const activeRentalsCount = currentUser
    ? bookings.filter(
        (b) =>
          (currentUser.role === 'owner'
            ? b.ownerId === currentUser.id
            : b.renterId === currentUser.id) &&
          b.status !== 'Completed' &&
          b.status !== 'Cancelled'
      ).length
    : 0;

  const pendingRequestsCount = currentUser
    ? bookings.filter(
        (b) => b.ownerId === currentUser.id && b.status === 'Pending Approval'
      ).length
    : 0;

  // Handlers
  const handleOpenAuth = (mode: 'signin' | 'signup' = 'signin') => {
    setAuthMode(mode);
    setCurrentTab('auth');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleCompleteOnboarding = async (profileData: {
    name: string;
    phone: string;
    cnic: string;
    city: string;
    role: 'renter' | 'owner';
  }) => {
    const activeUser = auth.currentUser || firebaseUser;
    if (!activeUser) return;

    await activeUser.getIdToken(true);
    await resetFirestoreConnection();

    const resolvedOnboardingName = resolveUserDisplayName(
      profileData.name,
      activeUser.displayName,
      activeUser.email
    );
    const newProfile = await createProfileViaApi({
      ...profileData,
      name: resolvedOnboardingName,
      email: activeUser.email || 'user@rentmate.pk',
    });

    setCurrentUser(newProfile);
    setNeedsOnboarding(false);

    if (!catalogSeeded) {
      seedDemoCatalogOnce(activeUser.uid, newProfile.name, newProfile.isIdentityVerified)
        .then((seeded) => {
          if (seeded) setCatalogSeeded(true);
        })
        .catch(() => {});
    }

    const welcomeNotif: NotificationItem = {
      id: `notif-${Date.now()}`,
      title: 'Welcome to RentMate Pakistan',
      message: `Your ${newProfile.role === 'owner' ? 'Rentor' : 'Buyer'} profile in ${newProfile.city} is now active with PKR escrow protection.`,
      timestamp: 'Just now',
      type: 'system',
      isRead: false,
    };
    await createNotificationInDb(activeUser.uid, welcomeNotif, newProfile.name).catch(() => {});

    if (isAdmin) {
      setCurrentTab('admin');
    } else if (newProfile.role === 'owner') {
      setCurrentTab('listings');
    } else {
      setCurrentTab('dashboard');
    }
  };

  const handleLogout = async () => {
    await signOut(auth);
    setCurrentUser(null);
    setNeedsOnboarding(false);
    setIsAdmin(false);
    setBookings([]);
    setPayments([]);
    setUserRecords([]);
    setBookingsReady(false);
    setPaymentsReady(false);
    setRecordsReady(false);
    lastSummarySyncRef.current = '';
    setCurrentTab('home');
  };

  const handleHeroSearch = (query: string, category: CategoryType, city: string) => {
    setBrowseQuery(query);
    setBrowseCategory(category);
    setBrowseCity(city);
    setCurrentTab('browse');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleExploreCategory = (category: CategoryType) => {
    setBrowseCategory(category);
    setBrowseQuery('');
    setBrowseCity('All');
    setCurrentTab('browse');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSeedDemoCatalog = async () => {
    if (!firebaseUser || !currentUser || catalogSeeded) return;
    setIsSeedingCatalog(true);
    try {
      const seeded = await seedDemoCatalogOnce(
        firebaseUser.uid,
        currentUser.name,
        currentUser.isIdentityVerified
      );
      if (seeded) {
        setCatalogSeeded(true);
      }
    } finally {
      setIsSeedingCatalog(false);
    }
  };

  const handleBookingSubmit = async (newBookingData: Partial<Booking>) => {
    if (!firebaseUser) {
      handleOpenAuth('signin');
      return;
    }
    if (isAdmin || currentUser?.role === 'admin') {
      throw new Error('Admin Console account (shazeb8aug@gmail.com) is strictly for administration and cannot place buyer bookings.');
    }

    const targetItemId = newBookingData.itemId || '';
    let liveItem: RentalItem | null =
      firestoreItems.find((it) => it.id === targetItemId) ||
      (targetItemId ? await getLiveItemById(targetItemId).catch(() => null) : null);

    if (!liveItem && targetItemId) {
      const seeded = await seedDemoCatalogOnce(
        firebaseUser.uid,
        currentUser?.name || 'Verified Rentor',
        Boolean(currentUser?.isIdentityVerified)
      ).catch(() => false);
      if (seeded) setCatalogSeeded(true);

      liveItem = await getLiveItemById(targetItemId).catch(() => null);

      if (!liveItem) {
        const templateItem = INITIAL_ITEMS.find((it) => it.id === targetItemId);
        if (templateItem) {
          const createdRes = await createItemViaApi({
            ...templateItem,
            ownerId: firebaseUser.uid,
            ownerName: currentUser?.name || templateItem.ownerName,
            isOwnerVerified: Boolean(currentUser?.isIdentityVerified),
          });
          liveItem = createdRes.item;
        }
      }
    }

    const resolvedRenterName = resolveUserDisplayName(
      currentUser?.name || newBookingData.renterName,
      firebaseUser.displayName,
      firebaseUser.email
    );
    const resolvedOwnerName = resolveUserDisplayName(
      liveItem?.ownerName || newBookingData.ownerName,
      null,
      null
    );

    const baseBooking = newBookingData as Booking;
    const expectedStatus: Booking['status'] = liveItem
      ? liveItem.instantBooking
        ? 'Ready for Pickup'
        : 'Pending Approval'
      : baseBooking.status === 'Ready for Pickup'
      ? 'Ready for Pickup'
      : 'Pending Approval';

    const fullBooking: Booking = {
      ...baseBooking,
      ownerId: liveItem?.ownerId || baseBooking.ownerId,
      ownerName: resolvedOwnerName,
      renterId: firebaseUser.uid,
      renterName: resolvedRenterName,
      status: expectedStatus,
    };

    await createBookingViaApi(fullBooking);

    const resolvedMethod = fullBooking.paymentMethod || 'EasyPaisa';
    const paymentRecord: PaymentRecord = {
      id: `PAY-${fullBooking.id.replace(/^BKG-/, '')}`,
      bookingId: fullBooking.id,
      itemId: fullBooking.itemId,
      itemTitle: fullBooking.itemTitle,
      buyerId: firebaseUser.uid,
      buyerName: resolvedRenterName,
      ownerId: fullBooking.ownerId,
      ownerName: resolvedOwnerName,
      amount: fullBooking.totalPaid,
      rentalEarning: fullBooking.rentalSubtotal,
      securityDeposit: fullBooking.securityDeposit,
      paymentMethod: resolvedMethod,
      accountHolderName: fullBooking.paymentAccountName || resolvedRenterName,
      maskedAccount: fullBooking.paymentMaskedDetail || resolvedMethod,
      status: 'Payment Received',
      paidAt: fullBooking.paidAt || new Date().toISOString(),
    };
    await createPaymentViaApi(paymentRecord);

    const userEmail = firebaseUser.email || currentUser?.email || 'user@rentmate.pk';
    const buyerRecord = buildUserRecordPayload(
      fullBooking,
      paymentRecord,
      'rental',
      firebaseUser.uid,
      resolvedRenterName,
      userEmail
    );
    await createUserRecordViaApi(buyerRecord).catch(() => {});

    if (fullBooking.ownerId === firebaseUser.uid) {
      const ownerRecord = buildUserRecordPayload(
        fullBooking,
        paymentRecord,
        'earning',
        firebaseUser.uid,
        resolvedRenterName,
        userEmail
      );
      await createUserRecordViaApi(ownerRecord).catch(() => {});
    }

    const updatedSummary = computeLiveUserSummary(
      firebaseUser.uid,
      [fullBooking, ...bookings],
      [paymentRecord, ...payments]
    );
    await updateProfileViaApi(updatedSummary).catch(() => {});

    const newNotif: NotificationItem = {
      id: `notif-${Date.now()}`,
      title: `Payment Received: ${fullBooking.itemTitle}`,
      message: `Advance payment of Rs. ${fullBooking.totalPaid.toLocaleString()} received via ${paymentRecord.maskedAccount}. Verification token: ${fullBooking.pickupCode}`,
      timestamp: 'Just now',
      type: 'booking',
      isRead: false,
      bookingId: fullBooking.id,
    };
    await createNotificationInDb(firebaseUser.uid, newNotif, resolvedRenterName).catch(() => {});
    setCurrentTab('bookings');
  };

  const handleUpdateBookingStatus = async (
    bookingId: string,
    newStatus: Booking['status'],
    depositStatus?: Booking['depositStatus']
  ) => {
    const resolvedDepositStatus =
      newStatus === 'Completed' || newStatus === 'Cancelled'
        ? depositStatus || 'Refunded'
        : depositStatus;

    await updateBookingViaApi(bookingId, {
      status: newStatus,
      ...(resolvedDepositStatus ? { depositStatus: resolvedDepositStatus } : {}),
    });

    if (newStatus === 'Completed' || newStatus === 'Cancelled') {
      const linkedPayment = payments.find((p) => p.bookingId === bookingId);
      if (linkedPayment) {
        await updatePaymentStatusViaApi(
          linkedPayment.id,
          newStatus === 'Completed' ? 'Completed' : 'Refunded'
        ).catch(() => {});
      }
    }

    if (firebaseUser) {
      const activeUserName = resolveUserDisplayName(
        currentUser?.name,
        firebaseUser.displayName,
        firebaseUser.email
      );
      const nextPaymentStatus: UserRecord['paymentStatus'] =
        newStatus === 'Completed'
          ? 'Completed'
          : newStatus === 'Cancelled'
          ? 'Refunded'
          : 'Payment Received';

      const matchingRecords = userRecords.filter(
        (r) =>
          r.bookingId === bookingId &&
          r.bookingStatus !== 'Completed' &&
          r.bookingStatus !== 'Cancelled'
      );

      for (const rec of matchingRecords) {
        await updateUserRecordViaApi(rec.id, {
          userName: activeUserName,
          bookingStatus: newStatus,
          ...(resolvedDepositStatus ? { depositStatus: resolvedDepositStatus } : {}),
          paymentStatus: nextPaymentStatus,
          ...(newStatus === 'Cancelled' ? { amountSpent: 0, rentalEarning: 0 } : {}),
        }).catch(() => {});
      }

      const nextBookings = bookings.map((b) =>
        b.id === bookingId
          ? {
              ...b,
              status: newStatus,
              ...(resolvedDepositStatus ? { depositStatus: resolvedDepositStatus } : {}),
            }
          : b
      );
      const nextPayments = payments.map((p) =>
        p.bookingId === bookingId && (newStatus === 'Completed' || newStatus === 'Cancelled')
          ? { ...p, status: newStatus === 'Completed' ? ('Completed' as const) : ('Refunded' as const) }
          : p
      );
      const updatedSummary = computeLiveUserSummary(firebaseUser.uid, nextBookings, nextPayments);
      await updateProfileViaApi(updatedSummary).catch(() => {});

      let notifTitle = `Booking Updated: ${newStatus}`;
      let notifMessage = `Booking ${bookingId} status is now ${newStatus}.`;
      let notifType: NotificationItem['type'] = 'booking';

      if (newStatus === 'Completed') {
        notifTitle = 'Security Deposit Refund Released';
        notifMessage = `Inspection verified! Full deposit for ${bookingId} has been refunded to your JazzCash / Bank account.`;
        notifType = 'deposit';
      } else if (newStatus === 'Cancelled') {
        notifTitle = 'Booking Cancelled & Deposit Refunded';
        notifMessage = `Booking ${bookingId} was cancelled and the escrow security deposit has been refunded.`;
        notifType = 'deposit';
      } else if (newStatus === 'Active Rental') {
        notifTitle = 'Rental Handoff Confirmed';
        notifMessage = `Equipment handoff for ${bookingId} is verified and the rental is now active.`;
      } else if (newStatus === 'Return Initiated') {
        notifTitle = 'Equipment Return Initiated';
        notifMessage = `Return has been initiated for ${bookingId}. Awaiting final condition inspection.`;
        notifType = 'reminder';
      }

      const statusNotif: NotificationItem = {
        id: `notif-${Date.now()}`,
        title: notifTitle,
        message: notifMessage,
        timestamp: 'Just now',
        type: notifType,
        isRead: false,
        bookingId,
      };
      await createNotificationInDb(firebaseUser.uid, statusNotif, activeUserName).catch(() => {});
    }
  };

  const handleSubmitReview = async (bookingId: string, rating: number, comment: string) => {
    await updateBookingViaApi(bookingId, {
      hasReviewed: true,
      reviewRating: rating,
      reviewText: comment,
    });
  };

  const handleAddItem = async (newItem: RentalItem) => {
    if (!firebaseUser) {
      handleOpenAuth('signin');
      return;
    }
    if (isAdmin || currentUser?.role === 'admin') {
      throw new Error('Admin Console account (shazeb8aug@gmail.com) is strictly for administration and cannot create seller listings.');
    }

    await createItemViaApi(newItem);
    setCurrentTab('listings');

    const activeUserName = resolveUserDisplayName(
      currentUser?.name,
      firebaseUser.displayName,
      firebaseUser.email
    );
    const notif: NotificationItem = {
      id: `notif-${Date.now()}`,
      title: `Listing Published: ${newItem.title}`,
      message: `Your item is now discoverable across Pakistan at Rs. ${newItem.dailyPrice.toLocaleString()}/day.`,
      timestamp: 'Just now',
      type: 'system',
      isRead: false,
    };
    await createNotificationInDb(firebaseUser.uid, notif, activeUserName).catch(() => {});
  };

  const handleUpdateItem = async (itemId: string, updates: Partial<RentalItem>) => {
    if (!firebaseUser) {
      handleOpenAuth('signin');
      return;
    }
    if (isPreviewCatalog) {
      throw new Error('This listing cannot be edited until your account finishes syncing.');
    }
    await updateItemViaApi(itemId, updates);
  };

  const handleDeleteItem = async (itemId: string) => {
    if (!firebaseUser) {
      handleOpenAuth('signin');
      return;
    }
    if (isPreviewCatalog) {
      throw new Error('This listing cannot be deleted until your account finishes syncing.');
    }
    await deleteItemViaApi(itemId);
    const activeUserName = resolveUserDisplayName(
      currentUser?.name,
      firebaseUser.displayName,
      firebaseUser.email
    );
    const notif: NotificationItem = {
      id: `notif-${Date.now()}`,
      title: 'Listing Removed',
      message: `Equipment listing ${itemId} was permanently removed from RentMate.`,
      timestamp: 'Just now',
      type: 'system',
      isRead: false,
    };
    await createNotificationInDb(firebaseUser.uid, notif, activeUserName).catch(() => {});
  };

  const handleAcceptBookingRequest = async (bookingId: string) => {
    await handleUpdateBookingStatus(bookingId, 'Ready for Pickup');
  };

  const handleRejectBookingRequest = async (bookingId: string) => {
    await handleUpdateBookingStatus(bookingId, 'Cancelled', 'Refunded');
  };

  const handleCancelBooking = async (bookingId: string) => {
    await handleUpdateBookingStatus(bookingId, 'Cancelled', 'Refunded');
  };

  const handleDeleteBooking = async (bookingId: string) => {
    if (!firebaseUser) {
      handleOpenAuth('signin');
      return;
    }
    await deleteBookingViaApi(bookingId);

    const matchingRecords = userRecords.filter((r) => r.bookingId === bookingId);
    for (const rec of matchingRecords) {
      await deleteUserRecordViaApi(rec.id).catch(() => {});
    }
    const nextBookings = bookings.filter((b) => b.id !== bookingId);
    const nextPayments = payments.filter((p) => p.bookingId !== bookingId);
    const updatedSummary = computeLiveUserSummary(firebaseUser.uid, nextBookings, nextPayments);
    await updateProfileViaApi(updatedSummary).catch(() => {});
  };

  const handleToggleInstantBook = async (itemId: string) => {
    if (isPreviewCatalog) return;
    const target = firestoreItems.find((it) => it.id === itemId);
    if (!target) return;
    await updateItemViaApi(itemId, { instantBooking: !target.instantBooking });
  };

  const handleUpdateProfile = async (updates: {
    name: string;
    phone: string;
    cnic: string;
    city: string;
    bio?: string;
    avatar?: string;
    role?: 'renter' | 'owner';
  }) => {
    if (!firebaseUser || !currentUser) return;
    const resolvedName = resolveUserDisplayName(
      updates.name,
      firebaseUser.displayName,
      firebaseUser.email
    );
    const normalizedUpdates = {
      ...updates,
      name: resolvedName,
    };
    await updateProfileViaApi(normalizedUpdates);
    setCurrentUser({
      ...currentUser,
      ...normalizedUpdates,
    });
  };

  const handleSwitchRole = async (nextRole: 'renter' | 'owner') => {
    if (!firebaseUser || !currentUser || isAdmin || currentUser.role === 'admin') return;
    await updateProfileViaApi({ role: nextRole });
    setCurrentUser({
      ...currentUser,
      role: nextRole,
    });
    setCurrentTab(nextRole === 'owner' ? 'listings' : 'dashboard');
  };

  const handleSelectNotification = (bookingId?: string) => {
    if (bookingId) {
      const target = bookings.find((b) => b.id === bookingId);
      if (target) {
        setActiveLifecycleBookingId(target.id);
        return;
      }
    }
    if (currentUser) {
      setCurrentTab('bookings');
    } else {
      handleOpenAuth('signin');
    }
  };

  const handleOpenAIChatWithQuery = (query: string) => {
    setAIChatInitialQuery(query);
    setIsAIChatOpen(true);
  };

  // Full-Page Two-Column Split Authentication & Onboarding Screen
  if (currentTab === 'auth' || (firebaseUser && (!firebaseUser.emailVerified || needsOnboarding))) {
    return (
      <AuthPage
        initialMode={authMode}
        currentUser={currentUser}
        firebaseUser={firebaseUser}
        needsOnboarding={needsOnboarding}
        onCompleteOnboarding={handleCompleteOnboarding}
        onRefreshVerifiedUser={handleRefreshVerifiedUser}
        onLogout={handleLogout}
        onBackToHome={() => {
          setCurrentTab('home');
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
      />
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC] text-slate-800 font-sans selection:bg-sky-500 selection:text-white">
      {/* Header with Navy Blue Background and guest Sign In / Sign Up state */}
      <Header
        currentTab={currentTab}
        setCurrentTab={setCurrentTab}
        currentUser={currentUser}
        onLogout={handleLogout}
        onOpenAuth={handleOpenAuth}
        notifications={notifications}
        onOpenNotifications={() => setIsNotificationsOpen(true)}
        onOpenAIChat={() => setIsAIChatOpen(true)}
        onOpenAddItem={() => {
          if (!currentUser) handleOpenAuth('signin');
          else if (isAdmin || currentUser.role === 'admin') setCurrentTab('admin');
          else {
            setEditingItem(null);
            setIsAddItemOpen(true);
          }
        }}
        activeRentalsCount={activeRentalsCount}
        pendingRequestsCount={pendingRequestsCount}
        isAdmin={isAdmin}
      />

      {/* Main View Switching */}
      <main className="flex-1">
        {/* VIEW 1: HOME */}
        {currentTab === 'home' && (
          <HomeHero
            onSearch={handleHeroSearch}
            onSelectItem={(item) => setSelectedItemForDetail(item)}
            featuredItems={items}
            onExploreCategory={handleExploreCategory}
            onOpenAIChat={() => setIsAIChatOpen(true)}
          />
        )}

        {/* VIEW 2: BROWSE ITEMS */}
        {currentTab === 'browse' && (
          <BrowseItems
            items={items}
            onSelectItem={(item) => setSelectedItemForDetail(item)}
            initialCategory={browseCategory}
            initialQuery={browseQuery}
            initialCity={browseCity}
            onOpenAIChat={() => setIsAIChatOpen(true)}
            isPreviewCatalog={isPreviewCatalog}
            canSeedCatalog={Boolean(firebaseUser && currentUser && !catalogSeeded)}
            onSeedDemoCatalog={handleSeedDemoCatalog}
            isSeedingCatalog={isSeedingCatalog}
            onOpenAuth={handleOpenAuth}
          />
        )}

        {/* VIEW: BUYER DASHBOARD (Non-admin only) */}
        {currentTab === 'dashboard' && !isAdmin && (
          <UserProfile
            currentUser={currentUser}
            onLogout={handleLogout}
            onOpenAuth={handleOpenAuth}
            bookings={bookings}
            payments={payments}
            myListings={currentUser ? items.filter((it) => it.ownerId === currentUser.id) : []}
            availableItems={items}
            onSelectItem={(item) => setSelectedItemForDetail(item)}
            onNavigateToBrowse={() => setCurrentTab('browse')}
            onOpenLifecycleModal={(b) => setActiveLifecycleBookingId(b.id)}
            onOpenAddItem={() => {
              setEditingItem(null);
              setIsAddItemOpen(true);
            }}
            onEditItem={(item) => {
              setEditingItem(item);
              setIsAddItemOpen(true);
            }}
            onDeleteItem={handleDeleteItem}
            onAcceptBookingRequest={handleAcceptBookingRequest}
            onRejectBookingRequest={handleRejectBookingRequest}
            onCancelBooking={handleCancelBooking}
            onDeleteBooking={handleDeleteBooking}
            onToggleInstantBook={handleToggleInstantBook}
            onUpdateProfile={handleUpdateProfile}
            onSwitchRole={handleSwitchRole}
            defaultSubTab="dashboard"
          />
        )}

        {/* VIEW 3: MY BOOKINGS / RENTALS (Non-admin only) */}
        {currentTab === 'bookings' && !isAdmin && (
          <UserProfile
            currentUser={currentUser}
            onLogout={handleLogout}
            onOpenAuth={handleOpenAuth}
            bookings={bookings}
            payments={payments}
            myListings={currentUser ? items.filter((it) => it.ownerId === currentUser.id) : []}
            availableItems={items}
            onSelectItem={(item) => setSelectedItemForDetail(item)}
            onNavigateToBrowse={() => setCurrentTab('browse')}
            onOpenLifecycleModal={(b) => setActiveLifecycleBookingId(b.id)}
            onOpenAddItem={() => {
              setEditingItem(null);
              setIsAddItemOpen(true);
            }}
            onEditItem={(item) => {
              setEditingItem(item);
              setIsAddItemOpen(true);
            }}
            onDeleteItem={handleDeleteItem}
            onAcceptBookingRequest={handleAcceptBookingRequest}
            onRejectBookingRequest={handleRejectBookingRequest}
            onCancelBooking={handleCancelBooking}
            onDeleteBooking={handleDeleteBooking}
            onToggleInstantBook={handleToggleInstantBook}
            onUpdateProfile={handleUpdateProfile}
            onSwitchRole={handleSwitchRole}
            defaultSubTab="bookings"
          />
        )}

        {/* VIEW 4: MY LISTINGS (Rentor, non-admin only) */}
        {currentTab === 'listings' && !isAdmin && (
          <UserProfile
            currentUser={currentUser}
            onLogout={handleLogout}
            onOpenAuth={handleOpenAuth}
            bookings={bookings}
            payments={payments}
            myListings={currentUser ? items.filter((it) => it.ownerId === currentUser.id) : []}
            availableItems={items}
            onSelectItem={(item) => setSelectedItemForDetail(item)}
            onNavigateToBrowse={() => setCurrentTab('browse')}
            onOpenLifecycleModal={(b) => setActiveLifecycleBookingId(b.id)}
            onOpenAddItem={() => {
              setEditingItem(null);
              setIsAddItemOpen(true);
            }}
            onEditItem={(item) => {
              setEditingItem(item);
              setIsAddItemOpen(true);
            }}
            onDeleteItem={handleDeleteItem}
            onAcceptBookingRequest={handleAcceptBookingRequest}
            onRejectBookingRequest={handleRejectBookingRequest}
            onCancelBooking={handleCancelBooking}
            onDeleteBooking={handleDeleteBooking}
            onToggleInstantBook={handleToggleInstantBook}
            onUpdateProfile={handleUpdateProfile}
            onSwitchRole={handleSwitchRole}
            defaultSubTab={currentUser?.role === 'renter' ? 'dashboard' : 'listings'}
          />
        )}

        {/* VIEW 5: USER PROFILE (Non-admin only) */}
        {currentTab === 'profile' && !isAdmin && (
          <UserProfile
            currentUser={currentUser}
            onLogout={handleLogout}
            onOpenAuth={handleOpenAuth}
            bookings={bookings}
            payments={payments}
            myListings={currentUser ? items.filter((it) => it.ownerId === currentUser.id) : []}
            availableItems={items}
            onSelectItem={(item) => setSelectedItemForDetail(item)}
            onNavigateToBrowse={() => setCurrentTab('browse')}
            onOpenLifecycleModal={(b) => setActiveLifecycleBookingId(b.id)}
            onOpenAddItem={() => {
              setEditingItem(null);
              setIsAddItemOpen(true);
            }}
            onEditItem={(item) => {
              setEditingItem(item);
              setIsAddItemOpen(true);
            }}
            onDeleteItem={handleDeleteItem}
            onAcceptBookingRequest={handleAcceptBookingRequest}
            onRejectBookingRequest={handleRejectBookingRequest}
            onCancelBooking={handleCancelBooking}
            onDeleteBooking={handleDeleteBooking}
            onToggleInstantBook={handleToggleInstantBook}
            onUpdateProfile={handleUpdateProfile}
            onSwitchRole={handleSwitchRole}
            defaultSubTab="profile"
          />
        )}

        {/* VIEW 6: ADMIN PANEL */}
        {(currentTab === 'admin' || (isAdmin && ['dashboard', 'bookings', 'listings', 'profile'].includes(currentTab))) && isAdmin && (
          <AdminPanel
            users={
              currentUser && !allUsers.some((u) => u.id === currentUser.id)
                ? [currentUser, ...allUsers]
                : allUsers
            }
            items={items}
            bookings={bookings}
            onToggleUserVerification={async (uid) => {
              const target = allUsers.find((u) => u.id === uid);
              if (!target || target.role === 'admin') return;
              const nextStatus = !target.isIdentityVerified;
              await adminSetUserVerification(uid, nextStatus);
              setAllUsers((prev) =>
                prev.map((u) => (u.id === uid ? { ...u, isIdentityVerified: nextStatus } : u))
              );
            }}
            onApproveListing={() => {}}
            onDelistItem={async (iid) => {
              if (!isPreviewCatalog) {
                await deleteItemViaApi(iid);
              }
            }}
            onReleaseEscrowDispute={async (bid) => {
              await handleUpdateBookingStatus(bid, 'Completed', 'Refunded');
            }}
          />
        )}
      </main>

      {/* Auth Modal (Sign In & Sign Up) */}
      <AuthModal
        isOpen={isAuthOpen}
        initialMode={authMode}
        onClose={() => setIsAuthOpen(false)}
      />

      {/* Item Detail & Booking Modal */}
      {selectedItemForDetail && (
        <ItemDetailModal
          item={
            firestoreItems.find((fi) => fi.id === selectedItemForDetail.id) ||
            selectedItemForDetail
          }
          currentUser={currentUser}
          onClose={() => setSelectedItemForDetail(null)}
          onSubmitBooking={handleBookingSubmit}
          onOpenAIChatWithQuery={handleOpenAIChatWithQuery}
          onOpenAuth={handleOpenAuth}
          isPreviewItem={isPreviewCatalog}
          onSeedDemoCatalog={
            firebaseUser && currentUser && !catalogSeeded
              ? handleSeedDemoCatalog
              : undefined
          }
        />
      )}

      {/* Item Lifecycle Modal (Pickup/Delivery -> Return -> Review) */}
      {activeLifecycleBooking && (
        <ItemLifecycleModal
          booking={activeLifecycleBooking}
          onClose={() => setActiveLifecycleBookingId(null)}
          onUpdateStatus={handleUpdateBookingStatus}
          onSubmitReview={handleSubmitReview}
        />
      )}

      {/* Owner Add / Edit Item Modal */}
      {isAddItemOpen && (
        <AddItemModal
          currentUser={currentUser}
          editingItem={editingItem}
          onClose={() => {
            setIsAddItemOpen(false);
            setEditingItem(null);
          }}
          onAddItem={handleAddItem}
          onUpdateItem={handleUpdateItem}
          onOpenAuth={handleOpenAuth}
        />
      )}

      {/* Notifications Drawer */}
      <NotificationsDrawer
        isOpen={isNotificationsOpen}
        onClose={() => setIsNotificationsOpen(false)}
        notifications={notifications}
        onMarkAllAsRead={async () => {
          try {
            const unreadIds = notifications.filter((n) => !n.isRead).map((n) => n.id);
            await markNotificationsReadInDb(unreadIds);
          } catch (err) {
            console.error('Failed to mark notifications read:', err);
          }
        }}
        onMarkNotificationRead={async (notifId) => {
          try {
            await markNotificationReadInDb(notifId);
          } catch (err) {
            console.error('Failed to mark notification read:', err);
          }
        }}
        onDeleteNotification={async (notifId) => {
          try {
            await deleteNotificationInDb(notifId);
          } catch (err) {
            console.error('Failed to delete notification:', err);
          }
        }}
        onClearAllNotifications={async () => {
          try {
            await clearNotificationsInDb(notifications.map((n) => n.id));
          } catch (err) {
            console.error('Failed to clear notifications:', err);
          }
        }}
        onSelectNotification={handleSelectNotification}
      />

      {/* Floating AI Assistant Chatbot */}
      <AIChatbot
        isOpen={isAIChatOpen}
        onClose={() => setIsAIChatOpen(false)}
        initialQuery={aiChatInitialQuery}
      />

      {/* Floating AI Launcher */}
      {!isAIChatOpen && (
        <button
          onClick={() => setIsAIChatOpen(true)}
          className="fixed bottom-6 right-6 z-40 px-4 py-3 bg-[#08101E] hover:bg-slate-800 text-white rounded-full shadow-2xl flex items-center gap-2.5 transition-all hover:scale-105 border border-sky-400/30 group"
          aria-label="Open RentMate AI Assistant"
        >
          <div className="w-6 h-6 rounded-full bg-sky-500/20 text-sky-400 flex items-center justify-center">
            <span className="text-xs font-bold">AI</span>
          </div>
          <span className="text-xs font-bold font-sans">RentMate Assistant</span>
        </button>
      )}

      {/* Footer */}
      <Footer onNavigate={setCurrentTab} />
    </div>
  );
}
