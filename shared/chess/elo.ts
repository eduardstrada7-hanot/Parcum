export const STARTING_ELO = 1200;
export const CHESS_WIN_XP = 120;
export const CHESS_DRAW_XP = 40;
export const CHESS_LOSS_XP = 15;

export function expectedScore(rating: number, opponent: number): number {
  return 1 / (1 + 10 ** ((opponent - rating) / 400));
}

export function nextElo(rating: number, opponent: number, score: 0 | 0.5 | 1, k = 32): number {
  return Math.round(rating + k * (score - expectedScore(rating, opponent)));
}

export function chessWinAnnouncement(input: {
  username: string;
  opponent: string;
  kind: 'ai' | 'multi';
  parkName: string;
  xp: number;
  elo: number;
}): string {
  if (input.kind === 'multi') {
    return `♟️🏆 @${input.username} defeated @${input.opponent} in Multiplayer 3D Park Chess!`;
  }
  return `♟️🏆 @${input.username} won a 3D Park Chess match vs. ${input.opponent} at ${input.parkName} (+${input.xp} XP · ELO ${input.elo})!`;
}
