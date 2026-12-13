import { translations } from "@/lib/translations";
import { auth, getUserRole } from "@/lib/auth";
import UserMenu from "./UserMenu";

export default async function Header() {
  const session = await auth();
  const userRole = await getUserRole();

  return (
    <div className="bg-card border-b shadow-sm">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between py-4">
          <div className="min-w-0 flex-shrink">
            <h1 className="text-foreground truncate text-xl font-bold sm:text-2xl">
              {translations.app.title}
            </h1>
            <p className="text-muted-foreground truncate text-xs sm:text-sm">
              {translations.app.subtitle}
            </p>
          </div>

          {session?.user && (
            <div className="ml-4 flex-shrink-0">
              <UserMenu user={session.user} userRole={userRole} />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
