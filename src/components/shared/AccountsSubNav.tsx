"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { FileSignature, Wallet } from "lucide-react";
import { translations } from "@/lib/translations";

const items = [
  {
    href: "/accounts",
    label: translations.receivingAccounts.tab,
    icon: Wallet,
  },
  {
    href: "/accounts/receipts",
    label: translations.thirdPartyReceipt.navTitle,
    icon: FileSignature,
  },
];

export default function AccountsSubNav() {
  const pathname = usePathname();

  return (
    <div className="mx-auto max-w-7xl px-4 pt-6 sm:px-6 lg:px-8">
      <nav className="bg-muted inline-flex rounded-lg p-1">
        {items.map(({ href, label, icon: Icon }) => {
          const isActive = pathname === href;
          return (
            <Link
              key={href}
              href={href}
              aria-current={isActive ? "page" : undefined}
              className={`flex items-center gap-2 rounded-md px-3 py-1.5 text-sm font-medium ${
                isActive
                  ? "text-foreground bg-white shadow-sm"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <Icon className="h-4 w-4" />
              {label}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
