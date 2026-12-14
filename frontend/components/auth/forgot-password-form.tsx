"use client";

import Link from "next/link";
import { useState } from "react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { TextField } from "@/components/ui/field";
import { authService } from "@/services/auth.service";
import { errorMessage } from "@/utils/errors";

export function ForgotPasswordForm() {
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (loading) return;
    const email = String(new FormData(e.currentTarget).get("email"));
    setLoading(true);
    setError(null);
    try {
      setMessage((await authService.forgotPassword(email)).message);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4" noValidate>
      <h1 className="text-lg font-semibold">Reset your password</h1>
      <p className="text-sm text-neutral-500">Enter your email and we will send you a link to set a new password.</p>
      {message && <Alert tone="success">{message}</Alert>}
      {error && <Alert tone="error">{error}</Alert>}
      <TextField label="Email" name="email" type="email" autoComplete="email" required autoFocus />
      <Button type="submit" loading={loading} className="w-full">
        Send reset link
      </Button>
      <Link href="/login" className="text-center text-sm text-primary-600 hover:underline dark:text-primary-400">
        Back to log in
      </Link>
    </form>
  );
}
