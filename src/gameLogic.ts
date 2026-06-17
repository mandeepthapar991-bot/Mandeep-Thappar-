/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export type State = string[][];

export interface Move {
  from: number;
  to: number;
}

/**
 * Checks if the given state is completely solved.
 * A state is solved if every tube is either empty or has exactly 4 elements of the same color.
 */
export function isSolved(state: State): boolean {
  for (const tube of state) {
    if (tube.length === 0) continue;
    if (tube.length !== 4) return false;
    const first = tube[0];
    for (const item of tube) {
      if (item !== first) return false;
    }
  }
  return true;
}

/**
 * Converts a state into a sorted canonical string representation.
 * This ensures symmetrical states (with tube columns swapped) map to the exact same hash,
 * dramatically shrinking the BFS search space and speeding up solver lookup times.
 */
export function getCanonicalState(state: State): string {
  return state
    .map(tube => tube.join(','))
    .sort()
    .join(';');
}

/**
 * Executes a liquid pour animation frame/state transition from `from` to `to`.
 * Follows real color sort puzzle rules:
 * 1. Source tube must not be empty.
 * 2. Dest tube must have space.
 * 3. Dest tube top color must match source tube top color, or dest tube must be empty.
 * 4. Merges all contiguous matching colors at the top of the source tube that can fit in dest space.
 */
export function applyMove(state: State, from: number, to: number): State | null {
  const fromTube = state[from];
  const toTube = state[to];

  if (!fromTube || !toTube) return null;
  if (fromTube.length === 0) return null;
  if (toTube.length >= 4) return null;

  const color = fromTube[fromTube.length - 1];
  if (toTube.length > 0 && toTube[toTube.length - 1] !== color) {
    return null;
  }

  // Count contiguous color blocks of the same color at the top of fromTube
  let count = 0;
  for (let i = fromTube.length - 1; i >= 0; i--) {
    if (fromTube[i] === color) {
      count++;
    } else {
      break;
    }
  }

  const space = 4 - toTube.length;
  const pourCount = Math.min(count, space);

  if (pourCount === 0) return null;

  // Deep clone state
  const nextState = state.map(tube => [...tube]);
  const moving = nextState[from].splice(nextState[from].length - pourCount, pourCount);
  nextState[to].push(...moving);

  return nextState;
}

/**
 * Obtains all legal forward moves.
 * Eliminates redundant "pure group to empty tube" moves to speed up computation
 * and provide clean, non-wasteful hints.
 */
export function getLegalMoves(state: State): Move[] {
  const moves: Move[] = [];
  const n = state.length;
  for (let i = 0; i < n; i++) {
    const fromTube = state[i];
    if (fromTube.length === 0) continue;

    const topColor = fromTube[fromTube.length - 1];
    const isFromPure = fromTube.every(c => c === topColor);

    for (let j = 0; j < n; j++) {
      if (i === j) continue;
      const toTube = state[j];
      if (toTube.length >= 4) continue;

      // If pouring a pure group (all matching blocks) into an empty tube,
      // it's a useless move (it just relocates a partial/full sorted tube to another column).
      if (isFromPure && toTube.length === 0) {
        continue;
      }

      if (toTube.length > 0 && toTube[toTube.length - 1] !== topColor) {
        continue;
      }

      moves.push({ from: i, to: j });
    }
  }
  return moves;
}

interface QueueItem {
  state: State;
  path: Move[];
}

/**
 * Solves the puzzle from the current state using BFS.
 * Finds the absolute shortest sequence of moves to complete the level.
 */
export function solvePuzzle(state: State): Move[] | null {
  const visited = new Set<string>();
  const canonical = getCanonicalState(state);
  visited.add(canonical);

  const queue: QueueItem[] = [{ state, path: [] }];
  let head = 0;

  // Limit search to prevent hangs on huge levels
  const maxStates = 5000;

  while (head < queue.length && queue.length < maxStates) {
    const { state: curState, path } = queue[head++];

    if (isSolved(curState)) {
      return path;
    }

    const moves = getLegalMoves(curState);
    for (const move of moves) {
      const nextState = applyMove(curState, move.from, move.to);
      if (!nextState) continue;

      const nextCanonical = getCanonicalState(nextState);
      if (!visited.has(nextCanonical)) {
        visited.add(nextCanonical);
        queue.push({
          state: nextState,
          path: [...path, move]
        });
      }
    }
  }

  return null;
}

/**
 * Generates a dynamic level containing `colorsCount` colors and `emptyCount` empty tubes.
 * To ensure solvable and satisfying puzzles, it shuffles the solved configuration backwards
 * and ensures the solver can find a path with at least `minSolutionMoves` steps.
 */
export function generateLevel(
  colors: string[],
  colorsCount: number,
  emptyCount: number,
  minSolutionMoves = 5
): { state: State; solution: Move[] } {
  const activeColors = colors.slice(0, colorsCount);
  const tubeCount = colorsCount + emptyCount;

  let attempts = 0;
  while (attempts < 150) {
    attempts++;

    // Start with fully solved tubes
    const initialSolved: State = [];
    for (let i = 0; i < colorsCount; i++) {
      initialSolved.push([activeColors[i], activeColors[i], activeColors[i], activeColors[i]]);
    }
    for (let i = 0; i < emptyCount; i++) {
      initialSolved.push([]);
    }

    // Shuffle by reversing legal-style block distributions
    let curState = initialSolved.map(t => [...t]);
    const numSteps = colorsCount * 15;

    for (let step = 0; step < numSteps; step++) {
      // Find tubes with blocks
      const nonEmpty: number[] = [];
      for (let i = 0; i < tubeCount; i++) {
        if (curState[i].length > 0) nonEmpty.push(i);
      }
      if (nonEmpty.length === 0) break;

      const fromIdx = nonEmpty[Math.floor(Math.random() * nonEmpty.length)];
      const fromTube = curState[fromIdx];
      const color = fromTube[fromTube.length - 1];

      // Count consecutive
      let topCount = 0;
      for (let i = fromTube.length - 1; i >= 0; i--) {
        if (fromTube[i] === color) topCount++;
        else break;
      }

      // Pick random amount of blocks to move
      const k = Math.floor(Math.random() * topCount) + 1;

      // Find dest tubes with space
      const hasSpace: number[] = [];
      for (let i = 0; i < tubeCount; i++) {
        if (i !== fromIdx && curState[i].length + k <= 4) {
          hasSpace.push(i);
        }
      }

      if (hasSpace.length === 0) continue;
      const toIdx = hasSpace[Math.floor(Math.random() * hasSpace.length)];

      const moving = curState[fromIdx].splice(curState[fromIdx].length - k, k);
      curState[toIdx].push(...moving);
    }

    // Filter out states already solved or unsolvable
    if (isSolved(curState)) continue;

    const solution = solvePuzzle(curState);
    if (solution && solution.length >= minSolutionMoves) {
      return { state: curState, solution };
    }
  }

  // Fallback purely randomized array scrambling in case shuffling fails to generate high moves count
  const fallbackState: State = [];
  const allBlocks: string[] = [];
  for (const col of activeColors) {
    for (let i = 0; i < 4; i++) allBlocks.push(col);
  }

  // Fisher-Yates shuffle
  for (let i = allBlocks.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [allBlocks[i], allBlocks[j]] = [allBlocks[j], allBlocks[i]];
  }

  for (let i = 0; i < colorsCount; i++) {
    fallbackState.push(allBlocks.slice(i * 4, (i * 4) + 4));
  }
  for (let i = 0; i < emptyCount; i++) {
    fallbackState.push([]);
  }

  return { state: fallbackState, solution: solvePuzzle(fallbackState) || [] };
}
