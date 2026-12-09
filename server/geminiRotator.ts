import process from 'node:process';
import { GoogleGenAI } from '@google/genai';

export interface KeySlotEntry {
  slotIndex: number;
  apiKey: string;
}

export interface RotationResult<T> {
  data: T;
  keySlot: number;
  attempts: number;
}

export class AllGeminiKeysFailedError extends Error {
  public readonly attempts: number;
  public readonly allRateLimited: boolean;
  public readonly allOverloaded: boolean;
  public readonly lastStatusCode: number;

  constructor(
    message: string,
    attempts: number,
    allRateLimited: boolean,
    lastStatusCode: number,
    allOverloaded = false
  ) {
    super(message);
    this.name = 'AllGeminiKeysFailedError';
    this.attempts = attempts;
    this.allRateLimited = allRateLimited;
    this.allOverloaded = allOverloaded;
    this.lastStatusCode = lastStatusCode;
  }
}

let roundRobinCursor = 0;
let requestCounter = 0;

export function loadConfiguredKeyEntries(): KeySlotEntry[] {
  const entries: KeySlotEntry[] = [];
  for (let slot = 1; slot <= 5; slot++) {
    const val = process.env[`GEMINI_API_KEY_${slot}`];
    if (typeof val === 'string' && val.trim().length > 0) {
      entries.push({ slotIndex: slot, apiKey: val.trim() });
    }
  }

  if (entries.length === 0) {
    const singleFallback = process.env.GEMINI_API_KEY;
    if (typeof singleFallback === 'string' && singleFallback.trim().length > 0) {
      entries.push({ slotIndex: 1, apiKey: singleFallback.trim() });
    }
  }

  return entries;
}

export function getConfiguredKeySlots(): number[] {
  return loadConfiguredKeyEntries().map((entry) => entry.slotIndex);
}

function sanitizeErrorSummary(err: unknown): {
  statusCode: number;
  isRateLimit: boolean;
  reason: string;
} {
  let statusCode = 502;
  let rawMessage = 'Upstream API error';

  if (typeof err === 'object' && err !== null) {
    const rec = err as { status?: unknown; code?: unknown; message?: unknown };
    if (typeof rec.status === 'number') {
      statusCode = rec.status;
    } else if (typeof rec.code === 'number') {
      statusCode = rec.code;
    }
    if (typeof rec.message === 'string') {
      rawMessage = rec.message;
    }
  } else if (err instanceof Error) {
    rawMessage = err.message;
  }

  const lower = rawMessage.toLowerCase();
  const isRateLimit =
    statusCode === 429 ||
    lower.includes('429') ||
    lower.includes('resource_exhausted') ||
    lower.includes('rate limit') ||
    lower.includes('quota');

  if (isRateLimit) {
    statusCode = 429;
  } else if (
    statusCode === 503 ||
    lower.includes('503') ||
    lower.includes('unavailable') ||
    lower.includes('high demand') ||
    lower.includes('overloaded')
  ) {
    statusCode = 503;
  } else if (statusCode === 504 || lower.includes('timeout')) {
    statusCode = 504;
  } else if (statusCode === 500 || lower.includes('internal')) {
    statusCode = 500;
  } else if (lower.includes('403') || lower.includes('permission_denied')) {
    statusCode = 403;
  } else if (lower.includes('401') || lower.includes('unauthenticated')) {
    statusCode = 401;
  } else if (lower.includes('400') || lower.includes('api_key_invalid')) {
    statusCode = 400;
  }

  // Never log raw error messages that might echo request/key fragments
  const reason = isRateLimit
    ? 'rate_limited_429'
    : statusCode === 503
    ? 'model_unavailable_503'
    : statusCode === 504
    ? 'upstream_timeout_504'
    : statusCode === 401 || statusCode === 403
    ? `auth_error_${statusCode}`
    : statusCode === 400
    ? 'bad_request_400'
    : `upstream_error_${statusCode}`;

  return { statusCode, isRateLimit, reason };
}

export async function executeWithKeyRotation<T>(
  operation: (ai: GoogleGenAI, keySlot: number) => Promise<T>
): Promise<RotationResult<T>> {
  const entries = loadConfiguredKeyEntries();
  if (entries.length === 0) {
    throw new AllGeminiKeysFailedError(
      'No server-side Gemini API keys are configured in environment variables.',
      0,
      false,
      503
    );
  }

  requestCounter += 1;
  const reqId = requestCounter;
  const startPos = roundRobinCursor % entries.length;
  // Advance pointer immediately so consecutive requests distribute round-robin
  roundRobinCursor = (startPos + 1) % entries.length;

  let rateLimitFailures = 0;
  let overloadFailures = 0;
  let lastStatusCode = 502;

  for (let offset = 0; offset < entries.length; offset++) {
    const pos = (startPos + offset) % entries.length;
    const entry = entries[pos];

    console.info(
      `[GeminiRotator] Req #${reqId} attempt ${offset + 1}/${entries.length}: using key index #${entry.slotIndex}`
    );

    try {
      const ai = new GoogleGenAI({
        apiKey: entry.apiKey,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          },
        },
      });

      const TIMEOUT_MS = 38_000;
      const data = await new Promise<T>((resolve, reject) => {
        let settled = false;
        const timer = setTimeout(() => {
          if (!settled) {
            settled = true;
            const timeoutErr = new Error('Upstream request timeout');
            (timeoutErr as Error & { status?: number }).status = 504;
            reject(timeoutErr);
          }
        }, TIMEOUT_MS);

        operation(ai, entry.slotIndex).then(
          (val) => {
            if (!settled) {
              settled = true;
              clearTimeout(timer);
              resolve(val);
            }
          },
          (opErr) => {
            if (!settled) {
              settled = true;
              clearTimeout(timer);
              reject(opErr);
            }
          }
        );
      });

      if (offset > 0) {
        // Keep subsequent request rotating smoothly after the key that succeeded
        roundRobinCursor = (pos + 1) % entries.length;
      }

      console.info(
        `[GeminiRotator] Req #${reqId} succeeded on key index #${entry.slotIndex}`
      );

      return {
        data,
        keySlot: entry.slotIndex,
        attempts: offset + 1,
      };
    } catch (err) {
      const summary = sanitizeErrorSummary(err);
      lastStatusCode = summary.statusCode;
      if (summary.isRateLimit) {
        rateLimitFailures += 1;
      }
      if (summary.statusCode === 503 || summary.statusCode === 504 || summary.statusCode === 500) {
        overloadFailures += 1;
      }
      console.warn(
        `[GeminiRotator] Req #${reqId} key index #${entry.slotIndex} failed (${summary.reason})`
      );
    }
  }

  console.error(
    `[GeminiRotator] Req #${reqId} failed across all ${entries.length} configured keys.`
  );

  throw new AllGeminiKeysFailedError(
    `All ${entries.length} configured API keys failed.`,
    entries.length,
    rateLimitFailures === entries.length,
    lastStatusCode,
    overloadFailures === entries.length
  );
}
