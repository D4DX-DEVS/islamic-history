export function FormError({ children }: { children?: React.ReactNode }) {
  if (!children) return null;
  return <p role="alert" className="rounded-xl bg-[#F8E1DD] p-3 text-sm font-semibold text-[color:var(--danger)]">{children}</p>;
}

export function FormNote({ children }: { children?: React.ReactNode }) {
  if (!children) return null;
  return <p role="status" className="rounded-xl bg-[#DCE6F5] p-3 text-sm font-semibold text-[#1F3F73]">{children}</p>;
}
