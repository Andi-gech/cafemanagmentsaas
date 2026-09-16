import crypto from "crypto";

const SIGNING_SECRET =
  process.env.REVIEW_SIGNING_SECRET ||
  process.env.BETTER_AUTH_SECRET ||
  "cafeos-super-secret-review-signature-key-2026";

// In-memory set for single-use nonce consumption (with auto-eviction after 20 mins)
const usedNonces = new Map<string, number>();

function cleanupOldNonces() {
  const cutoff = Date.now() - 20 * 60 * 1000;
  for (const [nonce, timestamp] of usedNonces.entries()) {
    if (timestamp < cutoff) {
      usedNonces.delete(nonce);
    }
  }
}

export interface ReviewChallengePayload {
  nonce: string;
  timestamp: number;
  slug: string;
  clientIp: string;
}

export interface VerificationResult {
  valid: boolean;
  error?: string;
  botScorePenalty: number;
}

/**
 * Computes an HMAC-SHA256 signature for challenge payloads
 */
function createHmac(data: string): string {
  return crypto.createHmac("sha256", SIGNING_SECRET).update(data).digest("hex");
}

/**
 * Issues a cryptographically signed challenge token for a dining session.
 */
export function generateReviewChallenge(slug: string, clientIp: string): {
  challengeToken: string;
  timestamp: number;
  nonce: string;
} {
  cleanupOldNonces();

  const nonce = crypto.randomUUID();
  const timestamp = Date.now();
  const payloadStr = `${nonce}:${timestamp}:${slug.toLowerCase()}:${clientIp}`;
  const hmac = createHmac(payloadStr);

  // Challenge token format: base64(payloadStr):hmac
  const tokenPayload = Buffer.from(payloadStr).toString("base64url");
  const challengeToken = `${tokenPayload}.${hmac}`;

  return {
    challengeToken,
    timestamp,
    nonce,
  };
}

/**
 * Verifies a customer review's digital signature, challenge freshness,
 * single-use nonce, and client device fingerprint.
 */
export function verifyReviewSubmission(params: {
  challengeToken: string;
  deviceFingerprint: string;
  digitalSignature: string;
  rating: number;
  slug: string;
  clientIp: string;
  botScore?: number;
}): VerificationResult {
  const {
    challengeToken,
    deviceFingerprint,
    digitalSignature,
    rating,
    slug,
    clientIp,
    botScore = 0,
  } = params;

  if (!challengeToken || !deviceFingerprint || !digitalSignature) {
    return { valid: false, error: "Missing cryptographic challenge or digital signature", botScorePenalty: 1.0 };
  }

  // 1. Unpack challenge token
  const parts = challengeToken.split(".");
  if (parts.length !== 2) {
    return { valid: false, error: "Malformed challenge token structure", botScorePenalty: 1.0 };
  }

  const [encodedPayload, receivedHmac] = parts;
  let decodedStr = "";
  try {
    decodedStr = Buffer.from(encodedPayload, "base64url").toString("utf-8");
  } catch {
    return { valid: false, error: "Invalid challenge token encoding", botScorePenalty: 1.0 };
  }

  // 2. Validate token HMAC signature
  const expectedHmac = createHmac(decodedStr);
  const hmacValid = crypto.timingSafeEqual(
    Buffer.from(receivedHmac),
    Buffer.from(expectedHmac)
  );

  if (!hmacValid) {
    return { valid: false, error: "Digital challenge signature verification failed", botScorePenalty: 1.0 };
  }

  const [nonce, timestampStr, tokenSlug, tokenIp] = decodedStr.split(":");
  const timestamp = parseInt(timestampStr, 10);

  if (!nonce || isNaN(timestamp) || !tokenSlug) {
    return { valid: false, error: "Corrupted challenge token contents", botScorePenalty: 0.9 };
  }

  // 3. Slug binding check
  if (tokenSlug !== slug.toLowerCase()) {
    return { valid: false, error: "Challenge token was issued for a different restaurant", botScorePenalty: 0.8 };
  }

  // 4. Replay Attack Prevention (Nonce consumption)
  if (usedNonces.has(nonce)) {
    return { valid: false, error: "Review submission challenge was already consumed (replay detected)", botScorePenalty: 1.0 };
  }
  usedNonces.set(nonce, Date.now());

  // 5. Time window validation:
  // - Minimum 2.5s to ensure a human actually selected stars and reviewed
  // - Maximum 15 minutes before the challenge expires
  const now = Date.now();
  const elapsedMs = now - timestamp;

  if (elapsedMs < 2500) {
    return {
      valid: false,
      error: "Automated submission detected: form submitted in under 2.5 seconds.",
      botScorePenalty: 0.9,
    };
  }

  if (elapsedMs > 15 * 60 * 1000) {
    return {
      valid: false,
      error: "Review session timed out. Please refresh the review form.",
      botScorePenalty: 0.2,
    };
  }

  // 6. Verify client digital signature match
  // Format: sha256(challengeToken:deviceFingerprint:rating:timestamp)
  const signatureInput = `${challengeToken}:${deviceFingerprint}:${rating}:${timestamp}`;
  const expectedClientSignature = crypto
    .createHash("sha256")
    .update(signatureInput)
    .digest("hex");

  if (digitalSignature.toLowerCase() !== expectedClientSignature.toLowerCase()) {
    return {
      valid: false,
      error: "Client device signature does not match payload digest",
      botScorePenalty: 0.95,
    };
  }

  // 7. Check reported bot score penalty
  let additionalPenalty = 0;
  if (botScore >= 0.7) {
    additionalPenalty = 0.5;
  }

  return {
    valid: true,
    botScorePenalty: additionalPenalty,
  };
}

/**
 * Computes the client digital signature matching the server verification algorithm.
 * Exported for browser use or testing.
 */
export function computeReviewClientSignature(
  challengeToken: string,
  deviceFingerprint: string,
  rating: number,
  timestamp: number
): string {
  const signatureInput = `${challengeToken}:${deviceFingerprint}:${rating}:${timestamp}`;
  return crypto.createHash("sha256").update(signatureInput).digest("hex");
}
