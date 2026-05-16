import { auth } from "@/auth";
import { UnauthorizedActions } from "@/components/unauthorized-actions";

export default async function UnauthorizedPage() {
  const session = await auth();

  return (
    <div className="mx-auto flex min-h-[60vh] max-w-md flex-col justify-center gap-6 p-6">
      <div>
        <h1 className="text-xl font-semibold tracking-tight">Access restricted</h1>
        <p className="mt-2 text-muted-foreground text-sm leading-relaxed">
          This app is limited to invited Google accounts. The account you used is
          not on the allow list
          {session?.user?.email ? (
            <>
              : <span className="font-medium text-foreground">{session.user.email}</span>
            </>
          ) : null}
          .
        </p>
      </div>
      <UnauthorizedActions />
    </div>
  );
}
