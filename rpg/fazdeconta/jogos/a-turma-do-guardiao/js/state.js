export const lobbyState = {
  playerCount: 5,
  roleChoice: 'random',
  heroChoice: 'random',
  speed: 'slow'
};

export const SPEED_MULTIPLIER = {
  slow: 2.3,
  normal: 1.2,
  fast: 0.65
};

export let G = null;

export function setGameState(newState) {
  G = newState;
}

export function sleep(ms) {
  const mult = SPEED_MULTIPLIER[lobbyState.speed] || 2.3;
  return new Promise(resolve => setTimeout(resolve, Math.round(ms * mult)));
}
