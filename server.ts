import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express, { type NextFunction, type Request, type Response } from 'express';
import { GoogleGenAI, Type } from '@google/genai';
import { getApp, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth, type DecodedIdToken } from 'firebase-admin/auth';
import { z } from 'zod';

const PORT = 3000;
const PRIVILEGED_ADMIN_EMAIL = (process.env.ADMIN_EMAIL || 'neuroavi67@gmail.com').toLowerCase();

const firebaseConfigPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
const firebaseConfig = JSON.parse(fs.readFileSync(firebaseConfigPath, 'utf8')) as {
  projectId: string;
};

const adminApp = getApps().length
  ? getApp()
  : initializeApp({ projectId: firebaseConfig.projectId });
const adminAuth = getAuth(adminApp);

// In-memory rate limiter & payment verification idempotency store
const rateBucket = new Map<string, { count: number; resetAt: number }>();
const verifiedPaymentIds = new Set<string>();
const ephemeralSandboxSecret = crypto.randomBytes(32).toString('hex');

function rateLimit(maxRequests: number, windowMs: number) {
  return (req: Request, res: Response, next: NextFunction) => {
    const key = `${req.ip || 'unknown'}:${req.path}`;
    const now = Date.now();
    const entry = rateBucket.get(key);
    if (!entry || now > entry.resetAt) {
      rateBucket.set(key, { count: 1, resetAt: now + windowMs });
      return next();
    }
    if (entry.count >= maxRequests) {
      return res.status(429).json({ error: 'Too many requests. Please wait a moment and try again.' });
    }
    entry.count += 1;
    return next();
  };
}

async function verifyBearerUser(req: Request): Promise<DecodedIdToken | null> {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
  const token = authHeader.slice(7).trim();
  if (!token) return null;
  try {
    return await adminAuth.verifyIdToken(token);
  } catch {
    return null;
  }
}

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured in the server environment.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function verifyHmacHex(payload: string, secret: string, providedHex: string): boolean {
  const expected = crypto.createHmac('sha256', secret).update(payload).digest('hex');
  const a = Buffer.from(expected, 'utf8');
  const b = Buffer.from(providedHex, 'utf8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

const aiStudioSchema = z.object({
  imageBase64: z.string().min(20).max(8_000_000),
  mimeType: z.enum(['image/jpeg', 'image/png', 'image/webp']),
  fabricNotes: z.string().max(400).optional().default(''),
  brandTone: z.string().max(120).optional().default('Minimalist luxury Indian-contemporary editorial'),
});

const createOrderSchema = z.object({
  amountInr: z.number().int().positive().max(10_000_000),
  receipt: z.string().min(3).max(64),
});

const verifyPaymentSchema = z.object({
  razorpayOrderId: z.string().min(3).max(128),
  razorpayPaymentId: z.string().min(3).max(128),
  razorpaySignature: z.string().min(10).max(256),
  mode: z.enum(['live', 'test_simulation']).optional().default('live'),
});

const emailNotificationSchema = z.object({
  recipientEmail: z.string().email().max(200),
  subject: z.string().min(2).max(200),
  body: z.string().min(2).max(2000),
});

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);

  // Webhook raw body route first so signature matches exact bytes
  app.post(
    '/api/webhooks/razorpay',
    express.raw({ type: 'application/json' }),
    (req: Request, res: Response) => {
      const secret = process.env.RAZORPAY_WEBHOOK_SECRET;
      if (!secret) {
        return res.status(503).json({ error: 'Razorpay webhook secret not configured.' });
      }
      const signature = req.header('x-razorpay-signature') || '';
      const rawBody = Buffer.isBuffer(req.body) ? req.body.toString('utf8') : JSON.stringify(req.body);
      if (!verifyHmacHex(rawBody, secret, signature)) {
        return res.status(401).json({ error: 'Invalid webhook signature.' });
      }
      return res.json({ received: true });
    }
  );

  app.use(express.json({ limit: '10mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({
      ok: true,
      razorpayConfigured: Boolean(process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET),
      resendConfigured: Boolean(process.env.RESEND_API_KEY),
    });
  });

  // Protected AI Product Studio endpoint
  app.post(
    '/api/ai/product-studio',
    rateLimit(15, 60_000),
    async (req: Request, res: Response) => {
      try {
        const decoded = await verifyBearerUser(req);
        if (!decoded || !decoded.email_verified) {
          return res.status(401).json({ error: 'Authenticated verified session required.' });
        }

        const isAdmin = decoded.email?.toLowerCase() === PRIVILEGED_ADMIN_EMAIL;
        const staffAuthorized = req.header('x-businessos-staff-authorized') === 'true';
        if (!isAdmin && !staffAuthorized) {
          return res.status(403).json({ error: 'Only Admin or authorized merchandising staff may run AI Product Studio.' });
        }

        const parsed = aiStudioSchema.safeParse(req.body);
        if (!parsed.success) {
          return res.status(400).json({ error: 'Invalid product image payload.', details: parsed.error.flatten() });
        }

        const ai = getGeminiClient();
        const prompt = [
          'You are a senior fashion merchandiser and luxury editorial copywriter for Vastra Atelier.',
          'Analyze the attached garment photograph and the verified atelier notes below.',
          'CRITICAL RULE: Do NOT invent factual specifications (exact GSM, exact thread count, origin city, wash temperature) unless directly visible in the garment or explicitly stated in the verified notes.',
          `Verified atelier notes: "${parsed.data.fabricNotes || 'None provided'}".`,
          `Brand tone: "${parsed.data.brandTone}".`,
          'Return structured JSON matching the schema with: concise title, 1-sentence shortDescription, refined editorial description, seoTitle (max 60 chars), seoDescription (max 155 chars), 4-7 tags, suggestedCategory (one of: Silk & Tunics, Tailored Outerwear, Handloom Trousers, Stoles & Cashmere), short promotionalCopy, and accessible imageAltText.',
        ].join(' ');

        const response = await ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: {
            parts: [
              {
                inlineData: {
                  mimeType: parsed.data.mimeType,
                  data: parsed.data.imageBase64,
                },
              },
              { text: prompt },
            ],
          },
          config: {
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                title: { type: Type.STRING },
                shortDescription: { type: Type.STRING },
                description: { type: Type.STRING },
                seoTitle: { type: Type.STRING },
                seoDescription: { type: Type.STRING },
                tags: { type: Type.ARRAY, items: { type: Type.STRING } },
                suggestedCategory: { type: Type.STRING },
                promotionalCopy: { type: Type.STRING },
                imageAltText: { type: Type.STRING },
              },
              required: [
                'title',
                'shortDescription',
                'description',
                'seoTitle',
                'seoDescription',
                'tags',
                'suggestedCategory',
                'promotionalCopy',
                'imageAltText',
              ],
            },
          },
        });

        const text = (response.text || '{}').trim();
        const generated = JSON.parse(text);
        return res.json({ result: generated, draftOnly: true });
      } catch (err) {
        const message = err instanceof Error ? err.message : 'AI generation failed';
        console.error('AI Product Studio error:', message);
        return res.status(500).json({ error: message });
      }
    }
  );

  // Razorpay Order Creation
  app.post(
    '/api/payments/razorpay/create-order',
    rateLimit(20, 60_000),
    async (req: Request, res: Response) => {
      try {
        const decoded = await verifyBearerUser(req);
        if (!decoded) {
          return res.status(401).json({ error: 'Please sign in before initiating payment.' });
        }

        const parsed = createOrderSchema.safeParse(req.body);
        if (!parsed.success) {
          return res.status(400).json({ error: 'Invalid payment order request.' });
        }

        const keyId = process.env.RAZORPAY_KEY_ID;
        const keySecret = process.env.RAZORPAY_KEY_SECRET;

        if (keyId && keySecret) {
          const authBasic = Buffer.from(`${keyId}:${keySecret}`).toString('base64');
          const rzpRes = await fetch('https://api.razorpay.com/v1/orders', {
            method: 'POST',
            headers: {
              Authorization: `Basic ${authBasic}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              amount: parsed.data.amountInr * 100,
              currency: 'INR',
              receipt: parsed.data.receipt,
            }),
          });
          if (!rzpRes.ok) {
            const errText = await rzpRes.text();
            return res.status(502).json({ error: `Razorpay order creation failed: ${errText}` });
          }
          const rzpData = (await rzpRes.json()) as { id: string; amount: number; currency: string };
          return res.json({
            mode: 'live',
            keyId,
            razorpayOrderId: rzpData.id,
            amountPaise: rzpData.amount,
            currency: rzpData.currency,
          });
        }

        // Sandbox simulation mode when RAZORPAY_KEY_ID/SECRET are not configured
        const simOrderId = `order_sim_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`;
        const simPaymentId = `pay_sim_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`;
        const simSignature = crypto
          .createHmac('sha256', ephemeralSandboxSecret)
          .update(`${simOrderId}|${simPaymentId}`)
          .digest('hex');

        return res.json({
          mode: 'test_simulation',
          razorpayOrderId: simOrderId,
          amountPaise: parsed.data.amountInr * 100,
          currency: 'INR',
          simulationToken: {
            razorpayPaymentId: simPaymentId,
            razorpaySignature: simSignature,
          },
        });
      } catch (err) {
        return res.status(500).json({ error: err instanceof Error ? err.message : 'Payment setup error' });
      }
    }
  );

  // Server-side Razorpay Payment Signature Verification + Idempotency
  app.post(
    '/api/payments/razorpay/verify',
    rateLimit(20, 60_000),
    async (req: Request, res: Response) => {
      try {
        const decoded = await verifyBearerUser(req);
        if (!decoded) {
          return res.status(401).json({ error: 'Authentication required to verify payment.' });
        }

        const parsed = verifyPaymentSchema.safeParse(req.body);
        if (!parsed.success) {
          return res.status(400).json({ error: 'Invalid payment verification payload.' });
        }

        if (verifiedPaymentIds.has(parsed.data.razorpayPaymentId)) {
          return res.status(409).json({ error: 'Payment has already been verified and processed.' });
        }

        const secret =
          parsed.data.mode === 'live' && process.env.RAZORPAY_KEY_SECRET
            ? process.env.RAZORPAY_KEY_SECRET
            : ephemeralSandboxSecret;

        const payload = `${parsed.data.razorpayOrderId}|${parsed.data.razorpayPaymentId}`;
        const valid = verifyHmacHex(payload, secret, parsed.data.razorpaySignature);

        if (!valid) {
          return res.status(400).json({ verified: false, error: 'Signature verification failed.' });
        }

        verifiedPaymentIds.add(parsed.data.razorpayPaymentId);
        return res.json({ verified: true, paymentId: parsed.data.razorpayPaymentId });
      } catch (err) {
        return res.status(500).json({ error: err instanceof Error ? err.message : 'Verification error' });
      }
    }
  );

  // Transactional Email Notification (Resend REST API when configured)
  app.post(
    '/api/notifications/email',
    rateLimit(20, 60_000),
    async (req: Request, res: Response) => {
      try {
        const decoded = await verifyBearerUser(req);
        if (!decoded) {
          return res.status(401).json({ error: 'Authentication required.' });
        }

        const parsed = emailNotificationSchema.safeParse(req.body);
        if (!parsed.success) {
          return res.status(400).json({ error: 'Invalid email notification payload.' });
        }

        const resendKey = process.env.RESEND_API_KEY;
        const fromEmail = process.env.RESEND_FROM_EMAIL || 'Vastra Atelier <onboarding@resend.dev>';

        if (resendKey) {
          const r = await fetch('https://api.resend.com/emails', {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${resendKey}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              from: fromEmail,
              to: [parsed.data.recipientEmail],
              subject: parsed.data.subject,
              text: parsed.data.body,
            }),
          });
          if (!r.ok) {
            return res.json({ deliveryStatus: 'failed' });
          }
          return res.json({ deliveryStatus: 'sent' });
        }

        return res.json({ deliveryStatus: 'queued_sandbox' });
      } catch {
        return res.json({ deliveryStatus: 'failed' });
      }
    }
  );

  // Vite dev middleware or production static assets
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`BUSINESSOS server listening on http://0.0.0.0:${PORT}`);
  });
}

void startServer();
