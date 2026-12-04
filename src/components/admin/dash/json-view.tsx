/** Collapsed, pretty-printed JSON. Rendered as text only (React escapes it). */
export function JsonView({ value }: { value: unknown }) {
  if (value === null || value === undefined) return <span className="text-brown-600">-</span>;
  const text = JSON.stringify(value, null, 2);
  return (
    <details>
      <summary className="min-h-11 cursor-pointer py-2 text-sm font-semibold text-brown-500">View detail</summary>
      <pre className="max-h-72 overflow-auto rounded-lg bg-cream-100 p-3 text-xs leading-relaxed">{text}</pre>
    </details>
  );
}
