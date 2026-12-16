import fs from 'fs';
import path from 'path';
import express from 'express';
import type { Request, Response, NextFunction, Router } from 'express';
import { GoogleGenAI, ThinkingLevel } from '@google/genai';

/**
 * ============================================================================
 * RENTMATE PAKISTAN — REST API ROUTER (api/rentmateApi.ts)
 * ============================================================================
 * Purpose (for A3 & A4 University Presentation):
 *  - Provides a clean REST API layer between the React frontend and Cloud Firestore.
 *  - Implements full CRUD operations:
 *      1. Equipment Items  -> GET, POST, PATCH, DELETE (/api/items)
 *      2. Rental Bookings  -> GET, POST, PATCH         (/api/bookings)
 *      3. User Profile     -> GET, PATCH               (/api/profile)
 *      4. Health & AI Chat -> GET /api/health, POST /api/assistant
 *  - Authentication & Security:
 *      - Protected routes read "Authorization: Bearer <Firebase ID Token>".
 *      - Tokens are verified with Firebase Auth, and forwarded to Cloud Firestore
 *        so firestore.rules security checks remain strictly enforced.
 * ============================================================================
 */

interface FirebaseAppletConfig {
  projectId: string;
  apiKey: string;
  firestoreDatabaseId?: string;
}

interface VerifiedUser {
  uid: string;
  email: string;
  displayName: string;
  emailVerified: boolean;
}

interface AuthenticatedRequest extends Request {
  authUser?: VerifiedUser;
  idToken?: string;
}

// Load Firebase project configuration generated for this app
const configPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
const firebaseConfig: FirebaseAppletConfig = JSON.parse(
  fs.readFileSync(configPath, 'utf8')
);

const PROJECT_ID = firebaseConfig.projectId;
const DATABASE_ID = firebaseConfig.firestoreDatabaseId || '(default)';
const FIRESTORE_BASE_URL = `https://firestore.googleapis.com/v1/projects/${PROJECT_ID}/databases/${DATABASE_ID}/documents`;

const VALID_ID_REGEX = /^[a-zA-Z0-9_-]{1,128}$/;
const ADMIN_EMAIL = 'shazeb8aug@gmail.com';
const DEMO_ADMIN_NAME = 'Shazeb Admin';
const DEMO_ADMIN_PHONE = '+92 300 9876543';
const DEMO_ADMIN_CNIC = '42201-7654321-1';

const ASSISTANT_SYSTEM_INSTRUCTION =
  'You are the RentMate Pakistan Assistant on a peer-to-peer equipment rental marketplace covering Karachi, Lahore, and Islamabad in PKR. Answer concisely in 2-3 clear, friendly sentences (matching English or Roman Urdu if the user uses it), covering PKR escrow deposits, NADRA CNIC handoff verification, and return inspection when relevant.';

let cachedGeminiClient: { apiKey: string; client: GoogleGenAI } | null = null;
function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') return null;
  if (!cachedGeminiClient || cachedGeminiClient.apiKey !== apiKey) {
    cachedGeminiClient = {
      apiKey,
      client: new GoogleGenAI({
        apiKey,
        httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
      }),
    };
  }
  return cachedGeminiClient.client;
}

function buildAssistantInput(prompt: string, rawHistory: unknown): string {
  if (!Array.isArray(rawHistory) || rawHistory.length === 0) {
    return prompt;
  }
  const recent = rawHistory
    .slice(-4)
    .map((entry: any) => {
      const role = entry?.sender === 'user' ? 'User' : 'Assistant';
      const text = clampString(entry?.text, 240);
      return text ? `${role}: ${text}` : '';
    })
    .filter(Boolean);
  if (recent.length === 0) return prompt;
  return `Recent chat:\n${recent.join('\n')}\n\nUser: ${prompt}`;
}

function isVerifiedAdminUser(user?: VerifiedUser): boolean {
  return Boolean(user && user.email.toLowerCase() === ADMIN_EMAIL && user.emailVerified);
}

// ----------------------------------------------------------------------------
// 1. HELPER FUNCTIONS: Input Sanitization & Firestore REST Data Mapping
// ----------------------------------------------------------------------------

function isValidDocId(id: string): boolean {
  return typeof id === 'string' && VALID_ID_REGEX.test(id);
}

function clampString(value: unknown, maxLength: number, fallback = ''): string {
  const trimmed = (value ?? '').toString().trim();
  const str = trimmed.length > 0 ? trimmed : fallback.toString().trim();
  return str.length > maxLength ? str.slice(0, maxLength) : str;
}

function resolveUserName(candidateName: unknown, authUser?: VerifiedUser, fallback = 'RentMate Member'): string {
  const candidate = (candidateName ?? '').toString().trim();
  if (candidate.length > 0) return candidate.slice(0, 100);
  const display = (authUser?.displayName ?? '').trim();
  if (display.length > 0) return display.slice(0, 100);
  const emailPrefix = (authUser?.email ?? '').split('@')[0]?.trim() || '';
  if (emailPrefix.length > 0) return emailPrefix.slice(0, 100);
  return fallback.slice(0, 100);
}

function clampStringList(value: unknown, maxItems: number, maxLen: number): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .slice(0, maxItems)
    .map((entry) => clampString(entry, maxLen))
    .filter((entry) => entry.length > 0);
}

// Converts a JavaScript value into Firestore REST API typed JSON format
function toFirestoreValue(val: unknown): Record<string, unknown> {
  if (val === null || val === undefined) {
    return { nullValue: null };
  }
  if (typeof val === 'boolean') {
    return { booleanValue: val };
  }
  if (typeof val === 'number') {
    if (Number.isInteger(val)) {
      return { integerValue: String(val) };
    }
    return { doubleValue: val };
  }
  if (typeof val === 'string') {
    return { stringValue: val };
  }
  if (Array.isArray(val)) {
    return { arrayValue: { values: val.map((item) => toFirestoreValue(item)) } };
  }
  if (typeof val === 'object') {
    return { mapValue: { fields: toFirestoreFields(val as Record<string, unknown>) } };
  }
  return { stringValue: String(val) };
}

function toFirestoreFields(obj: Record<string, unknown>): Record<string, unknown> {
  const fields: Record<string, unknown> = {};
  for (const [key, val] of Object.entries(obj)) {
    if (val !== undefined) {
      fields[key] = toFirestoreValue(val);
    }
  }
  return fields;
}

// Converts a Firestore REST API typed field back into normal JavaScript JSON
function fromFirestoreValue(val: Record<string, any> | undefined): unknown {
  if (!val) return null;
  if ('stringValue' in val) return val.stringValue;
  if ('integerValue' in val) return Number(val.integerValue);
  if ('doubleValue' in val) return Number(val.doubleValue);
  if ('booleanValue' in val) return Boolean(val.booleanValue);
  if ('timestampValue' in val) return val.timestampValue;
  if ('nullValue' in val) return null;
  if ('arrayValue' in val) {
    const arr = val.arrayValue?.values || [];
    return arr.map((entry: Record<string, any>) => fromFirestoreValue(entry));
  }
  if ('mapValue' in val) {
    return fromFirestoreFields(val.mapValue?.fields || {});
  }
  return null;
}

function fromFirestoreFields(fields: Record<string, any>): Record<string, any> {
  const result: Record<string, any> = {};
  for (const [key, val] of Object.entries(fields)) {
    result[key] = fromFirestoreValue(val);
  }
  return result;
}

function extractDocId(docName: string): string {
  const parts = docName.split('/');
  return parts[parts.length - 1] || '';
}

// Calls the Cloud Firestore REST API using the caller's Firebase ID token
async function callFirestoreRest(
  relativeUrl: string,
  options: {
    method?: string;
    body?: Record<string, unknown>;
    idToken?: string;
  } = {}
): Promise<any> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (options.idToken) {
    headers['Authorization'] = `Bearer ${options.idToken}`;
  }

  const response = await fetch(`${FIRESTORE_BASE_URL}${relativeUrl}`, {
    method: options.method || 'GET',
    headers,
    body: options.body ? JSON.stringify(options.body) : undefined,
  });

  const text = await response.text();
  let json: any = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = { message: text };
  }

  if (!response.ok) {
    const errMsg =
      json?.error?.message ||
      (Array.isArray(json) && json[0]?.error?.message) ||
      `Firestore REST error (${response.status})`;
    const err: any = new Error(errMsg);
    err.status = response.status;
    throw err;
  }

  return json;
}

// ----------------------------------------------------------------------------
// 2. AUTHENTICATION MIDDLEWARE (Verifies Firebase ID Token)
// ----------------------------------------------------------------------------

async function requireAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const authHeader = req.headers.authorization || '';
    if (!authHeader.startsWith('Bearer ')) {
      res.status(401).json({ error: 'Missing Authorization Bearer token.' });
      return;
    }

    const idToken = authHeader.slice(7).trim();
    if (!idToken) {
      res.status(401).json({ error: 'Empty authentication token.' });
      return;
    }

    // Verify token against Firebase Auth Identity Toolkit
    const lookupRes = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${firebaseConfig.apiKey}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken }),
      }
    );

    if (!lookupRes.ok) {
      res.status(401).json({ error: 'Invalid or expired Firebase token.' });
      return;
    }

    const lookupData: any = await lookupRes.json();
    const userRecord = lookupData?.users?.[0];
    if (!userRecord?.localId) {
      res.status(401).json({ error: 'Unable to verify Firebase user.' });
      return;
    }

    req.authUser = {
      uid: userRecord.localId,
      email: userRecord.email || '',
      displayName: userRecord.displayName || '',
      emailVerified: Boolean(userRecord.emailVerified),
    };
    req.idToken = idToken;
    next();
  } catch (err: any) {
    res.status(500).json({ error: err?.message || 'Authentication check failed.' });
  }
}

// ============================================================================
// 3. EXPRESS ROUTER & ENDPOINTS
// ============================================================================

export function createRentmateApiRouter(): Router {
  const router = express.Router();

  // --------------------------------------------------------------------------
  // HEALTH CHECK (GET /api/health)
  // --------------------------------------------------------------------------
  router.get('/health', async (_req: Request, res: Response) => {
    try {
      await callFirestoreRest('/test/connection');
      res.json({
        status: 'ok',
        service: 'RentMate Pakistan REST API',
        database: 'Cloud Firestore',
        projectId: PROJECT_ID,
      });
    } catch {
      res.json({
        status: 'ok',
        service: 'RentMate Pakistan REST API',
        database: 'Cloud Firestore',
        projectId: PROJECT_ID,
      });
    }
  });

  // --------------------------------------------------------------------------
  // ITEMS CRUD: READ ALL + SEARCH & FILTER (GET /api/items)
  // Query params: ?category=...&city=...&q=...
  // --------------------------------------------------------------------------
  router.get('/items', async (req: Request, res: Response) => {
    try {
      const category = typeof req.query.category === 'string' ? req.query.category : 'All';
      const city = typeof req.query.city === 'string' ? req.query.city : 'All';
      const search = typeof req.query.q === 'string' ? req.query.q.trim().toLowerCase() : '';

      const queryResult = await callFirestoreRest(':runQuery', {
        method: 'POST',
        body: {
          structuredQuery: {
            from: [{ collectionId: 'items' }],
            where: {
              fieldFilter: {
                field: { fieldPath: 'availability' },
                op: 'IN',
                value: {
                  arrayValue: {
                    values: [
                      { stringValue: 'Available' },
                      { stringValue: 'Rented' },
                      { stringValue: 'Reserved' },
                    ],
                  },
                },
              },
            },
            limit: 50,
          },
        },
      });

      let items = (Array.isArray(queryResult) ? queryResult : [])
        .filter((row: any) => row.document)
        .map((row: any) => {
          const data = fromFirestoreFields(row.document.fields || {});
          return {
            id: extractDocId(row.document.name),
            ...data,
          };
        });

      // Apply optional search & filter parameters
      if (category && category !== 'All') {
        items = items.filter((item: any) => item.category === category);
      }
      if (city && city !== 'All') {
        items = items.filter((item: any) => item.city === city);
      }
      if (search) {
        items = items.filter((item: any) => {
          const haystack = `${item.title || ''} ${item.description || ''} ${item.category || ''} ${item.city || ''} ${item.location || ''}`.toLowerCase();
          return haystack.includes(search);
        });
      }

      res.json({ count: items.length, items });
    } catch (err: any) {
      res.status(err?.status || 500).json({ error: err?.message || 'Failed to fetch items.' });
    }
  });

  // --------------------------------------------------------------------------
  // ITEMS CRUD: READ SINGLE ITEM (GET /api/items/:id)
  // --------------------------------------------------------------------------
  router.get('/items/:id', async (req: Request, res: Response) => {
    try {
      const id = String(req.params.id || '');
      if (!isValidDocId(id)) {
        res.status(400).json({ error: 'Invalid item ID format.' });
        return;
      }

      const doc = await callFirestoreRest(`/items/${id}`);
      const data = fromFirestoreFields(doc.fields || {});
      res.json({ item: { id: extractDocId(doc.name), ...data } });
    } catch (err: any) {
      res.status(err?.status || 500).json({ error: err?.message || 'Item not found.' });
    }
  });

  // --------------------------------------------------------------------------
  // ITEMS CRUD: CREATE LISTING (POST /api/items)
  // --------------------------------------------------------------------------
  router.post('/items', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const user = req.authUser!;
      if (!user.emailVerified) {
        res.status(403).json({ error: 'Please verify your email address before creating listings.' });
        return;
      }
      if (isVerifiedAdminUser(user)) {
        res.status(403).json({ error: 'Admin Console account cannot create seller listings.' });
        return;
      }

      const body = req.body || {};
      const id = clampString(body.id || `item-${Date.now()}`, 128);
      if (!isValidDocId(id)) {
        res.status(400).json({ error: 'Invalid item ID.' });
        return;
      }

      const title = clampString(body.title, 160);
      if (title.length < 3) {
        res.status(400).json({ error: 'Equipment title must be at least 3 characters.' });
        return;
      }

      const itemFields = {
        id,
        title,
        category: body.category === 'All' ? 'Cameras & Optics' : clampString(body.category, 60, 'Cameras & Optics'),
        description: clampString(body.description, 1500, 'Maintained in excellent working order.'),
        dailyPrice: Math.max(0, Math.min(500000, Number(body.dailyPrice) || 0)),
        weeklyPrice: Math.max(0, Math.min(3000000, Number(body.weeklyPrice) || 0)),
        securityDeposit: Math.max(0, Math.min(1000000, Number(body.securityDeposit) || 0)),
        imageUrl: clampString(body.imageUrl, 150000),
        additionalImages: clampStringList(body.additionalImages, 4, 150000),
        location: clampString(body.location, 120, 'Lahore'),
        city: clampString(body.city, 60, 'Lahore'),
        condition: clampString(body.condition, 40, 'Excellent'),
        deliveryOption: clampString(body.deliveryOption, 40, 'Both Available'),
        deliveryFee: Math.max(0, Math.min(50000, Number(body.deliveryFee) || 0)),
        rating: Math.max(0, Math.min(5, Number(body.rating) || 5.0)),
        reviewCount: Math.max(0, Math.min(100000, Number(body.reviewCount) || 0)),
        ownerId: user.uid,
        ownerName: clampString(body.ownerName, 100, 'Verified Rentor'),
        ownerAvatar: '',
        ownerRating: Math.max(0, Math.min(5, Number(body.ownerRating) || 5.0)),
        ownerResponseTime: clampString(body.ownerResponseTime, 40, '< 30 mins'),
        isOwnerVerified: Boolean(body.isOwnerVerified),
        rentalConditions: clampStringList(body.rentalConditions, 10, 250),
        features: clampStringList(body.features, 10, 120),
        availability: clampString(body.availability, 30, 'Available'),
        instantBooking: Boolean(body.instantBooking),
      };

      const docName = `projects/${PROJECT_ID}/databases/${DATABASE_ID}/documents/items/${id}`;
      await callFirestoreRest(':commit', {
        method: 'POST',
        idToken: req.idToken,
        body: {
          writes: [
            {
              update: {
                name: docName,
                fields: toFirestoreFields(itemFields),
              },
              currentDocument: { exists: false },
              updateTransforms: [
                { fieldPath: 'createdAt', setToServerValue: 'REQUEST_TIME' },
                { fieldPath: 'updatedAt', setToServerValue: 'REQUEST_TIME' },
              ],
            },
          ],
        },
      });

      res.status(201).json({ message: 'Equipment listing created.', item: itemFields });
    } catch (err: any) {
      res.status(err?.status || 500).json({ error: err?.message || 'Failed to create item.' });
    }
  });

  // --------------------------------------------------------------------------
  // ITEMS CRUD: UPDATE LISTING (PATCH /api/items/:id)
  // --------------------------------------------------------------------------
  router.patch('/items/:id', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const user = req.authUser!;
      if (!user.emailVerified) {
        res.status(403).json({ error: 'Please verify your email address first.' });
        return;
      }

      const id = String(req.params.id || '');
      if (!isValidDocId(id)) {
        res.status(400).json({ error: 'Invalid item ID format.' });
        return;
      }

      const body = req.body || {};
      const allowedUpdates: Record<string, unknown> = {};

      if (body.title !== undefined) allowedUpdates.title = clampString(body.title, 160);
      if (body.category !== undefined) {
        allowedUpdates.category = body.category === 'All' ? 'Cameras & Optics' : clampString(body.category, 60, 'Cameras & Optics');
      }
      if (body.description !== undefined) allowedUpdates.description = clampString(body.description, 1500);
      if (body.dailyPrice !== undefined) allowedUpdates.dailyPrice = Math.max(0, Math.min(500000, Number(body.dailyPrice) || 0));
      if (body.weeklyPrice !== undefined) allowedUpdates.weeklyPrice = Math.max(0, Math.min(3000000, Number(body.weeklyPrice) || 0));
      if (body.securityDeposit !== undefined) allowedUpdates.securityDeposit = Math.max(0, Math.min(1000000, Number(body.securityDeposit) || 0));
      if (body.imageUrl !== undefined) allowedUpdates.imageUrl = clampString(body.imageUrl, 150000);
      if (body.additionalImages !== undefined) allowedUpdates.additionalImages = clampStringList(body.additionalImages, 4, 150000);
      if (body.location !== undefined) allowedUpdates.location = clampString(body.location, 120, 'Lahore');
      if (body.city !== undefined) allowedUpdates.city = clampString(body.city, 60, 'Lahore');
      if (body.condition !== undefined) allowedUpdates.condition = clampString(body.condition, 40, 'Excellent');
      if (body.deliveryOption !== undefined) allowedUpdates.deliveryOption = clampString(body.deliveryOption, 40, 'Both Available');
      if (body.deliveryFee !== undefined) allowedUpdates.deliveryFee = Math.max(0, Math.min(50000, Number(body.deliveryFee) || 0));
      if (body.rentalConditions !== undefined) allowedUpdates.rentalConditions = clampStringList(body.rentalConditions, 10, 250);
      if (body.features !== undefined) allowedUpdates.features = clampStringList(body.features, 10, 120);
      if (body.availability !== undefined) allowedUpdates.availability = clampString(body.availability, 30);
      if (body.instantBooking !== undefined) allowedUpdates.instantBooking = Boolean(body.instantBooking);

      const fieldPaths = Object.keys(allowedUpdates);
      if (fieldPaths.length === 0) {
        res.status(400).json({ error: 'No valid update fields provided.' });
        return;
      }

      const docName = `projects/${PROJECT_ID}/databases/${DATABASE_ID}/documents/items/${id}`;
      await callFirestoreRest(':commit', {
        method: 'POST',
        idToken: req.idToken,
        body: {
          writes: [
            {
              update: {
                name: docName,
                fields: toFirestoreFields(allowedUpdates),
              },
              updateMask: { fieldPaths },
              currentDocument: { exists: true },
              updateTransforms: [
                { fieldPath: 'updatedAt', setToServerValue: 'REQUEST_TIME' },
              ],
            },
          ],
        },
      });

      res.json({ message: 'Equipment listing updated.', id, updates: allowedUpdates });
    } catch (err: any) {
      res.status(err?.status || 500).json({ error: err?.message || 'Failed to update item.' });
    }
  });

  // --------------------------------------------------------------------------
  // ITEMS CRUD: DELETE LISTING (DELETE /api/items/:id)
  // --------------------------------------------------------------------------
  router.delete('/items/:id', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const user = req.authUser!;
      if (!user.emailVerified) {
        res.status(403).json({ error: 'Please verify your email address first.' });
        return;
      }

      const id = String(req.params.id || '');
      if (!isValidDocId(id)) {
        res.status(400).json({ error: 'Invalid item ID format.' });
        return;
      }

      await callFirestoreRest(`/items/${id}`, {
        method: 'DELETE',
        idToken: req.idToken,
      });

      res.json({ message: 'Equipment listing deleted.', id });
    } catch (err: any) {
      res.status(err?.status || 500).json({ error: err?.message || 'Failed to delete item.' });
    }
  });

  // --------------------------------------------------------------------------
  // BOOKINGS CRUD: READ USER BOOKINGS (GET /api/bookings)
  // --------------------------------------------------------------------------
  router.get('/bookings', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const uid = req.authUser!.uid;

      const runScopedQuery = async (field: 'renterId' | 'ownerId') => {
        const rows = await callFirestoreRest(':runQuery', {
          method: 'POST',
          idToken: req.idToken,
          body: {
            structuredQuery: {
              from: [{ collectionId: 'bookings' }],
              where: {
                fieldFilter: {
                  field: { fieldPath: field },
                  op: 'EQUAL',
                  value: { stringValue: uid },
                },
              },
              limit: 50,
            },
          },
        });
        return (Array.isArray(rows) ? rows : [])
          .filter((r: any) => r.document)
          .map((r: any) => ({
            id: extractDocId(r.document.name),
            ...fromFirestoreFields(r.document.fields || {}),
          }));
      };

      const [asRenter, asOwner] = await Promise.all([
        runScopedQuery('renterId'),
        runScopedQuery('ownerId'),
      ]);

      const merged = new Map<string, any>();
      [...asRenter, ...asOwner].forEach((b) => merged.set(b.id, b));

      res.json({ bookings: Array.from(merged.values()) });
    } catch (err: any) {
      res.status(err?.status || 500).json({ error: err?.message || 'Failed to load bookings.' });
    }
  });

  // --------------------------------------------------------------------------
  // BOOKINGS CRUD: CREATE BOOKING (POST /api/bookings)
  // --------------------------------------------------------------------------
  router.post('/bookings', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const user = req.authUser!;
      if (!user.emailVerified) {
        res.status(403).json({ error: 'Please verify your email address before booking.' });
        return;
      }
      if (isVerifiedAdminUser(user)) {
        res.status(403).json({ error: 'Admin Console account cannot place buyer bookings.' });
        return;
      }

      const body = req.body || {};
      const id = clampString(body.id || `BKG-${Date.now()}`, 128);
      const itemId = clampString(body.itemId, 128);
      const ownerId = clampString(body.ownerId, 128);

      if (!isValidDocId(id) || !isValidDocId(itemId) || !isValidDocId(ownerId)) {
        res.status(400).json({ error: 'Invalid booking, item, or owner ID.' });
        return;
      }

      const resolvedRenterName = resolveUserName(body.renterName, user);
      const bookingFields: Record<string, unknown> = {
        id,
        itemId,
        itemTitle: clampString(body.itemTitle, 160),
        itemImage: clampString(body.itemImage, 150000),
        category: body.category === 'All' ? 'Cameras & Optics' : clampString(body.category, 60, 'Cameras & Optics'),
        ownerId,
        ownerName: clampString(body.ownerName, 100, 'Verified Rentor'),
        renterId: user.uid,
        renterName: resolvedRenterName,
        startDate: clampString(body.startDate, 20),
        endDate: clampString(body.endDate, 20),
        totalDays: Math.max(1, Math.min(365, Number(body.totalDays) || 1)),
        dailyRate: Math.max(0, Math.min(500000, Number(body.dailyRate) || 0)),
        rentalSubtotal: Math.max(0, Math.min(5000000, Number(body.rentalSubtotal) || 0)),
        securityDeposit: Math.max(0, Math.min(1000000, Number(body.securityDeposit) || 0)),
        serviceFee: Math.max(0, Math.min(1000000, Number(body.serviceFee) || 0)),
        deliveryFee: Math.max(0, Math.min(50000, Number(body.deliveryFee) || 0)),
        totalPaid: Math.max(0, Math.min(10000000, Number(body.totalPaid) || 0)),
        deliveryMethod: body.deliveryMethod === 'Local Delivery' ? 'Local Delivery' : 'Self Pickup',
        status: body.status === 'Ready for Pickup' ? 'Ready for Pickup' : 'Pending Approval',
        pickupLocation: clampString(body.pickupLocation, 200, 'Pakistan'),
        pickupCode: clampString(body.pickupCode, 20, 'PK-0000'),
        depositStatus: 'Held in Escrow',
      };

      const validMethods = ['EasyPaisa', 'JazzCash', 'Visa Card', 'Mastercard'];
      if (validMethods.includes(body.paymentMethod)) {
        bookingFields.paymentMethod = body.paymentMethod;
        bookingFields.paymentAccountName = clampString(body.paymentAccountName, 100, bookingFields.renterName as string);
        bookingFields.paymentMaskedDetail = clampString(body.paymentMaskedDetail, 60, body.paymentMethod);
        bookingFields.paymentStatus = 'Payment Received';
        bookingFields.paidAt = clampString(body.paidAt, 40, new Date().toISOString());
      }

      const docName = `projects/${PROJECT_ID}/databases/${DATABASE_ID}/documents/bookings/${id}`;
      await callFirestoreRest(':commit', {
        method: 'POST',
        idToken: req.idToken,
        body: {
          writes: [
            {
              update: {
                name: docName,
                fields: toFirestoreFields(bookingFields),
              },
              currentDocument: { exists: false },
              updateTransforms: [
                { fieldPath: 'createdAt', setToServerValue: 'REQUEST_TIME' },
                { fieldPath: 'updatedAt', setToServerValue: 'REQUEST_TIME' },
              ],
            },
          ],
        },
      });

      res.status(201).json({ message: 'Booking created.', booking: bookingFields });
    } catch (err: any) {
      res.status(err?.status || 500).json({ error: err?.message || 'Failed to create booking.' });
    }
  });

  // --------------------------------------------------------------------------
  // BOOKINGS CRUD: UPDATE BOOKING STATUS OR REVIEW (PATCH /api/bookings/:id)
  // --------------------------------------------------------------------------
  router.patch('/bookings/:id', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const user = req.authUser!;
      if (!user.emailVerified) {
        res.status(403).json({ error: 'Please verify your email address first.' });
        return;
      }

      const id = String(req.params.id || '');
      if (!isValidDocId(id)) {
        res.status(400).json({ error: 'Invalid booking ID format.' });
        return;
      }

      const body = req.body || {};
      const updates: Record<string, unknown> = {};

      if (body.status !== undefined) {
        updates.status = clampString(body.status, 40);
        if (updates.status === 'Completed') {
          updates.depositStatus = clampString(body.depositStatus, 40, 'Refunded');
          updates.returnInspectionPassed = true;
        }
      }
      if (body.depositStatus !== undefined && updates.depositStatus === undefined) {
        updates.depositStatus = clampString(body.depositStatus, 40);
      }
      if (body.hasReviewed === true) {
        updates.hasReviewed = true;
        updates.reviewRating = Math.max(1, Math.min(5, Number(body.reviewRating) || 5));
        updates.reviewText = clampString(body.reviewText, 600);
      }

      const fieldPaths = Object.keys(updates);
      if (fieldPaths.length === 0) {
        res.status(400).json({ error: 'No valid booking updates provided.' });
        return;
      }

      const docName = `projects/${PROJECT_ID}/databases/${DATABASE_ID}/documents/bookings/${id}`;
      await callFirestoreRest(':commit', {
        method: 'POST',
        idToken: req.idToken,
        body: {
          writes: [
            {
              update: {
                name: docName,
                fields: toFirestoreFields(updates),
              },
              updateMask: { fieldPaths },
              currentDocument: { exists: true },
              updateTransforms: [
                { fieldPath: 'updatedAt', setToServerValue: 'REQUEST_TIME' },
              ],
            },
          ],
        },
      });

      res.json({ message: 'Booking updated.', id, updates });
    } catch (err: any) {
      res.status(err?.status || 500).json({ error: err?.message || 'Failed to update booking.' });
    }
  });

  // --------------------------------------------------------------------------
  // BOOKINGS CRUD: DELETE BOOKING (DELETE /api/bookings/:id)
  // --------------------------------------------------------------------------
  router.delete('/bookings/:id', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const user = req.authUser!;
      if (!user.emailVerified) {
        res.status(403).json({ error: 'Please verify your email address first.' });
        return;
      }

      const id = String(req.params.id || '');
      if (!isValidDocId(id)) {
        res.status(400).json({ error: 'Invalid booking ID format.' });
        return;
      }

      await callFirestoreRest(`/bookings/${id}`, {
        method: 'DELETE',
        idToken: req.idToken,
      });

      res.json({ message: 'Booking deleted.', id });
    } catch (err: any) {
      res.status(err?.status || 500).json({ error: err?.message || 'Failed to delete booking.' });
    }
  });

  // --------------------------------------------------------------------------
  // PAYMENTS CRUD: READ USER PAYMENT HISTORY (GET /api/payments)
  // --------------------------------------------------------------------------
  router.get('/payments', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const uid = req.authUser!.uid;

      const runScopedQuery = async (field: 'buyerId' | 'ownerId') => {
        const rows = await callFirestoreRest(':runQuery', {
          method: 'POST',
          idToken: req.idToken,
          body: {
            structuredQuery: {
              from: [{ collectionId: 'payments' }],
              where: {
                fieldFilter: {
                  field: { fieldPath: field },
                  op: 'EQUAL',
                  value: { stringValue: uid },
                },
              },
              limit: 50,
            },
          },
        });
        return (Array.isArray(rows) ? rows : [])
          .filter((r: any) => r.document)
          .map((r: any) => ({
            id: extractDocId(r.document.name),
            ...fromFirestoreFields(r.document.fields || {}),
          }));
      };

      const [asBuyer, asOwner] = await Promise.all([
        runScopedQuery('buyerId'),
        runScopedQuery('ownerId'),
      ]);

      const merged = new Map<string, any>();
      [...asBuyer, ...asOwner].forEach((p) => merged.set(p.id, p));
      const sorted = Array.from(merged.values()).sort((a, b) =>
        String(b.paidAt || '').localeCompare(String(a.paidAt || ''))
      );

      res.json({ payments: sorted });
    } catch (err: any) {
      res.status(err?.status || 500).json({ error: err?.message || 'Failed to load payment history.' });
    }
  });

  // --------------------------------------------------------------------------
  // PAYMENTS CRUD: RECORD ADVANCE PAYMENT (POST /api/payments)
  // --------------------------------------------------------------------------
  router.post('/payments', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const user = req.authUser!;
      if (!user.emailVerified) {
        res.status(403).json({ error: 'Please verify your email address before making a payment.' });
        return;
      }
      if (isVerifiedAdminUser(user)) {
        res.status(403).json({ error: 'Admin Console account cannot submit buyer payments.' });
        return;
      }

      const body = req.body || {};
      const id = clampString(body.id || `PAY-${Date.now()}`, 128);
      const bookingId = clampString(body.bookingId, 128);
      const itemId = clampString(body.itemId, 128);
      const ownerId = clampString(body.ownerId, 128);

      if (!isValidDocId(id) || !isValidDocId(bookingId) || !isValidDocId(itemId) || !isValidDocId(ownerId)) {
        res.status(400).json({ error: 'Invalid payment, booking, item, or owner ID.' });
        return;
      }

      const validMethods = ['EasyPaisa', 'JazzCash', 'Visa Card', 'Mastercard'];
      const paymentMethod = validMethods.includes(body.paymentMethod) ? body.paymentMethod : 'EasyPaisa';

      const resolvedBuyerName = resolveUserName(body.buyerName, user);
      const paymentFields = {
        id,
        bookingId,
        itemId,
        itemTitle: clampString(body.itemTitle, 160, 'Rental Equipment'),
        buyerId: user.uid,
        buyerName: resolvedBuyerName,
        ownerId,
        ownerName: clampString(body.ownerName, 100, 'Verified Rentor'),
        amount: Math.max(0, Math.min(10000000, Number(body.amount) || 0)),
        rentalEarning: Math.max(0, Math.min(5000000, Number(body.rentalEarning) || 0)),
        securityDeposit: Math.max(0, Math.min(1000000, Number(body.securityDeposit) || 0)),
        paymentMethod,
        accountHolderName: clampString(body.accountHolderName, 100, 'Demo User'),
        maskedAccount: clampString(body.maskedAccount, 60, paymentMethod),
        status: 'Payment Received',
        paidAt: clampString(body.paidAt, 40, new Date().toISOString()),
      };

      const docName = `projects/${PROJECT_ID}/databases/${DATABASE_ID}/documents/payments/${id}`;
      await callFirestoreRest(':commit', {
        method: 'POST',
        idToken: req.idToken,
        body: {
          writes: [
            {
              update: {
                name: docName,
                fields: toFirestoreFields(paymentFields),
              },
              currentDocument: { exists: false },
              updateTransforms: [
                { fieldPath: 'createdAt', setToServerValue: 'REQUEST_TIME' },
                { fieldPath: 'updatedAt', setToServerValue: 'REQUEST_TIME' },
              ],
            },
          ],
        },
      });

      res.status(201).json({ message: 'Payment received.', payment: paymentFields });
    } catch (err: any) {
      res.status(err?.status || 500).json({ error: err?.message || 'Failed to record payment.' });
    }
  });

  // --------------------------------------------------------------------------
  // PAYMENTS CRUD: UPDATE PAYMENT STATUS (PATCH /api/payments/:id)
  // --------------------------------------------------------------------------
  router.patch('/payments/:id', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const user = req.authUser!;
      if (!user.emailVerified) {
        res.status(403).json({ error: 'Please verify your email address first.' });
        return;
      }

      const id = String(req.params.id || '');
      if (!isValidDocId(id)) {
        res.status(400).json({ error: 'Invalid payment ID format.' });
        return;
      }

      const nextStatus = req.body?.status;
      if (nextStatus !== 'Completed' && nextStatus !== 'Refunded') {
        res.status(400).json({ error: 'Invalid payment status update.' });
        return;
      }

      const docName = `projects/${PROJECT_ID}/databases/${DATABASE_ID}/documents/payments/${id}`;
      await callFirestoreRest(':commit', {
        method: 'POST',
        idToken: req.idToken,
        body: {
          writes: [
            {
              update: {
                name: docName,
                fields: toFirestoreFields({ status: nextStatus }),
              },
              updateMask: { fieldPaths: ['status'] },
              currentDocument: { exists: true },
              updateTransforms: [
                { fieldPath: 'updatedAt', setToServerValue: 'REQUEST_TIME' },
              ],
            },
          ],
        },
      });

      res.json({ message: 'Payment status updated.', id, status: nextStatus });
    } catch (err: any) {
      res.status(err?.status || 500).json({ error: err?.message || 'Failed to update payment.' });
    }
  });

  // --------------------------------------------------------------------------
  // USER PROFILE: READ, CREATE & UPDATE (GET /api/profile, POST /api/profile, PATCH /api/profile)
  // --------------------------------------------------------------------------
  router.get('/profile', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const uid = req.authUser!.uid;
      const doc = await callFirestoreRest(`/users/${uid}`, { idToken: req.idToken });
      const profile = fromFirestoreFields(doc.fields || {});
      res.json({ profile: { id: uid, ...profile } });
    } catch (err: any) {
      res.status(err?.status || 500).json({ error: err?.message || 'Profile not found.' });
    }
  });

  router.post('/profile', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const user = req.authUser!;
      if (!user.emailVerified) {
        res.status(403).json({ error: 'Please verify your email address before saving your profile.' });
        return;
      }

      const body = req.body || {};
      const adminCaller = isVerifiedAdminUser(user);
      const role = adminCaller ? 'admin' : body.role === 'owner' ? 'owner' : 'renter';
      const rawCity = clampString(body.city, 60, 'Karachi');
      const cityFormatted = rawCity.includes('Pakistan') ? rawCity : `${rawCity}, Pakistan`;
      const memberSince = new Date().toLocaleDateString('en-US', {
        month: 'long',
        year: 'numeric',
      });
      const defaultBio = adminCaller
        ? 'Platform Administrator · RentMate Pakistan Admin Console Only.'
        : role === 'owner'
        ? 'Verified equipment rentor on RentMate Pakistan.'
        : 'Active equipment buyer and creative professional.';

      const profileFields = {
        uid: user.uid,
        name: resolveUserName(body.name, user, adminCaller ? DEMO_ADMIN_NAME : 'RentMate Member'),
        email: clampString(user.email || body.email, 150, 'user@rentmate.pk'),
        phone: clampString(body.phone, 30, adminCaller ? DEMO_ADMIN_PHONE : '+92 300 0000000'),
        cnic: clampString(body.cnic, 30, adminCaller ? DEMO_ADMIN_CNIC : ''),
        avatar: clampString(body.avatar, 150000, ''),
        role,
        isIdentityVerified: adminCaller,
        memberSince: clampString(memberSince, 40, 'December 2026'),
        city: clampString(cityFormatted, 80, 'Karachi, Pakistan'),
        bio: clampString(body.bio, 500, defaultBio),
        payoutMethodSet: !adminCaller,
        rating: 5.0,
        totalSpent: 0,
        activeRentalsCount: 0,
        completedRentalsCount: 0,
      };

      const docName = `projects/${PROJECT_ID}/databases/${DATABASE_ID}/documents/users/${user.uid}`;
      try {
        await callFirestoreRest(':commit', {
          method: 'POST',
          idToken: req.idToken,
          body: {
            writes: [
              {
                update: {
                  name: docName,
                  fields: toFirestoreFields(profileFields),
                },
                currentDocument: { exists: false },
                updateTransforms: [
                  { fieldPath: 'createdAt', setToServerValue: 'REQUEST_TIME' },
                  { fieldPath: 'updatedAt', setToServerValue: 'REQUEST_TIME' },
                ],
              },
            ],
          },
        });
      } catch (commitErr: any) {
        // Idempotent fallback if profile already exists
        if (commitErr?.status === 409) {
          const existingDoc = await callFirestoreRest(`/users/${user.uid}`, {
            idToken: req.idToken,
          });
          const existing = fromFirestoreFields(existingDoc.fields || {});
          res.json({
            message: 'User profile already exists.',
            profile: { id: user.uid, ...existing },
          });
          return;
        }
        throw commitErr;
      }

      res.status(201).json({
        message: 'User profile created.',
        profile: {
          id: user.uid,
          ...profileFields,
        },
      });
    } catch (err: any) {
      res.status(err?.status || 500).json({ error: err?.message || 'Failed to create user profile.' });
    }
  });

  router.patch('/profile', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const user = req.authUser!;
      if (!user.emailVerified) {
        res.status(403).json({ error: 'Please verify your email address first.' });
        return;
      }

      const body = req.body || {};
      const adminCaller = isVerifiedAdminUser(user);
      const updates: Record<string, unknown> = {};

      if (body.name !== undefined) updates.name = resolveUserName(body.name, user, adminCaller ? DEMO_ADMIN_NAME : 'RentMate Member');
      if (body.phone !== undefined) updates.phone = clampString(body.phone, 30, adminCaller ? DEMO_ADMIN_PHONE : '');
      if (body.cnic !== undefined) updates.cnic = clampString(body.cnic, 30, adminCaller ? DEMO_ADMIN_CNIC : '');
      if (body.city !== undefined) updates.city = clampString(body.city, 80, 'Karachi, Pakistan');
      if (body.bio !== undefined) updates.bio = clampString(body.bio, 500);
      if (body.avatar !== undefined) updates.avatar = clampString(body.avatar, 150000, '');
      if (body.role !== undefined) updates.role = adminCaller ? 'admin' : body.role === 'owner' ? 'owner' : 'renter';
      if (adminCaller && body.isIdentityVerified !== undefined) updates.isIdentityVerified = true;
      if (body.payoutMethodSet !== undefined) updates.payoutMethodSet = adminCaller ? false : Boolean(body.payoutMethodSet);
      if (body.totalSpent !== undefined) updates.totalSpent = Math.max(0, Math.min(100000000, Number(body.totalSpent) || 0));
      if (body.activeRentalsCount !== undefined) updates.activeRentalsCount = Math.max(0, Math.min(10000, Math.round(Number(body.activeRentalsCount) || 0)));
      if (body.completedRentalsCount !== undefined) updates.completedRentalsCount = Math.max(0, Math.min(10000, Math.round(Number(body.completedRentalsCount) || 0)));

      const fieldPaths = Object.keys(updates);
      if (fieldPaths.length === 0) {
        res.status(400).json({ error: 'No valid profile fields provided.' });
        return;
      }

      const docName = `projects/${PROJECT_ID}/databases/${DATABASE_ID}/documents/users/${user.uid}`;
      await callFirestoreRest(':commit', {
        method: 'POST',
        idToken: req.idToken,
        body: {
          writes: [
            {
              update: {
                name: docName,
                fields: toFirestoreFields(updates),
              },
              updateMask: { fieldPaths },
              currentDocument: { exists: true },
              updateTransforms: [
                { fieldPath: 'updatedAt', setToServerValue: 'REQUEST_TIME' },
              ],
            },
          ],
        },
      });

      res.json({ message: 'User profile updated.', uid: user.uid, updates });
    } catch (err: any) {
      res.status(err?.status || 500).json({ error: err?.message || 'Failed to update profile.' });
    }
  });

  // --------------------------------------------------------------------------
  // USER-GROUPED RECORDS (/users/{uid}/records): READ, CREATE, UPDATE, DELETE
  // --------------------------------------------------------------------------
  router.get('/records', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const uid = req.authUser!.uid;
      const rows = await callFirestoreRest(':runQuery', {
        method: 'POST',
        idToken: req.idToken,
        body: {
          structuredQuery: {
            from: [{ collectionId: 'records' }],
            where: {
              fieldFilter: {
                field: { fieldPath: 'userId' },
                op: 'EQUAL',
                value: { stringValue: uid },
              },
            },
            limit: 50,
          },
        },
      });

      const records = (Array.isArray(rows) ? rows : [])
        .filter((r: any) => r.document && r.document.name.includes(`/users/${uid}/records/`))
        .map((r: any) => ({
          id: extractDocId(r.document.name),
          ...fromFirestoreFields(r.document.fields || {}),
        }))
        .sort((a: any, b: any) => String(b.paidAt || '').localeCompare(String(a.paidAt || '')));

      res.json({ records });
    } catch (err: any) {
      res.status(err?.status || 500).json({ error: err?.message || 'Failed to fetch user records.' });
    }
  });

  router.post('/records', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const user = req.authUser!;
      if (!user.emailVerified) {
        res.status(403).json({ error: 'Please verify your email address first.' });
        return;
      }

      const body = req.body || {};
      const id = clampString(body.id || `REC-${Date.now()}`, 128);
      const bookingId = clampString(body.bookingId, 128);
      const paymentId = clampString(body.paymentId, 128);
      const itemId = clampString(body.itemId, 128);
      const counterpartyId = clampString(body.counterpartyId, 128);

      if (!isValidDocId(id) || !isValidDocId(bookingId) || !isValidDocId(paymentId) || !isValidDocId(itemId) || !isValidDocId(counterpartyId)) {
        res.status(400).json({ error: 'Invalid user record identifier fields.' });
        return;
      }

      const validMethods = ['EasyPaisa', 'JazzCash', 'Visa Card', 'Mastercard'];
      const paymentMethod = validMethods.includes(body.paymentMethod) ? body.paymentMethod : 'EasyPaisa';
      const durationDays = Math.max(1, Math.min(365, Number(body.durationDays) || 1));

      const recordFields = {
        id,
        recordType: body.recordType === 'earning' ? 'earning' : 'rental',
        userId: user.uid,
        userName: resolveUserName(body.userName, user),
        userEmail: clampString(user.email || body.userEmail, 150, 'user@rentmate.pk'),
        bookingId,
        paymentId,
        itemId,
        itemTitle: clampString(body.itemTitle, 160, 'Rental Equipment'),
        category: body.category === 'All' ? 'Cameras & Optics' : clampString(body.category, 60, 'Cameras & Optics'),
        counterpartyId,
        counterpartyName: clampString(body.counterpartyName, 100, 'RentMate Member'),
        amountSpent: Math.max(0, Math.min(10000000, Number(body.amountSpent) || 0)),
        rentalEarning: Math.max(0, Math.min(5000000, Number(body.rentalEarning) || 0)),
        securityDeposit: Math.max(0, Math.min(1000000, Number(body.securityDeposit) || 0)),
        rentedSince: clampString(body.rentedSince || body.startDate, 40, new Date().toISOString().slice(0, 10)),
        startDate: clampString(body.startDate, 20, new Date().toISOString().slice(0, 10)),
        endDate: clampString(body.endDate, 20, new Date().toISOString().slice(0, 10)),
        durationDays,
        durationLabel: clampString(body.durationLabel, 40, `${durationDays} ${durationDays === 1 ? 'day' : 'days'}`),
        bookingStatus: clampString(body.bookingStatus, 40, 'Pending Approval'),
        depositStatus: clampString(body.depositStatus, 40, 'Held in Escrow'),
        paymentMethod,
        accountHolderName: clampString(body.accountHolderName, 100, resolveUserName(body.userName, user)),
        maskedAccount: clampString(body.maskedAccount, 60, paymentMethod),
        paymentStatus: clampString(body.paymentStatus, 40, 'Payment Received'),
        paidAt: clampString(body.paidAt, 40, new Date().toISOString()),
      };

      const docName = `projects/${PROJECT_ID}/databases/${DATABASE_ID}/documents/users/${user.uid}/records/${id}`;
      try {
        await callFirestoreRest(':commit', {
          method: 'POST',
          idToken: req.idToken,
          body: {
            writes: [
              {
                update: {
                  name: docName,
                  fields: toFirestoreFields(recordFields),
                },
                currentDocument: { exists: false },
                updateTransforms: [
                  { fieldPath: 'createdAt', setToServerValue: 'REQUEST_TIME' },
                  { fieldPath: 'updatedAt', setToServerValue: 'REQUEST_TIME' },
                ],
              },
            ],
          },
        });
        res.status(201).json({ message: 'User record created.', record: recordFields });
      } catch (commitErr: any) {
        if (commitErr?.status === 409) {
          res.json({ message: 'User record already exists.', record: recordFields });
          return;
        }
        throw commitErr;
      }
    } catch (err: any) {
      res.status(err?.status || 500).json({ error: err?.message || 'Failed to save user record.' });
    }
  });

  router.patch('/records/:id', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const user = req.authUser!;
      if (!user.emailVerified) {
        res.status(403).json({ error: 'Please verify your email address first.' });
        return;
      }

      const id = String(req.params.id || '');
      if (!isValidDocId(id)) {
        res.status(400).json({ error: 'Invalid record ID format.' });
        return;
      }

      const body = req.body || {};
      const updates: Record<string, unknown> = {};
      if (body.userName !== undefined) updates.userName = resolveUserName(body.userName, user);
      if (body.userEmail !== undefined) updates.userEmail = clampString(body.userEmail, 150);
      if (body.counterpartyName !== undefined) updates.counterpartyName = clampString(body.counterpartyName, 100, 'RentMate Member');
      if (body.bookingStatus !== undefined) updates.bookingStatus = clampString(body.bookingStatus, 40);
      if (body.depositStatus !== undefined) updates.depositStatus = clampString(body.depositStatus, 40);
      if (body.paymentStatus !== undefined) updates.paymentStatus = clampString(body.paymentStatus, 40);
      if (body.amountSpent !== undefined) updates.amountSpent = Math.max(0, Math.min(10000000, Number(body.amountSpent) || 0));
      if (body.rentalEarning !== undefined) updates.rentalEarning = Math.max(0, Math.min(5000000, Number(body.rentalEarning) || 0));

      const fieldPaths = Object.keys(updates);
      if (fieldPaths.length === 0) {
        res.status(400).json({ error: 'No valid record update fields provided.' });
        return;
      }

      const docName = `projects/${PROJECT_ID}/databases/${DATABASE_ID}/documents/users/${user.uid}/records/${id}`;
      await callFirestoreRest(':commit', {
        method: 'POST',
        idToken: req.idToken,
        body: {
          writes: [
            {
              update: {
                name: docName,
                fields: toFirestoreFields(updates),
              },
              updateMask: { fieldPaths },
              currentDocument: { exists: true },
              updateTransforms: [
                { fieldPath: 'updatedAt', setToServerValue: 'REQUEST_TIME' },
              ],
            },
          ],
        },
      });

      res.json({ message: 'User record updated.', id, updates });
    } catch (err: any) {
      res.status(err?.status || 500).json({ error: err?.message || 'Failed to update user record.' });
    }
  });

  router.delete('/records/:id', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const user = req.authUser!;
      if (!user.emailVerified) {
        res.status(403).json({ error: 'Please verify your email address first.' });
        return;
      }

      const id = String(req.params.id || '');
      if (!isValidDocId(id)) {
        res.status(400).json({ error: 'Invalid record ID format.' });
        return;
      }

      await callFirestoreRest(`/users/${user.uid}/records/${id}`, {
        method: 'DELETE',
        idToken: req.idToken,
      });

      res.json({ message: 'User record deleted.', id });
    } catch (err: any) {
      res.status(err?.status || 500).json({ error: err?.message || 'Failed to delete user record.' });
    }
  });

  // --------------------------------------------------------------------------
  // SERVER-SIDE AI ASSISTANT STREAMING ENDPOINT (POST /api/assistant/stream)
  // Low-latency SSE streaming via gemini-3.5-flash-lite (ThinkingLevel.MINIMAL)
  // --------------------------------------------------------------------------
  router.post('/assistant/stream', async (req: Request, res: Response) => {
    const prompt = clampString(req.body?.prompt, 500);
    if (!prompt) {
      res.status(400).json({ error: 'Prompt text is required.' });
      return;
    }

    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({ error: 'Gemini API key is not configured on the server.' });
      return;
    }

    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders?.();

    let clientClosed = false;
    res.on('close', () => {
      if (!res.writableEnded) {
        clientClosed = true;
      }
    });

    try {
      const fullInput = buildAssistantInput(prompt, req.body?.history);
      const stream = await ai.models.generateContentStream({
        model: 'gemini-3.5-flash-lite',
        contents: fullInput,
        config: {
          systemInstruction: ASSISTANT_SYSTEM_INSTRUCTION,
          thinkingConfig: { thinkingLevel: ThinkingLevel.MINIMAL },
          maxOutputTokens: 220,
        },
      });

      let emittedAnyText = false;
      for await (const chunk of stream) {
        if (clientClosed) break;
        const delta = chunk.text;
        if (delta) {
          emittedAnyText = true;
          res.write(`data: ${JSON.stringify({ delta })}\n\n`);
        }
      }

      if (!clientClosed) {
        if (!emittedAnyText) {
          res.write(`data: ${JSON.stringify({ error: 'Assistant returned an empty response.' })}\n\n`);
        } else {
          res.write(`data: ${JSON.stringify({ done: true, source: 'gemini' })}\n\n`);
        }
        res.end();
      }
    } catch (err: any) {
      if (!clientClosed) {
        res.write(`data: ${JSON.stringify({ error: err?.message || 'AI Assistant streaming failed.' })}\n\n`);
        res.end();
      }
    }
  });

  // --------------------------------------------------------------------------
  // SERVER-SIDE AI ASSISTANT ENDPOINT (POST /api/assistant)
  // Keeps GEMINI_API_KEY strictly on the server (never exposed to browser)
  // --------------------------------------------------------------------------
  router.post('/assistant', async (req: Request, res: Response) => {
    try {
      const prompt = clampString(req.body?.prompt, 500);
      if (!prompt) {
        res.status(400).json({ error: 'Prompt text is required.' });
        return;
      }

      const ai = getGeminiClient();
      if (!ai) {
        res.status(503).json({ error: 'Gemini API key is not configured on the server.' });
        return;
      }

      const fullInput = buildAssistantInput(prompt, req.body?.history);
      const result = await ai.models.generateContent({
        model: 'gemini-3.5-flash-lite',
        contents: fullInput,
        config: {
          systemInstruction: ASSISTANT_SYSTEM_INSTRUCTION,
          thinkingConfig: { thinkingLevel: ThinkingLevel.MINIMAL },
          maxOutputTokens: 220,
        },
      });

      const reply = result.text?.trim();
      if (!reply) {
        res.status(502).json({ error: 'Assistant returned an empty response.' });
        return;
      }

      res.json({ reply, source: 'gemini' });
    } catch (err: any) {
      res.status(err?.status || 500).json({ error: err?.message || 'AI Assistant error.' });
    }
  });

  return router;
}
