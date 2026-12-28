import { createHash } from "node:crypto";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { hashPassword } from "better-auth/crypto";

const { db } = vi.hoisted(() => {
  const model = () => ({
    findUnique: vi.fn(),
    findFirst: vi.fn(),
    updateMany: vi.fn(),
    upsert: vi.fn(),
    deleteMany: vi.fn(),
  });
  const db = {
    passwordCredential: model(),
    passwordLink: model(),
    mcpUser: model(),
    user: model(),
    $transaction: vi.fn(),
  };
  return { db };
});
vi.mock("@/lib/prisma", () => ({ default: db }));

import {
  createPasswordLink,
  setPassword,
  setPasswordWithLink,
  verifyPasswordLogin,
} from "./passwords";

const PASSWORD = "correct horse battery";

async function mockCredential(overrides = {}) {
  db.passwordCredential.updateMany.mockResolvedValue({ count: 1 });
  db.passwordCredential.findUnique.mockResolvedValue({
    email: "ana@example.com",
    passwordHash: await hashPassword(PASSWORD),
    version: "v1",
    failedAttempts: 1,
    ...overrides,
  });
}

beforeEach(() => {
  vi.resetAllMocks();
  db.$transaction.mockImplementation((run) => run(db));
});

describe("verifyPasswordLogin", () => {
  it("accepts the right password, whatever the case of the email", async () => {
    await mockCredential();
    db.user.findUnique.mockResolvedValue({ name: "Ana" });

    expect(await verifyPasswordLogin(" Ana@Example.com ", PASSWORD)).toEqual({
      id: "ana@example.com",
      email: "ana@example.com",
      name: "Ana",
      passwordVersion: "v1",
    });
    expect(db.passwordCredential.updateMany).toHaveBeenLastCalledWith({
      where: { email: "ana@example.com" },
      data: { failedAttempts: 0, lockedUntil: null },
    });
  });

  it("rejects a wrong password and keeps the attempt counted", async () => {
    await mockCredential();
    expect(await verifyPasswordLogin("ana@example.com", "wrong")).toBeNull();
    expect(db.passwordCredential.updateMany).toHaveBeenCalledTimes(1);
  });

  it("locks the account after too many attempts, even if the last is right", async () => {
    await mockCredential({ failedAttempts: 6 });
    expect(await verifyPasswordLogin("ana@example.com", PASSWORD)).toBeNull();

    const { data } = db.passwordCredential.updateMany.mock.lastCall![0];
    expect(data.failedAttempts).toBe(0);
    expect(data.lockedUntil.getTime()).toBeGreaterThan(Date.now());
  });

  it("rejects unknown or locked accounts without reading them", async () => {
    db.passwordCredential.updateMany.mockResolvedValue({ count: 0 });
    expect(await verifyPasswordLogin("no@example.com", PASSWORD)).toBeNull();
    expect(db.passwordCredential.findUnique).not.toHaveBeenCalled();
  });
});

describe("setPassword", () => {
  it("never stores the password itself", async () => {
    db.passwordCredential.findUnique.mockResolvedValue(null);
    await setPassword("Ana@example.com", PASSWORD);

    const { where, create } = db.passwordCredential.upsert.mock.lastCall![0];
    expect(where).toEqual({ email: "ana@example.com" });
    expect(JSON.stringify(create)).not.toContain(PASSWORD);
    // First password: an existing Claude connection made with Google stays
    expect(db.mcpUser.deleteMany).not.toHaveBeenCalled();
  });

  it("disconnects Claude and changes the version when replacing one", async () => {
    db.passwordCredential.findUnique.mockResolvedValue({ email: "x" });
    await setPassword("ana@example.com", PASSWORD);
    await setPassword("ana@example.com", PASSWORD);

    const versions = db.passwordCredential.upsert.mock.calls.map(
      ([{ update }]) => update.version
    );
    expect(versions[0]).not.toBe(versions[1]);
    expect(db.mcpUser.deleteMany).toHaveBeenCalledWith({
      where: { email: "ana@example.com" },
    });
  });
});

describe("password links", () => {
  it("stores only the hash of the token, valid for 48 hours", async () => {
    const token = await createPasswordLink("Ana@example.com", "admin@x.com");

    const { create } = db.passwordLink.upsert.mock.lastCall![0];
    expect(create.email).toBe("ana@example.com");
    expect(create.tokenHash).toBe(
      createHash("sha256").update(token).digest("hex")
    );
    const hours = (create.expiresAt.getTime() - Date.now()) / 3_600_000;
    expect(hours).toBeGreaterThan(47);
    expect(hours).toBeLessThanOrEqual(48);
  });

  it("rejects an unknown or expired link", async () => {
    db.passwordLink.findFirst.mockResolvedValue(null);
    expect(await setPasswordWithLink("token", PASSWORD)).toBe(false);
    expect(db.passwordCredential.upsert).not.toHaveBeenCalled();

    const { where } = db.passwordLink.findFirst.mock.lastCall![0];
    expect(where.expiresAt.gt).toBeInstanceOf(Date);
  });

  it("lets only one of two simultaneous uses through", async () => {
    db.passwordLink.findFirst.mockResolvedValue({ email: "ana@example.com" });
    db.passwordLink.deleteMany
      .mockResolvedValueOnce({ count: 1 })
      .mockResolvedValueOnce({ count: 0 });

    expect(await setPasswordWithLink("token", PASSWORD)).toBe(true);
    expect(await setPasswordWithLink("token", PASSWORD)).toBe(false);
    expect(db.passwordCredential.upsert).toHaveBeenCalledTimes(1);
  });
});
