import { inspect } from "util";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

const { driveCall } = vi.hoisted(() => ({ driveCall: vi.fn() }));

vi.mock("googleapis", () => ({
  google: {
    auth: {
      OAuth2: class {
        setCredentials() {}
        getToken = driveCall;
      },
    },
    drive: () => ({
      files: {
        list: driveCall,
        create: driveCall,
        delete: driveCall,
        get: driveCall,
      },
      permissions: { create: driveCall },
    }),
  },
}));

vi.mock("@/lib/auth", () => ({ getGoogleTokens: vi.fn() }));

import { getGoogleTokens } from "@/lib/auth";
import { translations } from "@/lib/translations";
import { googleOAuthService } from "./google-oauth-service";

// Same shape as the errors thrown by the Google client
function googleError() {
  return Object.assign(new Error("deleted_client"), {
    code: 401,
    config: {
      headers: { Authorization: "Bearer secret-access-token" },
      data: new URLSearchParams({ refresh_token: "secret-refresh-token" }),
    },
  });
}

describe("googleOAuthService error logs", () => {
  let logged: unknown[][];

  beforeEach(() => {
    logged = [];
    vi.stubEnv("GOOGLE_DRIVE_FOLDER_ID", "root-folder");
    for (const method of ["log", "info", "warn", "error"] as const) {
      vi.spyOn(console, method).mockImplementation((...args) => {
        logged.push(args);
      });
    }
    vi.mocked(getGoogleTokens).mockResolvedValue({
      access_token: "secret-access-token",
      refresh_token: "secret-refresh-token",
    });
    driveCall.mockReset();
    driveCall.mockImplementation(() => Promise.reject(googleError()));
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
  });

  it.each([
    [
      "uploading a receipt",
      () =>
        googleOAuthService.uploadReceipt({
          file: Buffer.from("file"),
          originalName: "receipt.pdf",
          mimeType: "application/pdf",
          date: "2026-12-13",
          type: "income",
          lotNumber: "20",
        }),
    ],
    ["deleting a file", () => googleOAuthService.deleteFile("file-1")],
    ["reading a file", () => googleOAuthService.getFileMetadata("file-1")],
    ["exchanging a code", () => googleOAuthService.getTokens("code")],
  ])("keeps the reason but not the tokens when %s fails", async (_, run) => {
    await expect(run()).rejects.toThrow();

    const output = inspect(logged, { depth: null });
    expect(output).toContain("deleted_client");
    expect(output).toContain("401");
    expect(output).not.toContain("secret-access-token");
    expect(output).not.toContain("secret-refresh-token");
  });

  it("treats a file Drive does not show to the app as already deleted", async () => {
    driveCall.mockRejectedValue(
      Object.assign(new Error("File not found"), { code: 404 })
    );
    await expect(
      googleOAuthService.deleteFile("file-1")
    ).resolves.toBeUndefined();
  });

  it("refuses to use the previous person's Drive without a Google session", async () => {
    vi.mocked(getGoogleTokens).mockResolvedValue(null);

    await expect(
      googleOAuthService.uploadReceipt({
        file: Buffer.from("file"),
        originalName: "receipt.pdf",
        mimeType: "application/pdf",
        date: "2026-12-13",
        type: "income",
      })
    ).rejects.toThrow(translations.errors.googleRequiredForFiles);
    expect(driveCall).not.toHaveBeenCalled();
  });
});
