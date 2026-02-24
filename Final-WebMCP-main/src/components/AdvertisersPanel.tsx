/**
 * Right-edge advertisers panel: flush right, full viewport height, grid of square slots.
 * Set SHOW_ADVERTISERS to true when ready to display.
 */

export const SHOW_ADVERTISERS = false;

const AD_SLOT_SIZE = 160;
const SLOTS_COUNT = 8;

export function AdvertisersPanel() {
  const slots = Array.from({ length: SLOTS_COUNT }, (_, i) => i);

  return (
    <aside
      className="fixed top-0 right-0 h-screen w-[180px] shrink-0 border-l border-zinc-200 bg-zinc-50/90 overflow-y-auto print:hidden"
      aria-label="Advertisers"
    >
      <div className="p-2 grid grid-cols-1 gap-2" style={{ gridTemplateRows: `repeat(${SLOTS_COUNT}, ${AD_SLOT_SIZE}px)` }}>
        {slots.map((i) => (
          <div
            key={i}
            className="rounded-lg border border-dashed border-zinc-300 bg-white flex items-center justify-center overflow-hidden"
            style={{ width: AD_SLOT_SIZE, height: AD_SLOT_SIZE }}
          >
            <span className="text-xs text-zinc-400">Ad slot {i + 1}</span>
          </div>
        ))}
      </div>
    </aside>
  );
}
