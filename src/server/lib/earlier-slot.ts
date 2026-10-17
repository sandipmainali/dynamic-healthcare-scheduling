export type SlotLike = { startsAt: Date; endsAt: Date };

/** A patient needs a little time to travel, so "earlier" never means "starting in a couple of minutes". */
export const EARLIER_SLOT_MIN_LEAD_MINUTES = 30;

/**
 * Chooses the slot to offer to a patient who already holds `currentStartsAt` and asked to be moved
 * earlier. The slot must start strictly before the current booking, leave enough lead time, and
 * must not be the slot the patient already passed on.
 */
export function pickEarlierSlot<T extends SlotLike>(
  slots: T[],
  params: { currentStartsAt: Date; now: Date; skipStartsAt?: Date | null },
): T | null {
  const earliestAllowed = params.now.getTime() + EARLIER_SLOT_MIN_LEAD_MINUTES * 60_000;
  const candidates = slots
    .filter((slot) => slot.startsAt.getTime() >= earliestAllowed)
    .filter((slot) => slot.startsAt.getTime() < params.currentStartsAt.getTime())
    .filter((slot) => !params.skipStartsAt || slot.startsAt.getTime() !== params.skipStartsAt.getTime())
    .sort((a, b) => a.startsAt.getTime() - b.startsAt.getTime());
  return candidates[0] ?? null;
}
