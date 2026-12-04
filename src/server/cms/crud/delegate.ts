/* eslint-disable @typescript-eslint/no-explicit-any */
// The engine is config-driven, so Prisma delegates are looked up by model name. This is the ONE place that loosens typing;
// all values reaching it come from Zod-validated data and registry-defined column names (no string-built SQL anywhere).
import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";

export type Client = Prisma.TransactionClient | typeof db;
export type Delegate = {
  findMany(a?: any): Promise<any[]>; findUnique(a: any): Promise<any>; findFirst(a: any): Promise<any>; count(a?: any): Promise<number>;
  create(a: any): Promise<any>; update(a: any): Promise<any>; delete(a: any): Promise<any>;
  deleteMany(a?: any): Promise<any>; createMany(a: any): Promise<any>;
};
export const delegate = (c: Client, model: string): Delegate => (c as unknown as Record<string, Delegate>)[model];
