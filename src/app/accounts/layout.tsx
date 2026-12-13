import AccountsSubNav from "@/components/shared/AccountsSubNav";

export default function AccountsLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <>
      <AccountsSubNav />
      {children}
    </>
  );
}
