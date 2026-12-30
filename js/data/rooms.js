// Secret rooms. A campaign stage that names one hides its door behind a secret
// brick: strike the brick, send the ball through, and the room swaps in. Losing
// the ball there costs nothing, and the wall outside waits as you left it.
export const ROOM_TIME = 30;
export const ROOMS = {
  oven: { name: 'The warm oven', rows: ['..D22D', '222222', '.2E22E', '222222'] },
  icebox: { name: 'The ice box', rows: ['.4CC4.', 'IIIIII', '4C44C4', 'IIIIII', '.4T44.'] },
  hoard: { name: "The smith's hoard", rows: ['..6D66', '..66T6', '..66D6'], ents: [{ k: 'bumper', x: 360, y: 520, r: 30 }] },
  cellar: { name: 'The long cellar', rows: ['Z66Z66', '6D6666', '..66D6'] },
  vault: { name: 'The last vault', rows: ['.T2D2E', '2E2222', '1111E1', '.1D1T1'] },
};
