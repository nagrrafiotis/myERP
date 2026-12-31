import React, { useState } from "react";
import { supabase } from "@/api/supabaseClient";
import AuthLayout from "@/components/AuthLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Building2 } from "lucide-react";

const MESSAGES = {
  invalid_credentials: "Λάθος email ή κωδικός.",
  email_not_confirmed: "Άνοιξε πρώτα το email που σου στείλαμε και πάτα τον σύνδεσμο.",
  weak_password: "Ο κωδικός είναι πολύ απλός. Βάλε τουλάχιστον 10 χαρακτήρες.",
  over_email_send_rate_limit: "Στάλθηκαν πολλά email. Δοκίμασε ξανά σε μία ώρα.",
};

export default function Login({ recovery, onRecovered }) {
  const [mode, setMode] = useState(recovery ? "newPassword" : "signIn");
  const [form, setForm] = useState({ name: "", email: "", password: "" });
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const go = (m) => { setMode(m); setError(""); setInfo(""); };

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true); setError(""); setInfo("");
    const { email, password, name } = form;
    const back = { redirectTo: window.location.origin, emailRedirectTo: window.location.origin };
    const actions = {
      signIn: () => supabase.auth.signInWithPassword({ email, password }),
      signUp: () => supabase.auth.signUp({ email, password, options: { data: { full_name: name }, ...back } }),
      forgot: () => supabase.auth.resetPasswordForEmail(email, back),
      newPassword: () => supabase.auth.updateUser({ password }),
    };
    const { data, error } = await actions[mode]();
    setBusy(false);
    if (error) return setError(MESSAGES[error.code] || error.message);
    if (mode === "signUp" && !data.session) setInfo("Σου στείλαμε email. Πάτα τον σύνδεσμο για να ενεργοποιηθεί ο λογαριασμός.");
    if (mode === "forgot") setInfo("Αν υπάρχει λογαριασμός, θα λάβεις email για νέο κωδικό.");
    if (mode === "newPassword") onRecovered?.();
  };

  const titles = { signIn: "Σύνδεση", signUp: "Νέος λογαριασμός", forgot: "Ξέχασα τον κωδικό", newPassword: "Νέος κωδικός" };
  return (
    <AuthLayout icon={Building2} title="PRVK ERP" subtitle={titles[mode]}>
      <form onSubmit={submit} className="space-y-4">
        {mode === "signUp" && (
          <div><Label htmlFor="name">Ονοματεπώνυμο</Label><Input id="name" autoComplete="name" required value={form.name} onChange={set("name")} className="h-11 text-base" /></div>
        )}
        {mode !== "newPassword" && (
          <div><Label htmlFor="email">Email</Label><Input id="email" type="email" autoComplete="email" required value={form.email} onChange={set("email")} className="h-11 text-base" /></div>
        )}
        {mode !== "forgot" && (
          <div><Label htmlFor="password">Κωδικός</Label><Input id="password" type="password" required minLength={mode === "signIn" ? undefined : 10} autoComplete={mode === "signIn" ? "current-password" : "new-password"} value={form.password} onChange={set("password")} className="h-11 text-base" /></div>
        )}
        {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
        {info && <p role="status" className="text-sm text-emerald-700">{info}</p>}
        <Button type="submit" disabled={busy} className="w-full h-11 bg-[#1e3a5f] hover:bg-[#152a45]">{busy ? "Περίμενε…" : titles[mode]}</Button>
      </form>
      {mode !== "newPassword" && (
        <div className="flex justify-between mt-4 text-sm text-[#1e3a5f]">
          {mode === "signIn" ? (
            <>
              <button type="button" className="py-2 underline" onClick={() => go("signUp")}>Νέος λογαριασμός</button>
              <button type="button" className="py-2 underline" onClick={() => go("forgot")}>Ξέχασα τον κωδικό</button>
            </>
          ) : (
            <button type="button" className="py-2 underline" onClick={() => go("signIn")}>Πίσω στη σύνδεση</button>
          )}
        </div>
      )}
    </AuthLayout>
  );
}
