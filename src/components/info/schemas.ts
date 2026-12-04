import { z } from "zod";
import type { AccountStrings } from "@/i18n/strings-account";

type V = AccountStrings["validation"];

export const makeContactSchema = (v: V) =>
  z.object({
    name: z.string().trim().min(2, v.name).max(60, v.name),
    email: z.string().min(1, v.required).email(v.email),
    message: z.string().trim().min(10, v.message).max(2000, v.message),
  });

export const DONATION_PRESETS = [100, 250, 500, 1000] as const;

export const makeDonateSchema = (v: V) =>
  z.object({
    amount: z.coerce.number({ message: v.amountInt }).int(v.amountInt).min(10, v.amountMin).max(100000, v.amountMax),
    monthly: z.boolean(),
    email: z.string().trim().refine((s) => s === "" || z.string().email().safeParse(s).success, v.email),
  });
