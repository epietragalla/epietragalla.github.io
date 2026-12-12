export const lobbyState = {
  playerCount: 5,
  roleChoice: 'random',
  heroChoice: 'random',
  speed: 'slow'
};

export const SPEED_MULTIPLIER = {
  slow: 3.4,
  normal: 1.4,
  fast: 0.7
};

export let G = null;

export function setGameState(newState) {
  G = newState;
}

export function sleep(ms) {
  const mult = SPEED_MULTIPLIER[lobbyState.speed] || 3.4;
  return new Promise(resolve => setTimeout(resolve, Math.round(ms * mult)));
}