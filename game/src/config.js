// Tumbleworks configuration: world size, physics tuning, tools, levels.
// One place for every number the rest of the game reads, so tuning the
// feel means editing here and nowhere else.

export const WORLD = {
  width: 1280,
  height: 800,
  gravity: 1500, // px per second squared
  airDrag: 0.12, // linear damping per second on free bodies
  maxBodies: 160,
  groundHeight: 96, // ground slab thickness at the bottom
};

export const PHYSICS = {
  substeps: 2, // physics steps per 60 Hz frame
  solverIterations: 4, // impulse passes per substep
  positionCorrection: 0.8, // fraction of penetration fixed per pass
  slop: 0.5, // penetration ignored as resting contact (px)
  sleepSpeed: 12, // px/s under which a body may fall asleep
  sleepFrames: 45,
  maxSpeed: 2400,
};

/** Every build tool the toolbar offers, in toolbar order. */
export const TOOLS = [
  { id: 'block', name: 'Block', key: '1', hint: 'Wood crate' },
  { id: 'plank', name: 'Plank', key: '2', hint: 'Wood beam' },
  { id: 'ball', name: 'Ball', key: '3', hint: 'Steel ball' },
  { id: 'wheel', name: 'Wheel', key: '4', hint: 'Rubber wheel' },
  { id: 'rope', name: 'Rope', key: '5', hint: 'Tie two points' },
  { id: 'pin', name: 'Pin', key: '6', hint: 'Nail it down' },
  { id: 'bomb', name: 'Bomb', key: '7', hint: 'Click to blast' },
  { id: 'grab', name: 'Grab', key: '8', hint: 'Drag bodies' },
  { id: 'erase', name: 'Erase', key: '9', hint: 'Remove parts' },
];

/** Material look and feel, shared by physics and rendering. */
export const MATERIALS = {
  wood: { density: 1.0, restitution: 0.15, friction: 0.55, fill: '#b5772f' },
  steel: { density: 2.6, restitution: 0.35, friction: 0.35, fill: '#8d99a8' },
  rubber: { density: 1.1, restitution: 0.55, friction: 0.9, fill: '#2e3138' },
  stone: { density: 2.0, restitution: 0.05, friction: 0.7, fill: '#7d7a72' },
  bomb: { density: 1.4, restitution: 0.2, friction: 0.4, fill: '#22242a' },
  gold: { density: 0.0, restitution: 0.0, friction: 0.0, fill: '#f5b301' },
};

/** The three challenge levels plus the free sandbox. */
export const LEVELS = [
  {
    id: 'sandbox',
    name: 'Free Sandbox',
    goal: 'Build anything. No rules, no timer — just physics.',
    tag: 'No rules, just physics',
    par: 0,
  },
  {
    id: 'bridge',
    name: 'Bridge the Gap',
    goal: 'Build a bridge so the steel ball rolls into the golden ring.',
    tag: 'Roll the ball home',
    par: 6,
  },
  {
    id: 'tower',
    name: 'Tower Down',
    goal: 'Swing the wrecking ball and smash the tower. Grab every star.',
    tag: 'Smash the tower',
    par: 3,
  },
  {
    id: 'cart',
    name: 'Sky Cart',
    goal: 'Build a cart, roll it off the ramp and catch the star mid-air.',
    tag: 'Launch the cart',
    par: 5,
  },
];

export const COLORS = {
  skyTop: '#7ec8f7',
  skyBottom: '#dff3ff',
  hillFar: '#a8d8a0',
  hillNear: '#7cc47a',
  groundTop: '#69a84f',
  groundFill: '#8a5a2b',
  groundDark: '#6e4520',
  toolbar: 'rgba(20, 26, 38, 0.92)',
  toolbarEdge: '#3b4a63',
  text: '#ffffff',
  textDim: '#c7d2e0',
  accent: '#ffb703',
  danger: '#ef476f',
};
