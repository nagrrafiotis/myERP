const key = (s) => (s || "").replace(/\s+/g, " ").trim().toLocaleLowerCase("el");

// The name exactly as it is in Payment Sources, or "" when it is not there.
export function matchPaymentSource(name, sources) {
  const k = key(name);
  return (k && sources.find((s) => key(s.name) === k)?.name) || "";
}
