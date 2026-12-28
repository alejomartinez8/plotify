import { requireAdmin, getUserEmail } from "@/lib/auth";
import { getUsers } from "@/lib/database/users";
import { getEmailsWithPassword } from "@/lib/database/passwords";
import AdminConfig from "@/components/admin/AdminConfig";
import ErrorLayout from "@/components/layout/ErrorLayout";
import { translations } from "@/lib/translations";

export default async function AdminPage() {
  let users: Awaited<ReturnType<typeof getUsers>>;
  let currentUserEmail: Awaited<ReturnType<typeof getUserEmail>>;
  let emailsWithPassword: string[];

  try {
    await requireAdmin();

    [users, currentUserEmail, emailsWithPassword] = await Promise.all([
      getUsers(),
      getUserEmail(),
      getEmailsWithPassword(),
    ]);
  } catch (error) {
    console.error("Admin page error:", error);
    return (
      <ErrorLayout
        title={translations.errors.access.title}
        message={translations.errors.access.noPermission}
        error={translations.errors.unknown}
      />
    );
  }

  return (
    <AdminConfig
      users={users}
      currentUserEmail={currentUserEmail}
      emailsWithPassword={emailsWithPassword}
    />
  );
}
