/* eslint-disable @typescript-eslint/no-explicit-any */
// The engine is config-driven, so Prisma delegates are looked up by model name. This is the ONE place that loosens typing;
// all values reaching it come from Zod-validated data and registry-defined column names (no string-built queries anywhere).
import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";

export type Client = Prisma.TransactionClient | typeof db;
export type Delegate = {
  findMany(a?: any): Promise<any[]>; findUnique(a: any): Promise<any>; findFirst(a: any): Promise<any>; count(a?: any): Promise<number>;
  create(a: any): Promise<any>; update(a: any): Promise<any>; delete(a: any): Promise<any>;
  deleteMany(a?: any): Promise<any>; createMany(a: any): Promise<any>;
};
const raw = (c: Client, model: string): Delegate => (c as unknown as Record<string, Delegate>)[model];

// Foreign-key check. PostgreSQL rejected a link to a row that does not exist (error P2003, which the engine turns into
// "A linked item no longer exists"); MongoDB has no foreign keys. Before every engine write, each foreign-key value in the data is
// looked up through the SAME client (so it sees rows created earlier in the same transaction) and a missing one raises P2003.
const MODELS = new Map(Prisma.dmmf.datamodel.models.map((m) => [m.name, m]));
const lower = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);

async function assertForeignKeys(c: Client, model: string, rows: Record<string, unknown>[]): Promise<void> {
  const m = MODELS.get(model.charAt(0).toUpperCase() + model.slice(1));
  if (!m) return;
  for (const rel of m.fields) {
    const from = rel.relationFromFields as string[] | undefined;
    const to = rel.relationToFields as string[] | undefined;
    if (rel.kind !== "object" || from?.length !== 1 || to?.length !== 1) continue;
    const values = [...new Set(rows.map((r) => r[from[0]]).filter((v): v is string => typeof v === "string"))];
    if (!values.length) continue;
    const found = await raw(c, lower(rel.type)).count({ where: { [to[0]]: { in: values } } });
    if (found < values.length) {
      throw new Prisma.PrismaClientKnownRequestError(`Foreign key constraint violated on the field: \`${from[0]}\``, {
        code: "P2003", clientVersion: Prisma.prismaVersion.client, meta: { field_name: `${model}_${from[0]}_fkey (index)` },
      });
    }
  }
}

export const delegate = (c: Client, model: string): Delegate => {
  const d = raw(c, model);
  return {
    findMany: (a) => d.findMany(a), findUnique: (a) => d.findUnique(a), findFirst: (a) => d.findFirst(a), count: (a) => d.count(a),
    delete: (a) => d.delete(a), deleteMany: (a) => d.deleteMany(a),
    create: async (a) => { await assertForeignKeys(c, model, [a.data]); return d.create(a); },
    update: async (a) => { await assertForeignKeys(c, model, [a.data]); return d.update(a); },
    createMany: async (a) => { await assertForeignKeys(c, model, Array.isArray(a.data) ? a.data : [a.data]); return d.createMany(a); },
  };
};
