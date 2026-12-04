import "server-only";

export class SmsNotConfiguredError extends Error {}

/**
 * SMS delivery for phone OTP. No gateway is integrated yet: provider choice (MSG91 / Twilio / ...) and credentials are an open decision
 * (docs/INTEGRATIONS.md). Behaviour:
 *  - development, no SMS_API_KEY  -> the code is printed to the SERVER log only (never returned to the browser).
 *  - production, no gateway       -> throws SmsNotConfiguredError, so OTP sign-in reports "not configured" instead of faking delivery.
 *  - SMS_API_KEY set              -> plug the chosen provider in here.
 */
export async function sendSms(phone: string, _text: string, devCode: string): Promise<"sent" | "dev-log"> {
  void _text;
  if (process.env.SMS_API_KEY && process.env.SMS_PROVIDER) {
    throw new SmsNotConfiguredError(`SMS provider "${process.env.SMS_PROVIDER}" is configured but its adapter is not implemented yet`);
  }
  if (process.env.NODE_ENV !== "production") {
    console.log(`[DEV OTP] ${phone}: ${devCode}`);
    return "dev-log";
  }
  throw new SmsNotConfiguredError("No SMS gateway configured");
}
