"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { TextField } from "@/components/ui/field";
import { authService } from "@/services/auth.service";
import { errorMessage } from "@/utils/errors";

export function ResetPasswordForm() {
  const router = useRouter();
  const token = useSearchParams().get("token") ?? "";
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (loading) return;
    const form = new FormData(e.currentTarget);
    const password = String(form.get("password"));
    if (password.length < 8) return setError("Password must be at least 8 characters.");
    if (password !== String(form.get("confirm"))) return setError("Passwords do not match.");
    setLoading(true);
    setError(null);
    try {
      await authService.resetPassword(token, password);
      router.replace("/login?reset=1");
    } catch (err) {
      setError(errorMessage(err));
      setLoading(false);
    }
  }

  if (!token) {
    return (
      <div className="flex flex-col gap-4">
        <Alert tone="error">This reset link is incomplete. Please request a new one.</Alert>
        <Link href="/forgot-password" className="text-sm text-primary-600 hover:underline dark:text-primary-400">
          Request a new link
        </Link>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4" noValidate>
      <h1 className="text-lg font-semibold">Choose a new password</h1>
      {error && <Alert tone="error">{error}</Alert>}
      <TextField label="New password" name="password" type="password" autoComplete="new-password" hint="At least 8 characters" required autoFocus />
      <TextField label="Confirm new password" name="confirm" type="password" autoComplete="new-password" required />
      <Button type="submit" loading={loading} className="w-full">
        Set new password
      </Button>
    </form>
  );
}
