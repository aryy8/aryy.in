// Tiny link between the sakura tree and the koi pond on /life, so petals can blow from one into the other.

// 1-4 bark (outline -> lit), 5-10 blossom (deep shadow -> highlight), 11 ground shadow
export const SAKURA_PALETTES = {
  dark: ["", "#140c0f", "#33222a", "#563d44", "#836670", "#6e2547", "#9c3c64", "#c75f8a", "#e78bae", "#f6b8ce", "#ffe3ee", "#1d1218"],
  light: ["", "#24170f", "#4a3328", "#735446", "#a3836f", "#9c3360", "#c74c7b", "#e2729c", "#f197b9", "#f8bfd3", "#fde4ed", "#ebe3e1"],
};

export interface PondTarget {
  /** Client rect of the pond while it is on screen, else null. */
  rect(): DOMRect | null;
  /** A petal reached the pond at a client position with a velocity in CSS px per second. */
  catchPetal(clientX: number, clientY: number, vx: number, vy: number, shade: number): boolean;
}

let target: PondTarget | null = null;

export const pondBus = {
  set(t: PondTarget | null) {
    target = t;
  },
  get() {
    return target;
  },
};
