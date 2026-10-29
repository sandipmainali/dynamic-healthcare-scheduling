import { describe, expect, it } from "vitest";
import { EARLIER_SLOT_MIN_LEAD_MINUTES, pickEarlierSlot } from "@/src/server/lib/earlier-slot";

function slot(startsAt: string) {
  const starts = new Date(startsAt);
  return { startsAt: starts, endsAt: new Date(starts.getTime() + 25 * 60_000) };
}

describe("pickEarlierSlot", () => {
  const now = new Date("2026-10-28T08:00:00.000Z");
  const currentStartsAt = new Date("2026-10-29T04:35:00.000Z");

  it("chooses the earliest available slot before the current appointment", () => {
    const picked = pickEarlierSlot(
      [
        slot("2026-10-29T04:00:00.000Z"),
        slot("2026-10-28T09:00:00.000Z"),
        slot("2026-10-28T08:45:00.000Z"),
      ],
      { currentStartsAt, now },
    );

    expect(picked?.startsAt.toISOString()).toBe("2026-10-28T08:45:00.000Z");
  });

  it("does not offer slots inside the minimum notice window", () => {
    const tooSoon = new Date(now.getTime() + EARLIER_SLOT_MIN_LEAD_MINUTES * 60_000 - 1);
    expect(pickEarlierSlot([slot(tooSoon.toISOString())], { currentStartsAt, now })).toBeNull();
  });

  it("does not offer the same or a later appointment time", () => {
    expect(
      pickEarlierSlot(
        [slot(currentStartsAt.toISOString()), slot("2026-10-29T05:00:00.000Z")],
        { currentStartsAt, now },
      ),
    ).toBeNull();
  });

  it("skips a previously declined or expired offer", () => {
    const previouslyOffered = slot("2026-10-28T09:00:00.000Z");
    const next = slot("2026-10-28T09:30:00.000Z");
    const picked = pickEarlierSlot([previouslyOffered, next], {
      currentStartsAt,
      now,
      skipStartsAt: previouslyOffered.startsAt,
    });

    expect(picked).toBe(next);
  });
});
