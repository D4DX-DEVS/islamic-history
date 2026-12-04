"use client";

// Last-resort boundary (errors in the root layout). Must render its own <html>/<body>; no app components or fonts are guaranteed.
export default function GlobalError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <html lang="ml">
      <body style={{ margin: 0, background: "#FDF3DF", color: "#2A1A10", fontFamily: "system-ui, sans-serif" }}>
        <div role="alert" style={{ maxWidth: 560, margin: "0 auto", padding: "96px 20px", textAlign: "center" }}>
          <h1 style={{ color: "#3A2214" }}>എന്തോ പിഴവ് സംഭവിച്ചു · Something went wrong</h1>
          <p>ക്ഷമിക്കുക, സൈറ്റ് ഇപ്പോൾ ലോഡ് ചെയ്യാൻ കഴിയുന്നില്ല. · The site could not load. Please try again.</p>
          <button type="button" onClick={reset} style={{ minHeight: 48, padding: "0 20px", borderRadius: 12, border: 0, background: "#3A2214", color: "#FDF3DF", fontWeight: 700, cursor: "pointer" }}>
            Try again
          </button>
        </div>
      </body>
    </html>
  );
}
