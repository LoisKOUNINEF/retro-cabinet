import type { Rect, Velocity } from '../geometry.js';
import { bounceAngle } from '../paddle.js';

export const BALL_RADIUS = 2.5;

export interface Ball {
  x: number;
  y: number;
  vx: number;
  vy: number;
  // Resting on the paddle, `offset` units from its left edge, until launched.
  stuck: boolean;
  offset: number;
}

// Does the ball (as its bounding square) overlap the rect? Returns by how much, and the side to bounce on:
// 'x' when it came in from the left or right, 'y' from above or below (the smaller overlap).
export function hitRect(ball: Ball, rect: Rect): { side: 'x' | 'y'; area: number } | null {
  const overlapX = Math.min(ball.x + BALL_RADIUS, rect.x + rect.width) - Math.max(ball.x - BALL_RADIUS, rect.x);
  const overlapY = Math.min(ball.y + BALL_RADIUS, rect.y + rect.height) - Math.max(ball.y - BALL_RADIUS, rect.y);
  if (overlapX <= 0 || overlapY <= 0) return null;
  return { side: overlapX < overlapY ? 'x' : 'y', area: overlapX * overlapY };
}

// Arcade paddle: the further from the centre the ball lands, the wider the angle
// (straight up in the middle, 60° at the edges), always upwards at the given speed.
export function paddleBounce(ballX: number, paddle: Rect, speed: number): Velocity {
  const half = paddle.width / 2;
  const angle = bounceAngle((ballX - (paddle.x + half)) / half);
  return { vx: speed * Math.sin(angle), vy: -speed * Math.cos(angle) };
}
