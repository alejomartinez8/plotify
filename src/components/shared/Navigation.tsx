"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  TrendingUp,
  DollarSign,
  TrendingDown,
  Settings,
  Calculator,
  Landmark,
  Wallet,
} from "lucide-react";
import { translations } from "@/lib/translations";

interface NavigationProps {
  isAdmin?: boolean;
  showCommunityData?: boolean;
}

// Routes with community-wide data, hidden from owners
const COMMUNITY_ONLY_ROUTES = ["/other-income", "/expenses"];

const navigationItems = [
  { href: "/", label: translations.navigation.home, icon: TrendingUp },
  {
    href: "/income",
    label: translations.navigation.income,
    icon: DollarSign,
  },
  {
    href: "/other-income",
    label: translations.navigation.otherIncome,
    icon: Landmark,
  },
  {
    href: "/expenses",
    label: translations.navigation.expenses,
    icon: TrendingDown,
  },
  {
    href: "/quotas",
    label: translations.navigation.quotas,
    icon: Calculator,
  },
];

const adminNavigationItems = [
  {
    href: "/accounts",
    label: translations.navigation.accounts,
    icon: Wallet,
  },
  {
    href: "/admin",
    label: translations.navigation.admin,
    icon: Settings,
  },
];

// Sections with nested pages stay highlighted on their sub-routes
function isActiveRoute(pathname: string, href: string) {
  return href === "/"
    ? pathname === href
    : pathname === href || pathname.startsWith(`${href}/`);
}

export default function Navigation({
  isAdmin = false,
  showCommunityData = false,
}: NavigationProps) {
  const pathname = usePathname();
  const visibleItems = showCommunityData
    ? navigationItems
    : navigationItems.filter(
        ({ href }) => !COMMUNITY_ONLY_ROUTES.includes(href)
      );

  return (
    <div className="border-b bg-white">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        {/* Navigation - Always visible */}
        <nav className="flex space-x-4 overflow-x-auto [-ms-overflow-style:none] [scrollbar-width:none] sm:justify-center sm:space-x-8 [&::-webkit-scrollbar]:hidden">
          {visibleItems.map(({ href, label, icon: Icon }) => {
            const isActive = isActiveRoute(pathname, href);
            return (
              <Link
                key={href}
                href={href}
                className={`flex flex-shrink-0 flex-col items-center space-y-1 border-b-2 px-2 py-3 text-xs font-medium sm:flex-row sm:space-y-0 sm:space-x-2 sm:px-1 sm:py-4 sm:text-sm ${
                  isActive
                    ? "border-primary text-primary"
                    : "text-muted-foreground hover:text-foreground border-transparent"
                }`}
              >
                <Icon className="h-5 w-5 sm:h-4 sm:w-4" />
                <span className="hidden sm:inline">{label}</span>
                <span className="text-xs sm:hidden">{label}</span>
              </Link>
            );
          })}
          {isAdmin &&
            adminNavigationItems.map(({ href, label, icon: Icon }) => {
              const isActive = isActiveRoute(pathname, href);
              return (
                <Link
                  key={href}
                  href={href}
                  className={`flex flex-shrink-0 flex-col items-center space-y-1 border-b-2 px-2 py-3 text-xs font-medium sm:flex-row sm:space-y-0 sm:space-x-2 sm:px-1 sm:py-4 sm:text-sm ${
                    isActive
                      ? "border-primary text-primary"
                      : "text-muted-foreground hover:text-foreground border-transparent"
                  }`}
                >
                  <Icon className="h-5 w-5 sm:h-4 sm:w-4" />
                  <span className="hidden sm:inline">{label}</span>
                  <span className="text-xs sm:hidden">{label}</span>
                </Link>
              );
            })}
        </nav>
      </div>
    </div>
  );
}
