const clean = (value) => String(value ?? '').trim();
const normalize = (value) => clean(value)
  .normalize('NFD')
  .replace(/[\u0300-\u036f]/g, '')
  .toLowerCase();

export function parseHours(value) {
  const raw = clean(value).replace(',', '.');
  if (!raw || raw === '-') return null;
  const number = Number(raw);
  return Number.isFinite(number) && number >= 0 ? number : null;
}

export function parseDate(value) {
  const raw = clean(value);
  if (!raw || raw === '-') return null;
  const match = raw.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (!match) return null;
  const [, day, month, year] = match;
  return new Date(Number(year), Number(month) - 1, Number(day));
}

export function normalizePlatform(value) {
  const platform = normalize(value).replace(/\s+/g, ' ');
  if (!platform || platform === '-') return 'Não informada';
  if (platform.includes('steam') || platform.includes('stema')) return 'Steam / PC';
  if (platform.includes('gamepass') || platform.includes('game pass')) return 'Game Pass / PC';
  if (platform.includes('r36')) return 'R36';
  if (platform.includes('recomp')) return 'Recomp';
  return clean(value).replace(/\s+/g, ' ');
}

export function normalizeStatus(value) {
  const status = normalize(value);
  if (status === 'concluido') return 'Concluído';
  if (status === 'pausado') return 'Pausado';
  if (status === 'jogando' || status === 'em andamento') return 'Em andamento';
  return 'Sem situação';
}

export function calculateGameStatistics(games = []) {
  const normalizedGames = games.map((game) => ({
    ...game,
    nome: clean(game.nome) || 'Jogo sem nome',
    horas: parseHours(game['Horas De Jogo']),
    plataformaNormalizada: normalizePlatform(game.plataforma),
    statusNormalizado: normalizeStatus(game.situacao),
    inicioDate: parseDate(game.inicio),
    terminoDate: parseDate(game.termino),
    notaNumerica: (clean(game.nota).match(/★/g) || []).length,
    replaySim: ['sim', 'yes', 'true'].includes(normalize(game.replay)),
  }));

  const completed = normalizedGames.filter((game) => game.statusNormalizado === 'Concluído');
  const definedStatus = normalizedGames.filter((game) => game.statusNormalizado !== 'Sem situação');
  const gamesWithHours = normalizedGames.filter((game) => game.horas !== null);
  const totalHours = gamesWithHours.reduce((sum, game) => sum + game.horas, 0);
  const ratedCompleted = completed.filter((game) => game.notaNumerica > 0);
  const ratingAverage = ratedCompleted.length
    ? ratedCompleted.reduce((sum, game) => sum + game.notaNumerica, 0) / ratedCompleted.length
    : 0;

  const statusOrder = ['Concluído', 'Pausado', 'Em andamento', 'Sem situação'];
  const statusChart = statusOrder
    .map((name) => ({ name, value: normalizedGames.filter((game) => game.statusNormalizado === name).length }))
    .filter((item) => item.value > 0);

  const platformMap = new Map();
  normalizedGames.forEach((game) => {
    const current = platformMap.get(game.plataformaNormalizada) || { plataforma: game.plataformaNormalizada, jogos: 0, horas: 0 };
    current.jogos += 1;
    current.horas += game.horas ?? 0;
    platformMap.set(game.plataformaNormalizada, current);
  });
  const platformChart = [...platformMap.values()].sort((a, b) => b.horas - a.horas || b.jogos - a.jogos);

  const monthMap = new Map();
  completed.forEach((game) => {
    const date = game.terminoDate || game.inicioDate;
    if (!date) return;
    const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
    const label = date.toLocaleDateString('pt-BR', { month: 'short', year: '2-digit' });
    const current = monthMap.get(key) || { mes: label, jogos: 0, horas: 0, sort: key };
    current.jogos += 1;
    current.horas += game.horas ?? 0;
    monthMap.set(key, current);
  });
  const monthlyChart = [...monthMap.values()].sort((a, b) => a.sort.localeCompare(b.sort));

  const difficultyMap = new Map();
  completed.forEach((game) => {
    const difficulty = clean(game.dificuldade).toUpperCase();
    if (!difficulty || difficulty === '-') return;
    difficultyMap.set(difficulty, (difficultyMap.get(difficulty) || 0) + 1);
  });
  const difficultyChart = [...difficultyMap.entries()]
    .map(([name, value]) => ({ name, value }))
    .sort((a, b) => a.name.localeCompare(b.name));

  return {
    games: normalizedGames,
    totalGames: normalizedGames.length,
    completedCount: completed.length,
    pausedCount: normalizedGames.filter((game) => game.statusNormalizado === 'Pausado').length,
    inProgressCount: normalizedGames.filter((game) => game.statusNormalizado === 'Em andamento').length,
    undefinedCount: normalizedGames.filter((game) => game.statusNormalizado === 'Sem situação').length,
    totalHours,
    completionRate: definedStatus.length ? (completed.length / definedStatus.length) * 100 : 0,
    completionDenominator: definedStatus.length,
    averageHours: gamesWithHours.length ? totalHours / gamesWithHours.length : 0,
    ratingAverage,
    ratedCount: ratedCompleted.length,
    replayCount: normalizedGames.filter((game) => game.replaySim).length,
    statusChart,
    platformChart,
    monthlyChart,
    difficultyChart,
    topGames: [...gamesWithHours].sort((a, b) => b.horas - a.horas).slice(0, 5),
    longestGame: [...gamesWithHours].sort((a, b) => b.horas - a.horas)[0] || null,
  };
}
