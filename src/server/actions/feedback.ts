"use server";
import { headers } from "next/headers";
import { clientIp } from "../client-ip";
import { createFeedback, type FeedbackResult } from "../feedback";

export async function submitFeedback(raw: unknown): Promise<FeedbackResult> {
  const h = await headers();
  const ip = clientIp(h);
  return createFeedback(raw, { ip }); // userId is attached once Auth.js sessions exist (Step 6)
}
