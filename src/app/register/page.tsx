"use client";

import * as React from "react";
import { Lock, ArrowRight, UserPlus } from "lucide-react";
import { Button } from "@/components/Button";
import { Input } from "@/components/Input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/Card";
import { useToast } from "@/components/Toast";


export default function RegisterPage(): React.JSX.Element {
  const [name, setName] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [role, setRole] = React.useState("agent");
  const [loading, setLoading] = React.useState(false);
  const { show } = useToast();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await fetch("/api/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, password, role }),
      });
      if (res.ok) {
        show({ type: "success", title: "Account created", description: "You can now sign in." });
        window.location.href = "/login";
      } else {
        const err = await res.json().catch(() => ({}));
        show({ type: "error", title: "Registration failed", description: err.error || "Could not create account." });
      }
    } catch {
      show({ type: "error", title: "Registration failed", description: "Something went wrong." });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col bg-slate-50 dark:bg-slate-950">
      <div className="flex-1 flex items-center justify-center px-6">
        <Card className="w-full max-w-md shadow-xl">
          <CardHeader className="text-center pb-6">
            <div className="flex items-center justify-center gap-2 mb-4">
              <UserPlus size="24" strokeWidth="2" className="text-brand-600" />
              <span className="text-2xl font-bold text-slate-900 dark:text-white">360<span className="text-brand-600">View</span></span>
            </div>
            <CardTitle className="text-2xl">Create account</CardTitle>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-2">Join as an agent or owner of your agency.</p>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              <Input label="Full name" placeholder="Jane Doe" value={name} onChange={(e) => setName(e.target.value)} required />
              <Input label="Email" type="email" placeholder="jane@agency.com" value={email} onChange={(e) => setEmail(e.target.value)} required />
              <Input label="Password" type="password" placeholder="••••••••" value={password} onChange={(e) => setPassword(e.target.value)} required />
              <div className="space-y-2">
                <label className="text-sm font-medium text-slate-700 dark:text-slate-300">Role</label>
                <select
                  value={role}
                  onChange={(e) => setRole(e.target.value)}
                  className="w-full border border-slate-200 dark:border-slate-700 rounded-md bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-brand"
                >
                  <option value="agent">Agent</option>
                  <option value="owner">Owner</option>
                </select>
              </div>
              <Button type="submit" variant="brand" className="w-full" disabled={loading}>
                {loading ? <ArrowRight size="18" className="animate-spin" /> : <ArrowRight size="18" />} Create account
              </Button>
            </form>
          </CardContent>
          <CardContent className="pt-6 text-center">
            <p className="text-xs text-center text-slate-500 dark:text-slate-400">
              Already have an account? <a href="/login" className="text-brand-600 dark:text-brand-400 hover:underline">Sign in</a>
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
