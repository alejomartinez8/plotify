"use client";

import { useState, useRef, useEffect } from "react";
import { signOut } from "next-auth/react";
import Image from "next/image";
import { LogOut, ChevronDown } from "lucide-react";
import { translations } from "@/lib/translations";

interface UserMenuProps {
  user: {
    name?: string | null;
    email?: string | null;
    image?: string | null;
  };
  userRole: "admin" | "treasurer" | "owner" | null;
}

function getRoleBadge(userRole: UserMenuProps["userRole"]) {
  switch (userRole) {
    case "admin":
      return {
        label: translations.auth.admin,
        className: "bg-purple-100 text-purple-700",
      };
    case "treasurer":
      return {
        label: translations.auth.treasurer,
        className: "bg-emerald-100 text-emerald-700",
      };
    default:
      return {
        label: translations.auth.owner,
        className: "bg-blue-100 text-blue-700",
      };
  }
}

export default function UserMenu({ user, userRole }: UserMenuProps) {
  const [isOpen, setIsOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }

    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleSignOut = async () => {
    await signOut({ redirectTo: "/login" });
  };

  // Get user initials for fallback avatar
  const getInitials = () => {
    if (user.name) {
      return user.name
        .split(" ")
        .map((n) => n[0])
        .join("")
        .toUpperCase()
        .slice(0, 2);
    }
    if (user.email) {
      return user.email[0].toUpperCase();
    }
    return "U";
  };

  return (
    <div className="relative" ref={menuRef}>
      {/* Desktop view - full info */}
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="hidden items-center gap-3 rounded-lg p-2 transition-colors hover:bg-gray-50 sm:flex"
      >
        {user.image ? (
          <Image
            src={user.image}
            alt={user.name || "User"}
            width={40}
            height={40}
            className="rounded-full"
          />
        ) : (
          <div className="flex h-10 w-10 items-center justify-center rounded-full bg-blue-500 text-sm font-semibold text-white">
            {getInitials()}
          </div>
        )}
        <div className="flex flex-col items-start">
          <div className="flex items-center gap-2">
            <span className="text-sm font-medium">{user.name}</span>
            {userRole && (
              <span
                className={`rounded-full px-2 py-0.5 text-xs ${getRoleBadge(userRole).className}`}
              >
                {getRoleBadge(userRole).label}
              </span>
            )}
          </div>
          <span className="text-muted-foreground text-xs">{user.email}</span>
        </div>
        <ChevronDown
          className={`h-4 w-4 text-gray-500 transition-transform ${
            isOpen ? "rotate-180" : ""
          }`}
        />
      </button>

      {/* Mobile view - just avatar */}
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="flex items-center gap-2 rounded-lg p-1.5 transition-colors hover:bg-gray-50 sm:hidden"
      >
        {user.image ? (
          <Image
            src={user.image}
            alt={user.name || "User"}
            width={36}
            height={36}
            className="rounded-full"
          />
        ) : (
          <div className="flex h-9 w-9 items-center justify-center rounded-full bg-blue-500 text-xs font-semibold text-white">
            {getInitials()}
          </div>
        )}
        <ChevronDown
          className={`h-4 w-4 text-gray-500 transition-transform ${
            isOpen ? "rotate-180" : ""
          }`}
        />
      </button>

      {/* Dropdown menu */}
      {isOpen && (
        <div className="absolute right-0 z-50 mt-2 w-64 rounded-lg border border-gray-200 bg-white py-2 shadow-lg">
          {/* Mobile: Show user info in dropdown */}
          <div className="border-b border-gray-100 px-4 py-3 sm:hidden">
            <div className="mb-1 flex items-center gap-2">
              <span className="text-sm font-medium">{user.name}</span>
              {userRole && (
                <span
                  className={`rounded-full px-2 py-0.5 text-xs ${
                    userRole === "admin"
                      ? "bg-purple-100 text-purple-700"
                      : "bg-blue-100 text-blue-700"
                  }`}
                >
                  {userRole === "admin"
                    ? translations.auth.admin
                    : translations.auth.owner}
                </span>
              )}
            </div>
            <span className="text-xs text-gray-500">{user.email}</span>
          </div>

          {/* Logout button */}
          <button
            onClick={handleSignOut}
            className="flex w-full items-center gap-3 px-4 py-2 text-sm text-red-600 transition-colors hover:bg-red-50"
          >
            <LogOut className="h-4 w-4" />
            {translations.auth.logout}
          </button>
        </div>
      )}
    </div>
  );
}
