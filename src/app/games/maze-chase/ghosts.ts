import { DOWN, LEFT, RIGHT, UP, samePoint, type Point } from '../geometry.js';
import { pick, type Random } from '../random.js';
import { isWalkable, stepFrom, isTunnel, type GhostName, type Maze } from './mazes.js';
import type { Speeds } from './levels.js';

// Arcade tie-break order when two directions are equally close to the target.
const PRIORITY = [UP, LEFT, DOWN, RIGHT];
const WANDERER_SHY_DISTANCE = 8;
const EYES_SPEED = 150;

export interface Mover {
  position: Point;
  direction: Point;
}

export interface Ghost {
  name: GhostName;
  position: Point;
  direction: Point;
  // In the house, roaming the maze, or eaten (eyes heading back to the house).
  state: 'house' | 'active' | 'eyes';
  frightened: boolean;
  // Speed points towards the next step.
  budget?: number;
}

export type GhostMode = 'scatter' | 'chase';
// The chaser speeds up near the end of the maze: not yet, once, twice.
export type Rush = 0 | 1 | 2;

// What the ghosts need to know to move.
export interface Hunt {
  maze: Maze;
  speeds: Speeds;
  mode: GhostMode;
  rush: Rush;
  runner: Mover;
  chaser: Mover;
  random: Random;
}

export interface GhostStep {
  from: Point;
  to: Point;
}

const ahead = ({ position, direction }: Mover, tiles: number): Point => ({
  x: position.x + direction.x * tiles,
  y: position.y + direction.y * tiles,
});

const distanceSquared = (a: Point, b: Point) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2;

export const reverse = ({ x, y }: Point): Point => ({ x: -x, y: -y });

// Each ghost's home corner, just outside the maze, used in scatter mode.
export function scatterTarget(name: GhostName, maze: Maze): Point {
  const corners: Record<GhostName, Point> = {
    chaser: { x: maze.width - 3, y: -3 },
    ambusher: { x: 2, y: -3 },
    flanker: { x: maze.width - 1, y: maze.height },
    wanderer: { x: 0, y: maze.height },
  };
  return corners[name];
}

// The arcade chase rules: each ghost reads the runner differently.
export function chaseTarget(name: GhostName, ghost: Point, runner: Mover, chaser: Point, maze: Maze): Point {
  switch (name) {
    // The chaser goes straight for the runner.
    case 'chaser':
      return runner.position;
    // The ambusher ambushes 4 tiles ahead of the runner.
    case 'ambusher':
      return ahead(runner, 4);
    // The flanker doubles the vector from the chaser to 2 tiles ahead of the runner.
    case 'flanker': {
      const pivot = ahead(runner, 2);
      return { x: 2 * pivot.x - chaser.x, y: 2 * pivot.y - chaser.y };
    }
    // The wanderer chases from afar but retreats to its corner when close.
    case 'wanderer':
      return distanceSquared(ghost, runner.position) > WANDERER_SHY_DISTANCE ** 2
        ? runner.position
        : scatterTarget('wanderer', maze);
  }
}

// At each step a ghost never reverses: it takes the open direction closest to its
// target (ties go to up, left, down, right), or a random one when target is null
// (frightened). Reversing is only a fallback for a dead end.
export function chooseDirection(maze: Maze, ghost: Mover, target: Point | null, random: Random): Point {
  const open = PRIORITY.filter((direction) => isWalkable(maze, stepFrom(maze, ghost.position, direction)));
  const forward = open.filter((direction) => !samePoint(direction, reverse(ghost.direction)));
  const choices = forward.length ? forward : open;
  if (!choices.length) return ghost.direction;
  if (!target) return pick(choices, random);

  return choices.reduce((best, direction) =>
    distanceSquared(stepFrom(maze, ghost.position, direction), target)
      < distanceSquared(stepFrom(maze, ghost.position, best), target) ? direction : best);
}

function ghostSpeed(ghost: Ghost, { maze, speeds, rush }: Hunt): number {
  if (ghost.state === 'eyes') return EYES_SPEED;
  if (isTunnel(maze, ghost.position)) return speeds.tunnel;
  if (ghost.frightened) return speeds.ghostFrightened;
  return ghost.name === 'chaser' && rush ? speeds.rush[rush - 1]! : speeds.ghost;
}

function ghostTarget(ghost: Ghost, { maze, mode, rush, runner, chaser }: Hunt): Point | null {
  if (ghost.state === 'eyes') return maze.ghostStarts.chaser;
  if (ghost.frightened) return null;
  // A rushing chaser keeps chasing through scatter time.
  const rushing = ghost.name === 'chaser' && rush > 0;
  if (mode === 'scatter' && !rushing) return scatterTarget(ghost.name, maze);
  return chaseTarget(ghost.name, ghost.position, runner, chaser.position, maze);
}

// Moves a ghost for one tick. Returns the steps it took: none, one or two.
export function moveGhost(ghost: Ghost, hunt: Hunt): GhostStep[] {
  const steps: GhostStep[] = [];
  if (ghost.state === 'house') return steps;
  const { maze, random } = hunt;
  ghost.budget = (ghost.budget ?? 0) + ghostSpeed(ghost, hunt);
  while (ghost.budget >= 100) {
    ghost.budget -= 100;
    ghost.direction = chooseDirection(maze, ghost, ghostTarget(ghost, hunt), random);
    const from = ghost.position;
    ghost.position = stepFrom(maze, from, ghost.direction);
    steps.push({ from, to: ghost.position });

    if (ghost.state === 'eyes' && samePoint(ghost.position, maze.ghostStarts.chaser)) ghost.state = 'active';
  }
  return steps;
}

// The board's cell for a ghost; ending: frightened time is nearly over.
export function ghostCell({ name, state, frightened }: Ghost, ending: boolean): string {
  if (state === 'eyes') return 'ghost-eyes';
  if (!frightened) return `ghost-${name}`;
  return ending ? 'ghost-frightened-ending' : 'ghost-frightened';
}
