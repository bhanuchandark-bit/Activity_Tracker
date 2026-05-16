"use client";

import { Button, buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import Link from "next/link";
import { signOut } from "next-auth/react";

export function UnauthorizedActions() {
  return (
    <div className="flex flex-col gap-3 sm:flex-row">
      <Button
        type="button"
        variant="default"
        className="min-h-12 w-full sm:flex-1"
        onClick={() => signOut({ callbackUrl: "/" })}
      >
        Sign out
      </Button>
      <Link
        href="/api/auth/signin"
        className={cn(
          buttonVariants({ variant: "outline" }),
          "inline-flex min-h-12 w-full items-center justify-center sm:flex-1"
        )}
      >
        Try another account
      </Link>
    </div>
  );
}
