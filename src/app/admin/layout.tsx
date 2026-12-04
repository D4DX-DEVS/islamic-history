import type { Metadata } from "next";

export const metadata: Metadata = { title: "CMS", robots: { index: false, follow: false } };

// Pass-through: the guarded shell lives in (cms)/layout.tsx; /admin/login stays outside it.
export default async function AdminRootLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
