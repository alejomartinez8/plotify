import { describe, it, expect } from "vitest";
import {
  getAppOrigin,
  getGoogleClient,
  getMcpResource,
  isAllowedClientMetadataUrl,
} from "./config";

const env = (values: Record<string, string>) =>
  values as unknown as NodeJS.ProcessEnv;

describe("getAppOrigin", () => {
  it("prefers NEXTAUTH_URL and drops any path or trailing slash", () => {
    expect(
      getAppOrigin(
        env({
          NEXTAUTH_URL: "https://plotify.example/",
          VERCEL_PROJECT_PRODUCTION_URL: "other.example",
        })
      )
    ).toBe("https://plotify.example");
  });

  it("falls back to the Vercel production domain, then to localhost", () => {
    expect(
      getAppOrigin(env({ VERCEL_PROJECT_PRODUCTION_URL: "plotify.example" }))
    ).toBe("https://plotify.example");
    expect(getAppOrigin(env({}))).toBe("http://localhost:3000");
  });

  it("builds the MCP server URL", () => {
    expect(
      getMcpResource(env({ NEXTAUTH_URL: "https://plotify.example" }))
    ).toBe("https://plotify.example/api/mcp");
  });
});

describe("getGoogleClient", () => {
  const app = { GOOGLE_CLIENT_ID: "app-id", GOOGLE_CLIENT_SECRET: "app-key" };

  it("uses the MCP's own client when both values are set", () => {
    expect(
      getGoogleClient(
        env({
          ...app,
          MCP_GOOGLE_CLIENT_ID: "mcp-id\n",
          MCP_GOOGLE_CLIENT_SECRET: "mcp-key",
        })
      )
    ).toEqual({ clientId: "mcp-id", clientSecret: "mcp-key" });
  });

  it("uses the app's client when the pair is incomplete or missing", () => {
    const expected = { clientId: "app-id", clientSecret: "app-key" };
    expect(getGoogleClient(env(app))).toEqual(expected);
    expect(
      getGoogleClient(env({ ...app, MCP_GOOGLE_CLIENT_ID: "mcp-id" }))
    ).toEqual(expected);
  });
});

describe("isAllowedClientMetadataUrl", () => {
  it("accepts Claude's published metadata", () => {
    expect(
      isAllowedClientMetadataUrl(
        "https://claude.ai/oauth/claude-code-client-metadata"
      )
    ).toBe(true);
  });

  it.each([
    "https://evil.example/client.json",
    "https://claude.ai.evil.example/client.json",
    "https://evil.example/claude.ai",
    "http://claude.ai/client.json",
    "not a url",
  ])("rejects %s", (url) => {
    expect(isAllowedClientMetadataUrl(url)).toBe(false);
  });
});
