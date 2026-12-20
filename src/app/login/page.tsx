"use client";

import * as React from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { Lock, ArrowRight } from "lucide-react";
import { Button } from "@/components/Button";
import { Input } from "@/components/Input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/Card";
import { useToast } from "@/components/Toast";


export default function LoginPage(): React.JSX.Element {
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [loading, setLoading] = React.useState(false);
  const { show } = useToast();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await fetch("/api/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      if (res.ok) {
        show({ type: "success", title: "Welcome back", description: "You're signed in." });
        window.location.href = "/dashboard";
      } else {
        const err = await res.json().catch(() => ({}));
        show({ type: "error", title: "Login failed", description: err.error || "Invalid credentials." });
      }
    } catch {
      show({ type: "error", title: "Login failed", description: "Something went wrong." });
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
              <span className="text-2xl font-bold text-slate-900 dark:text-white">360<span className="text-brand-600">View</span></span>
            </div>
            <CardTitle className="text-2xl">Sign in</CardTitle>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-2">Welcome back to your agency dashboard.</p>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              <Input
                label="Email"
                type="email"
                placeholder="demo@lumenstays.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
              <Input
                label="Password"
                type="password"
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
              <Button type="submit" variant="brand" className="w-full" disabled={loading}>
                {loading ? <ArrowRight size="18" className="animate-spin" /> : <ArrowRight size="18" />} Sign in
              </Button>
            </form>
            <p className="mt-6 text-xs text-center text-slate-500 dark:text-slate-400">
              Demo credentials: <br />
              <span className="font-medium text-slate-700 dark:text-slate-300">demo@lumenstays.com / demo1234</span> (owner)<br />
              <span className="font-medium text-slate-700 dark:text-slate-300">agent@lumenstays.com / agent1234</span> (agent)
            </p>
            <p className="mt-4 text-xs text-center text-slate-500 dark:text-slate-400">
              Don't have an account? <a href="/register" className="text-brand-600 dark:text-brand-400 hover:underline">Create one</a>
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
