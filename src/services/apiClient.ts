import { GoogleGenAI, ThinkingLevel } from '@google/genai';
import { auth } from '../firebase';
import { Booking, PaymentRecord, RentalItem, UserAccount, UserRecord } from '../types/rental';
import {
  createUserProfile,
  updateUserProfile,
  createRentalItem,
  updateRentalItem,
  deleteRentalItem,
  createBookingRecord,
  updateBookingStatusInDb,
  submitBookingReviewInDb,
  deleteBookingRecord,
  createPaymentRecordInDb,
  updatePaymentStatusInDb,
  createUserRecordInDb,
  updateUserRecordInDb,
  deleteUserRecordInDb,
} from './firestoreService';

/**
 * ============================================================================
 * CLIENT SERVICE LAYER (src/services/apiClient.ts)
 * ============================================================================
 * Routes all CRUD operations directly through Firebase Client SDK
 * (src/services/firestoreService.ts) so static deployments like Vercel work
 * seamlessly with zero /api backend dependency.
 * ============================================================================
 */

function requireSignedInUid(): string {
  const uid = auth.currentUser?.uid;
  if (!uid) {
    throw new Error('Please sign in to perform this action.');
  }
  return uid;
}

// Health check (local client ready check — no /api dependency)
export async function checkApiHealth(): Promise<{ status: string; projectId: string }> {
  return { status: 'ok', projectId: 'rentmate-client' };
}

// Items READ & Search/Filter (handled in-memory from live Firestore items)
export async function searchItemsViaApi(_params: {
  category?: string;
  city?: string;
  q?: string;
}): Promise<{ count: number; items: RentalItem[] }> {
  return { count: 0, items: [] };
}

// Items CREATE -> Firestore /items/{itemId}
export async function createItemViaApi(item: RentalItem): Promise<{ item: RentalItem }> {
  const uid = requireSignedInUid();
  const created = await createRentalItem(item, uid);
  return { item: created };
}

// Items UPDATE -> Firestore /items/{itemId}
export async function updateItemViaApi(
  itemId: string,
  updates: Partial<
    Pick<
      RentalItem,
      | 'title'
      | 'category'
      | 'description'
      | 'dailyPrice'
      | 'weeklyPrice'
      | 'securityDeposit'
      | 'imageUrl'
      | 'additionalImages'
      | 'location'
      | 'city'
      | 'condition'
      | 'deliveryOption'
      | 'deliveryFee'
      | 'rentalConditions'
      | 'features'
      | 'availability'
      | 'instantBooking'
    >
  >
): Promise<void> {
  requireSignedInUid();
  await updateRentalItem(itemId, updates);
}

// Items DELETE -> Firestore /items/{itemId}
export async function deleteItemViaApi(itemId: string): Promise<void> {
  requireSignedInUid();
  await deleteRentalItem(itemId);
}

// Bookings READ (handled via real-time onSnapshot subscription)
export async function fetchBookingsViaApi(): Promise<{ bookings: Booking[] }> {
  return { bookings: [] };
}

// Bookings CREATE -> Firestore /bookings/{bookingId}
export async function createBookingViaApi(booking: Booking): Promise<{ booking: Booking }> {
  const uid = requireSignedInUid();
  const created = await createBookingRecord(booking, uid);
  return { booking: created };
}

// Bookings UPDATE -> Firestore /bookings/{bookingId}
export async function updateBookingViaApi(
  bookingId: string,
  updates: {
    status?: Booking['status'];
    depositStatus?: Booking['depositStatus'];
    hasReviewed?: boolean;
    reviewRating?: number;
    reviewText?: string;
  }
): Promise<void> {
  requireSignedInUid();
  if (updates.status !== undefined) {
    await updateBookingStatusInDb(bookingId, updates.status, updates.depositStatus);
    return;
  }
  if (updates.hasReviewed) {
    await submitBookingReviewInDb(
      bookingId,
      updates.reviewRating ?? 5,
      updates.reviewText ?? ''
    );
  }
}

// Bookings DELETE -> Firestore /bookings/{bookingId}
export async function deleteBookingViaApi(bookingId: string): Promise<void> {
  requireSignedInUid();
  await deleteBookingRecord(bookingId);
}

// Payments READ (handled via real-time onSnapshot subscription)
export async function fetchPaymentsViaApi(): Promise<{ payments: PaymentRecord[] }> {
  return { payments: [] };
}

// Payments CREATE -> Firestore /payments/{paymentId}
export async function createPaymentViaApi(
  payment: PaymentRecord
): Promise<{ payment: PaymentRecord }> {
  const uid = requireSignedInUid();
  const created = await createPaymentRecordInDb(payment, uid);
  return { payment: created };
}

// Payments UPDATE STATUS -> Firestore /payments/{paymentId}
export async function updatePaymentStatusViaApi(
  paymentId: string,
  status: 'Completed' | 'Refunded'
): Promise<void> {
  requireSignedInUid();
  await updatePaymentStatusInDb(paymentId, status);
}

// User Profile CREATE -> Firestore /users/{uid}
export async function createProfileViaApi(input: {
  name: string;
  email: string;
  phone: string;
  cnic?: string;
  city: string;
  role: 'renter' | 'owner' | 'admin';
  bio?: string;
}): Promise<UserAccount> {
  const uid = requireSignedInUid();
  if (auth.currentUser) {
    await auth.currentUser.getIdToken(true).catch(() => {});
  }
  return createUserProfile(uid, input);
}

// User Profile UPDATE -> Firestore /users/{uid}
export async function updateProfileViaApi(updates: {
  name?: string;
  phone?: string;
  cnic?: string;
  city?: string;
  bio?: string;
  avatar?: string;
  role?: 'renter' | 'owner' | 'admin';
  isIdentityVerified?: boolean;
  payoutMethodSet?: boolean;
  totalSpent?: number;
  activeRentalsCount?: number;
  completedRentalsCount?: number;
}): Promise<void> {
  const uid = requireSignedInUid();
  await updateUserProfile(uid, updates);
}

// Per-User Grouped Records CRUD -> Firestore /users/{uid}/records/{recordId}
export async function fetchUserRecordsViaApi(): Promise<{ records: UserRecord[] }> {
  return { records: [] };
}

export async function createUserRecordViaApi(record: UserRecord): Promise<{ record: UserRecord }> {
  const uid = requireSignedInUid();
  const created = await createUserRecordInDb(record, uid);
  return { record: created };
}

export async function updateUserRecordViaApi(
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
  const uid = requireSignedInUid();
  await updateUserRecordInDb(uid, recordId, updates);
}

export async function deleteUserRecordViaApi(recordId: string): Promise<void> {
  const uid = requireSignedInUid();
  await deleteUserRecordInDb(uid, recordId);
}

// AI Assistant (Direct @google/genai via VITE_GEMINI_API_KEY on Vercel/static builds)
const ASSISTANT_SYSTEM_INSTRUCTION =
  'You are the RentMate Pakistan Assistant on a peer-to-peer equipment rental marketplace covering Karachi, Lahore, and Islamabad in PKR. Answer concisely in 2-3 clear, friendly sentences (matching English or Roman Urdu if the user uses it), covering PKR escrow deposits, NADRA CNIC handoff verification, and return inspection when relevant.';

let cachedBrowserAi: { apiKey: string; client: GoogleGenAI } | null = null;

function getBrowserGeminiClient(): GoogleGenAI | null {
  const apiKey = (import.meta.env.VITE_GEMINI_API_KEY || '').trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  if (!cachedBrowserAi || cachedBrowserAi.apiKey !== apiKey) {
    cachedBrowserAi = {
      apiKey,
      client: new GoogleGenAI({ apiKey }),
    };
  }
  return cachedBrowserAi.client;
}

function isLocalExpressRuntime(): boolean {
  if (typeof window === 'undefined') return false;
  const host = window.location.hostname.toLowerCase();
  return host === 'localhost' || host === '127.0.0.1' || host.endsWith('.run.app');
}

function buildClientAssistantInput(
  prompt: string,
  history?: Array<{ sender: 'ai' | 'user'; text: string }>
): string {
  const cleanPrompt = prompt.trim().slice(0, 500);
  if (!Array.isArray(history) || history.length === 0) {
    return cleanPrompt;
  }
  const recent = history
    .slice(-4)
    .map((entry) => {
      const role = entry?.sender === 'user' ? 'User' : 'Assistant';
      const text = (entry?.text || '').trim().slice(0, 240);
      return text ? `${role}: ${text}` : '';
    })
    .filter(Boolean);
  if (recent.length === 0) return cleanPrompt;
  return `Recent chat:\n${recent.join('\n')}\n\nUser: ${cleanPrompt}`;
}

function formatGeminiError(err: any): string {
  const msg = String(err?.message || '');
  const lower = msg.toLowerCase();
  if (lower.includes('api_key_invalid') || lower.includes('api key not valid')) {
    return 'The configured VITE_GEMINI_API_KEY is invalid. Please double-check your Gemini API key in your environment variables.';
  }
  if (lower.includes('permission_denied') || err?.status === 403) {
    return 'Gemini API access was denied. Please check your VITE_GEMINI_API_KEY permissions.';
  }
  if (lower.includes('resource_exhausted') || err?.status === 429) {
    return 'RentMate Assistant is temporarily busy due to rate limits. Please wait a few seconds and try again.';
  }
  if (lower.includes('not_found') || err?.status === 404) {
    return 'The AI model could not be reached. Please verify VITE_GEMINI_API_KEY is set and try again.';
  }
  return msg || 'Unable to reach RentMate Assistant right now. Please try again.';
}

export async function askAssistantViaApi(
  prompt: string,
  history?: Array<{ sender: 'ai' | 'user'; text: string }>
): Promise<{ reply: string; source: string }> {
  const cleanPrompt = prompt.trim().slice(0, 500);
  if (!cleanPrompt) {
    throw new Error('Please enter a question for the RentMate Assistant.');
  }

  const ai = getBrowserGeminiClient();
  if (ai) {
    try {
      const result = await ai.models.generateContent({
        model: 'gemini-3.5-flash-lite',
        contents: buildClientAssistantInput(cleanPrompt, history),
        config: {
          systemInstruction: ASSISTANT_SYSTEM_INSTRUCTION,
          thinkingConfig: { thinkingLevel: ThinkingLevel.MINIMAL },
          maxOutputTokens: 220,
        },
      });
      const reply = result.text?.trim();
      if (!reply) {
        throw new Error('Assistant returned an empty response. Please try rephrasing your question.');
      }
      return { reply, source: 'gemini-client' };
    } catch (err: any) {
      throw new Error(formatGeminiError(err));
    }
  }

  if (!isLocalExpressRuntime()) {
    throw new Error(
      'RentMate Assistant requires VITE_GEMINI_API_KEY to be set in your deployment environment variables.'
    );
  }

  const response = await fetch('/api/assistant', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ prompt: cleanPrompt, history }),
  });
  if (response.status === 404) {
    throw new Error(
      'RentMate Assistant requires VITE_GEMINI_API_KEY to be set in your deployment environment variables.'
    );
  }
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data?.error || `Assistant request failed (${response.status}).`);
  }
  return data as { reply: string; source: string };
}

export async function streamAssistantViaApi(
  prompt: string,
  options: {
    history?: Array<{ sender: 'ai' | 'user'; text: string }>;
    signal?: AbortSignal;
    onDelta: (chunk: string) => void;
  }
): Promise<void> {
  const cleanPrompt = prompt.trim().slice(0, 500);
  if (!cleanPrompt) {
    throw new Error('Please enter a question for the RentMate Assistant.');
  }

  const ai = getBrowserGeminiClient();
  if (ai) {
    try {
      const stream = await ai.models.generateContentStream({
        model: 'gemini-3.5-flash-lite',
        contents: buildClientAssistantInput(cleanPrompt, options.history),
        config: {
          systemInstruction: ASSISTANT_SYSTEM_INSTRUCTION,
          thinkingConfig: { thinkingLevel: ThinkingLevel.MINIMAL },
          maxOutputTokens: 220,
          abortSignal: options.signal,
        },
      });

      let emittedAnyText = false;
      for await (const chunk of stream) {
        if (options.signal?.aborted) {
          throw new DOMException('Aborted', 'AbortError');
        }
        const delta = chunk.text;
        if (delta) {
          emittedAnyText = true;
          options.onDelta(delta);
        }
      }

      if (!emittedAnyText) {
        throw new Error('Assistant returned an empty response. Please try asking again.');
      }
      return;
    } catch (err: any) {
      if (err?.name === 'AbortError' || options.signal?.aborted) {
        throw err;
      }
      throw new Error(formatGeminiError(err));
    }
  }

  if (!isLocalExpressRuntime()) {
    throw new Error(
      'RentMate Assistant requires VITE_GEMINI_API_KEY to be set in your deployment environment variables.'
    );
  }

  const response = await fetch('/api/assistant/stream', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ prompt: cleanPrompt, history: options.history }),
    signal: options.signal,
  });

  if (response.status === 404) {
    throw new Error(
      'RentMate Assistant requires VITE_GEMINI_API_KEY to be set in your deployment environment variables.'
    );
  }

  if (!response.ok || !response.body) {
    const errData = await response.json().catch(() => ({}));
    throw new Error(errData?.error || `Assistant stream failed (${response.status})`);
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;

    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split('\n');
    buffer = lines.pop() ?? '';

    for (const rawLine of lines) {
      const line = rawLine.trim();
      if (!line.startsWith('data:')) continue;
      const payloadStr = line.slice(5).trim();
      if (!payloadStr) continue;

      let parsed: any = null;
      try {
        parsed = JSON.parse(payloadStr);
      } catch {
        continue;
      }

      if (parsed?.error) {
        throw new Error(String(parsed.error));
      }
      if (parsed?.delta) {
        options.onDelta(String(parsed.delta));
      }
      if (parsed?.done) {
        return;
      }
    }
  }
}
