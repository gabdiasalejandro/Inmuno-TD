/** Board colours shared by the views. Phaser-free. */

export const OUTLINE = 0x3a2a2a;
// Board: muted pink tissue with very low contrast between cells (style guide, section 6).
export const MATRIX = 0xd2aca7;
export const CELL_A = 0xe1c3be;
export const CELL_B = 0xdec0bb;
export const CELL_NUCLEUS = 0xcfa9a5;
// Barrier at the right edge of each lane: epithelial lining, same palette as the epitelio sprite.
export const LINING = 0xedb07f;
export const LINING_SHADE = 0xcf8a5a;
export const LINING_NUCLEUS = 0x7b4fa3;
export const WOUND = 0x8a3b3b;
export const WOUND_DEEP = 0x5e2426;
export const WOUND_RING = 0xb5483f;
export const HIGHLIGHT = 0x7b4fa3;
export const BAR_BACK = 0x3a2a2a;
export const BAR_OK = 0x8db28a;
export const BAR_LOW = 0xb5483f;
export const BAR_TIME = 0x8aa9b8;
/** NET strands: decondensed chromatin, the nucleus colour of the stain, pale. */
export const NET_STRAND = 0xa47cc8;
/** Granule proteins caught in a NET: the neutrophil's fine granules. */
export const NET_GRANULE = 0xd3b6ce;
/** Specks a spreading bacterium leaves as it slips into the next lane (hyaluronidase dissolving matrix). */
export const SPREAD_SPECK = 0xd2aca7;
/** Virus body colour (assets/sprites/virus): infection marks and burst specks. */
export const VIRUS = 0x36b862;
/** Interferon's antiviral state: a soft, pale blue shield around a protected cell. */
export const SHIELD = 0x9fd3e6;
// Complement: the opsonin purple of the style guide and the membrane-attack PAMP colour.
export const OPSONIN = 0x7b4fa3;
export const MEMBRANE_ATTACK = 0x8e2c6b;
/** Antigen gold: the fragment the dendritic cell picks up and carries to the lymph node. */
export const ANTIGEN = 0xf2c230;
export const ANTIGEN_EDGE = 0x3a2a2a;
/** Leukocidin haze around a boss and the fibrin wall of its abscess. */
export const TOXIN = 0xb9c94a;
export const FIBRIN = 0xe8c9a0;
export const FIBRIN_EDGE = 0x9a6b4a;
/** Flash of a macrophage's punch landing on the colony. */
export const IMPACT = 0xfbf1c8;
