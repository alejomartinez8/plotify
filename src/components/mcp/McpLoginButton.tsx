"use client";

import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { mcpAuthClient } from "@/lib/mcp/auth-client";
import { MCP_LOGIN_PATH } from "@/lib/mcp/config";
import { translations } from "@/lib/translations";

export function McpLoginButton() {
  const [isPending, setIsPending] = useState(false);
  const [failed, setFailed] = useState(false);

  const handleLogin = async () => {
    setIsPending(true);
    setFailed(false);
    // The client plugin adds the signed authorization request from the URL,
    // so Google's callback resumes the connection with Claude.
    const { error } = await mcpAuthClient.signIn.social({
      provider: "google",
      callbackURL: "/",
      errorCallbackURL: MCP_LOGIN_PATH,
    });
    if (error) {
      setFailed(true);
      setIsPending(false);
    }
  };

  return (
    <div className="space-y-2">
      <Button
        variant="outline"
        className="w-full"
        onClick={handleLogin}
        disabled={isPending}
      >
        {isPending
          ? translations.auth.signingIn
          : translations.auth.signInWithGoogle}
      </Button>
      {failed && (
        <p role="alert" className="text-destructive text-sm">
          {translations.mcp.requestError}
        </p>
      )}
    </div>
  );
}
