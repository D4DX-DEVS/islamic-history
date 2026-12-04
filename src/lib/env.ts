import { z } from "zod";
// Validates server env at first import. Optional integrations may be empty ("not configured").
const schema = z.object({
  DATABASE_URL: z.string().url(),
  SESSION_SECRET: z.string().min(32, "SESSION_SECRET must be at least 32 chars"),
  APP_URL: z.string().url().default("http://localhost:3000"),
});
export const env = schema.parse(process.env);
export const integrations = {
  google: !!process.env.GOOGLE_CLIENT_ID && !!process.env.GOOGLE_CLIENT_SECRET,
  apple: !!process.env.APPLE_CLIENT_ID && !!process.env.APPLE_PRIVATE_KEY,
  sms: !!process.env.SMS_API_KEY,
  s3: !!process.env.S3_BUCKET,
  smtp: !!process.env.SMTP_HOST,
  push: !!process.env.VAPID_PRIVATE_KEY,
  payments: !!process.env.RAZORPAY_KEY_ID,
};
