import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  requireUserContext: vi.fn(),
  updateMany: vi.fn(),
  findFirst: vi.fn(),
  findMany: vi.fn(),
}));

vi.mock("@/src/server/auth/require-user", () => ({
  requireUserContext: mocks.requireUserContext,
}));

vi.mock("@/src/server/db", () => ({
  prisma: {
    notification: {
      updateMany: mocks.updateMany,
      findFirst: mocks.findFirst,
      findMany: mocks.findMany,
    },
  },
}));

import { POST as archiveOne } from "@/app/api/v1/notifications/[notificationId]/archive/route";
import { POST as archiveRead } from "@/app/api/v1/notifications/archive-read/route";
import { POST as restoreOne } from "@/app/api/v1/notifications/[notificationId]/restore/route";
import { POST as markAllRead } from "@/app/api/v1/notifications/read-all/route";
import { GET as getNotifications } from "@/app/api/v1/notifications/route";

const userId = "22222222-2222-4222-8222-222222222222";
const notificationId = "11111111-1111-4111-8111-111111111111";
const context = { params: Promise.resolve({ notificationId }) };

beforeEach(() => {
  mocks.requireUserContext.mockReset().mockResolvedValue({ user: { id: userId } });
  mocks.updateMany.mockReset().mockResolvedValue({ count: 1 });
  mocks.findFirst.mockReset().mockResolvedValue(null);
  mocks.findMany.mockReset().mockResolvedValue([]);
});

describe("notification archive routes", () => {
  it("archives one notification only within the current user's inbox", async () => {
    const response = await archiveOne(new Request("https://app.example"), context);

    expect(response.status).toBe(200);
    expect(mocks.updateMany).toHaveBeenCalledWith({
      where: { id: notificationId, userId, archivedAt: null },
      data: { archivedAt: expect.any(Date) },
    });
  });

  it("does not reveal notifications owned by another user", async () => {
    mocks.updateMany.mockResolvedValue({ count: 0 });

    const response = await archiveOne(new Request("https://app.example"), context);

    expect(response.status).toBe(404);
    expect(mocks.findFirst).toHaveBeenCalledWith({
      where: { id: notificationId, userId },
      select: { id: true, archivedAt: true },
    });
  });

  it("bulk archives read active notifications only", async () => {
    const response = await archiveRead();

    expect(response.status).toBe(200);
    expect(mocks.updateMany).toHaveBeenCalledWith({
      where: { userId, archivedAt: null, readAt: { not: null } },
      data: { archivedAt: expect.any(Date) },
    });
  });

  it("restores only the current user's archived notification", async () => {
    const response = await restoreOne(new Request("https://app.example"), context);

    expect(response.status).toBe(200);
    expect(mocks.updateMany).toHaveBeenCalledWith({
      where: { id: notificationId, userId, archivedAt: { not: null } },
      data: { archivedAt: null },
    });
  });

  it("marks only active inbox notifications as read", async () => {
    const response = await markAllRead();

    expect(response.status).toBe(200);
    expect(mocks.updateMany).toHaveBeenCalledWith({
      where: { userId, archivedAt: null, readAt: null },
      data: { readAt: expect.any(Date) },
    });
  });

  it("returns active inbox pages with a user-scoped continuation cursor", async () => {
    const pageRows = Array.from({ length: 51 }, (_, index) => ({
      id: `00000000-0000-4000-8000-${index.toString().padStart(12, "0")}`,
    }));
    mocks.findMany.mockResolvedValue(pageRows);

    const response = await getNotifications(new Request("https://app.example/api/v1/notifications?folder=inbox"));
    const body = await response.json();

    expect(body.notifications).toHaveLength(50);
    expect(body.nextCursor).toBe("00000000-0000-4000-8000-000000000049");
    expect(mocks.findMany).toHaveBeenCalledWith(expect.objectContaining({
      where: { userId, archivedAt: null },
      take: 51,
    }));
  });

  it("validates an archive-folder cursor against the current user before paging", async () => {
    const cursor = "33333333-3333-4333-8333-333333333333";
    mocks.findFirst.mockResolvedValue({ id: cursor });

    const response = await getNotifications(
      new Request(`https://app.example/api/v1/notifications?folder=archived&cursor=${cursor}`),
    );

    expect(response.status).toBe(200);
    expect(mocks.findFirst).toHaveBeenCalledWith({
      where: { id: cursor, userId, archivedAt: { not: null } },
      select: { id: true },
    });
    expect(mocks.findMany).toHaveBeenCalledWith(expect.objectContaining({
      where: { userId, archivedAt: { not: null } },
      cursor: { id: cursor },
      skip: 1,
    }));
  });
});
