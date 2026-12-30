// Shared constants. The playfield uses fixed logical units; the renderer scales it.
export const W = 720;
export const H = 960;
export const COLS = 12;
export const CELL_W = 56;
export const CELL_H = 28;
export const GRID_X = 24;
export const GRID_Y = 84;
export const PADDLE_Y = 884;
export const PADDLE_W = 124;
export const PADDLE_H = 18;
export const BALL_R = 9;
export const BREACH_Y = 800; // descending bricks below this line cost a life
export const STEP = 1 / 120;
export const MAX_BALLS = 24;
export const COMBO_TIME = 3.6;
export const COMBO_STEP = 6; // bricks per multiplier level
export const MAX_MULT = 8;
export const PURE = 0.13; // half-width of the paddle's sweet spot, as a share of its reach
export const MANIA_TIME = 6;
// The paddle goes where the hand puts it. The limit only stops a jump from one
// side to the other in a single step. Keys start at a walk and end at a run.
export const HAND = 16000;
export const KEY_START = 480;
export const KEY_GAIN = 9000;
export const KEY_TOP = 1700;
export const SWING = 0.16; // seconds a Strike press stays live before the ball lands
export const LATE = 0.07; // a press this soon after the bounce still counts
export const WHIFF = 0.3; // pause after a press that met nothing, so mashing does not pay
export const PERFECT = 0.24; // a Strike this close to the middle is a Perfect
export const EDGE = 0.84; // beyond this share of the paddle a return is an edge save
export const RUN = [0, 5, 11]; // extra bricks a glaze run reaches, for a Strike and a Perfect
export const MAX_FALL = 18; // larger pieces than this settle instead of falling
