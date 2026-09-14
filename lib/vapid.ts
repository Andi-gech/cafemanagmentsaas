// CaféOS VAPID Key Management for Web Push Notifications

const FALLBACK_PUBLIC_KEY =
  "BAsyo_40CZGWqy6x1appVjYUMZtZQ-A41XqY8GfdN7P3CJE6aVmTl5gEsiGfk3M5sufymqz3hP3GvCyquCIrPKk";

const FALLBACK_PRIVATE_KEY =
  "jvx6wE1JGEbn2H95WvVCTFHamWfRWsA_gOdTsXM-ssc";

const FALLBACK_SUBJECT =
  "mailto:admin@cafemanagmentsaas.vercel.app";

export function getVapidPublicKey(): string {
  const key = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY?.trim();
  return key || FALLBACK_PUBLIC_KEY;
}

export function getVapidPrivateKey(): string {
  const key = process.env.VAPID_PRIVATE_KEY?.trim();
  return key || FALLBACK_PRIVATE_KEY;
}

export function getVapidSubject(): string {
  const subject = process.env.VAPID_SUBJECT?.trim();
  return subject || FALLBACK_SUBJECT;
}
