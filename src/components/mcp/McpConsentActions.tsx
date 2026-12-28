"use client";

import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { mcpAuthClient } from "@/lib/mcp/auth-client";
import { translations } from "@/lib/translations";

interface McpConsentActionsProps {
  /** Scopes to grant, which may be fewer than the client asked for. */
  scopes: string[];
}

export function McpConsentActions({ scopes }: McpConsentActionsProps) {
  const [isPending, setIsPending] = useState(false);
  const [failed, setFailed] = useState(false);

  const answer = async (accept: boolean) => {
    setIsPending(true);
    setFailed(false);
    // On success the auth client sends the browser back to Claude
    const { error } = await mcpAuthClient.oauth2.consent({
      accept,
      ...(accept && { scope: scopes.join(" ") }),
    });
    if (error) {
      setFailed(true);
      setIsPending(false);
    }
  };

  return (
    <div className="space-y-2">
      <div className="flex gap-2">
        <Button
          variant="outline"
          className="flex-1"
          onClick={() => answer(false)}
          disabled={isPending}
        >
          {translations.mcp.deny}
        </Button>
        <Button
          className="flex-1"
          onClick={() => answer(true)}
          disabled={isPending}
        >
          {translations.mcp.allow}
        </Button>
      </div>
      {failed && (
        <p role="alert" className="text-destructive text-sm">
          {translations.mcp.requestError}
        </p>
      )}
    </div>
  );
}
