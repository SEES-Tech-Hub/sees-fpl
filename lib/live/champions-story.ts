// The football champions' story: their record, every match told from their
// side, and who scored, made and won the games. Plain functions over fixtures
// and match events (loaded in champions.ts), so every number on the champions
// intro and highlights page comes from what the console recorded.

export type StoryFixture = {
  id: string;
  stage: string;
  status: string;
  kickoffAt: string;
  homeTeamId: string | null;
  awayTeamId: string | null;
  homeYear: number | null;
  awayYear: number | null;
  homeScore: number | null;
  awayScore: number | null;
  homeShootout: number | null;
  awayShootout: number | null;
  winnerTeamId: string | null;
};

export type StoryEvent = {
  fixtureId: string;
  type: string;
  teamId: string | null;
  playerId: string | null;
  playerName: string | null;
  otherPlayerName: string | null;
  isPenalty: boolean;
  isOwnGoal: boolean;
  scored: boolean | null;
  minute: number | null;
};

export type StoryPlayer = { id: string; name: string; position: string; photoUrl: string | null };

export type StoryGoal = {
  ours: boolean;
  minute: number | null;
  scorer: string | null;
  assist: string | null;
  penalty: boolean;
  ownGoal: boolean;
  /** The score from the champions' side once this goal went in. */
  after: [number, number];
};

export type MatchKind = "final" | "thrashing" | "comeback" | "fightback" | "draw" | "win" | "loss";

export type MatchStory = {
  fixtureId: string;
  stage: string;
  kickoffAt: string;
  opponentYear: number | null;
  goalsFor: number;
  goalsAgainst: number;
  result: "won" | "drawn" | "lost";
  /** A draw settled on penalties counts as won here. */
  wonOnPens: boolean;
  shootout: { for: number; against: number; kicks: { ours: boolean; scored: boolean }[] } | null;
  goals: StoryGoal[];
  motm: string | null;
  /** The most goals the champions were ever behind by. */
  maxDeficit: number;
  kind: MatchKind;
};

export type Leader = { name: string; playerId: string | null; count: number };

export type ChampionsStory = {
  teamId: string;
  year: number;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  goalsFor: number;
  goalsAgainst: number;
  cleanSheets: number;
  matches: MatchStory[];
  final: MatchStory | null;
  scorers: Leader[];
  assisters: Leader[];
  motm: Leader[];
  squad: StoryPlayer[];
};

const DONE = new Set(["full_time", "walkover"]);

/** The event's champion: the winner of its played final, or null while it isn't decided. */
export function championOf(fixtures: StoryFixture[]): string | null {
  const final = fixtures.find((f) => f.stage === "final" && DONE.has(f.status) && f.winnerTeamId);
  return final?.winnerTeamId ?? null;
}

export function matchStory(f: StoryFixture, teamId: string, events: StoryEvent[]): MatchStory {
  const home = f.homeTeamId === teamId;
  const goalsFor = (home ? f.homeScore : f.awayScore) ?? 0;
  const goalsAgainst = (home ? f.awayScore : f.homeScore) ?? 0;
  const mine = events.filter((e) => e.fixtureId === f.id);

  let us = 0;
  let them = 0;
  let maxDeficit = 0;
  const goals: StoryGoal[] = [];
  for (const e of mine) {
    if (e.type !== "goal") continue;
    const ours = e.teamId === teamId;
    if (ours) us += 1;
    else them += 1;
    maxDeficit = Math.max(maxDeficit, them - us);
    goals.push({
      ours,
      minute: e.minute,
      scorer: e.playerName,
      assist: e.isOwnGoal ? null : e.otherPlayerName,
      penalty: e.isPenalty,
      ownGoal: e.isOwnGoal,
      after: [us, them],
    });
  }

  const kicks = mine.filter((e) => e.type === "shootout_kick").map((e) => ({ ours: e.teamId === teamId, scored: !!e.scored }));
  const pensFor = home ? f.homeShootout : f.awayShootout;
  const pensAgainst = home ? f.awayShootout : f.homeShootout;
  const shootout = pensFor !== null && pensAgainst !== null && kicks.length > 0 ? { for: pensFor, against: pensAgainst, kicks } : null;

  const result = goalsFor > goalsAgainst ? "won" : goalsFor < goalsAgainst ? "lost" : "drawn";
  const wonOnPens = result === "drawn" && f.winnerTeamId === teamId;
  const motmEvent = mine.find((e) => e.type === "man_of_the_match");

  let kind: MatchKind;
  if (f.stage === "final") kind = "final";
  else if (result === "lost") kind = "loss";
  else if (result === "won" && goalsFor - goalsAgainst >= 4) kind = "thrashing";
  else if (result === "won" && maxDeficit > 0) kind = "comeback";
  else if (result === "drawn" && maxDeficit > 0) kind = "fightback";
  else kind = result === "won" ? "win" : "draw";

  return {
    fixtureId: f.id,
    stage: f.stage,
    kickoffAt: f.kickoffAt,
    opponentYear: home ? f.awayYear : f.homeYear,
    goalsFor,
    goalsAgainst,
    result,
    wonOnPens,
    shootout,
    goals,
    motm: motmEvent?.playerName ?? null,
    maxDeficit,
    kind,
  };
}

function leaders(names: (readonly [string | null, string | null])[]): Leader[] {
  const counts = new Map<string, Leader>();
  for (const [name, playerId] of names) {
    if (!name) continue;
    const key = playerId ?? name;
    const row = counts.get(key) ?? { name, playerId, count: 0 };
    row.count += 1;
    counts.set(key, row);
  }
  return [...counts.values()].sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
}

/** The champions' story, or null when no final has been decided. */
export function buildChampionsStory(input: {
  fixtures: StoryFixture[];
  events: StoryEvent[];
  squad: StoryPlayer[];
}): ChampionsStory | null {
  const teamId = championOf(input.fixtures);
  if (!teamId) return null;
  const played = input.fixtures
    .filter((f) => DONE.has(f.status) && (f.homeTeamId === teamId || f.awayTeamId === teamId))
    .sort((a, b) => a.kickoffAt.localeCompare(b.kickoffAt));
  const ids = new Set(played.map((f) => f.id));
  const events = input.events.filter((e) => ids.has(e.fixtureId));
  const matches = played.map((f) => matchStory(f, teamId, events));
  const finalFixture = played.find((f) => f.stage === "final");
  const year = (finalFixture?.homeTeamId === teamId ? finalFixture.homeYear : finalFixture?.awayYear) ?? 0;

  const ours = events.filter((e) => e.teamId === teamId);
  return {
    teamId,
    year,
    played: matches.length,
    won: matches.filter((m) => m.result === "won").length,
    drawn: matches.filter((m) => m.result === "drawn").length,
    lost: matches.filter((m) => m.result === "lost").length,
    goalsFor: matches.reduce((n, m) => n + m.goalsFor, 0),
    goalsAgainst: matches.reduce((n, m) => n + m.goalsAgainst, 0),
    cleanSheets: matches.filter((m) => m.goalsAgainst === 0).length,
    matches,
    final: matches.find((m) => m.kind === "final") ?? null,
    scorers: leaders(ours.filter((e) => e.type === "goal" && !e.isOwnGoal).map((e) => [e.playerName, e.playerId] as const)),
    assisters: leaders(ours.filter((e) => e.type === "goal" && !e.isOwnGoal).map((e) => [e.otherPlayerName, null] as const)),
    // Man of the match has no team on some events, so look for the player in the squad.
    motm: leaders(
      events
        .filter((e) => e.type === "man_of_the_match" && (e.teamId === teamId || input.squad.some((p) => p.id === e.playerId)))
        .map((e) => [e.playerName, e.playerId] as const),
    ),
    squad: input.squad,
  };
}
