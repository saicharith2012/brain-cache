"use client";

import { Button } from "@repo/ui/button";
import { ChevronRightIcon } from "lucide-react";
import { signIn } from "next-auth/react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { DEMO_ACCOUNT } from "lib/constants/demoAccount";

export default function TestAccountDisclosure() {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string>();

  const signInWithTestAccount = () => {
    setError(undefined);
    startTransition(async () => {
      try {
        const result = await signIn("credentials", {
          ...DEMO_ACCOUNT,
          redirect: false,
        });

        if (!result?.ok || result.error) {
          throw new Error(
            result?.error || "Could not sign in with the test account.",
          );
        }

        router.push("/dashboard");
        router.refresh();
      } catch (error) {
        setError(
          error instanceof Error
            ? error.message
            : "Could not sign in with the test account.",
        );
      }
    });
  };

  return (
    <details className="group mb-6">
      <summary className="inline-flex items-center gap-1.5 text-[14px] text-dim hover:text-ink cursor-pointer select-none list-none [&::-webkit-details-marker]:hidden">
        <ChevronRightIcon
          aria-hidden
          className="size-4 transition-transform duration-150 group-open:rotate-90"
          strokeWidth={1.9}
        />
        Exploring this project? Use the test account
      </summary>
      <div className="mt-3 rounded-[16px] border border-fold bg-matter p-4">
        <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-[14px]">
          <dt className="text-dim">Username</dt>
          <dd className="font-mono text-ink select-all">
            {DEMO_ACCOUNT.username}
          </dd>
          <dt className="text-dim">Password</dt>
          <dd className="font-mono text-ink select-all">
            {DEMO_ACCOUNT.password}
          </dd>
        </dl>
        <Button
          type="button"
          onClick={signInWithTestAccount}
          text={isPending ? "Signing in" : "Sign in with test account"}
          variant="secondary"
          size="md"
          loading={isPending}
          fullWidth
          className="mt-4 font-semibold"
        />
        {error && (
          <p role="alert" className="mt-3 text-[14px] text-danger">
            {error}
          </p>
        )}
      </div>
    </details>
  );
}
