
import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Tooltip,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  LineChart,
  Line,
} from 'recharts';

import './GameDashboard_2026.css';

// ======================================================
// CONFIGURAÇÕES
// ======================================================

const JSON_URL = `${process.env.PUBLIC_URL || ''}/Data/jogos_2026.json`;

const COLORS = [
  '#8b5cf6',
  '#f59e0b',
  '#38bdf8',
  '#64748b',
  '#34d399',
  '#f472b6',
];

const formatNumber = (value) =>
  new Intl.NumberFormat('pt-BR', {
    maximumFractionDigits: 1,
  }).format(value);

const formatHours = (value) => `${formatNumber(value)}h`;

// ======================================================
// TRATAMENTO E NORMALIZAÇÃO DOS DADOS
// ======================================================

const clean = (value) => String(value ?? '').trim();

const normalize = (value) =>
  clean(value)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();

function parseHours(value) {
  const raw = clean(value).replace(',', '.');

  if (!raw || raw === '-') return null;

  const number = Number(raw);

  return Number.isFinite(number) && number >= 0
    ? number
    : null;
}

function parseDate(value) {
  const raw = clean(value);

  if (!raw || raw === '-' || raw === '0') return null;

  const match = raw.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);

  if (!match) return null;

  const [, day, month, year] = match;

  const date = new Date(
    Number(year),
    Number(month) - 1,
    Number(day)
  );

  // Evita datas inválidas, como 32/01/2026.
  if (
    date.getDate() !== Number(day) ||
    date.getMonth() !== Number(month) - 1 ||
    date.getFullYear() !== Number(year)
  ) {
    return null;
  }

  return date;
}

function normalizePlatform(value) {
  const platform = normalize(value).replace(/\s+/g, ' ');

  if (!platform || platform === '-') return 'Não informada';

  if (platform.includes('steam') || platform.includes('stema')) {
    return 'Steam / PC';
  }

  if (platform.includes('gamepass') || platform.includes('game pass')) {
    return 'Game Pass / PC';
  }

  if (platform.includes('r36')) return 'R36';

  if (platform.includes('recomp')) return 'Recomp';

  return clean(value).replace(/\s+/g, ' ');
}

function normalizeStatus(value) {
  const status = normalize(value);

  if (status === 'concluido') return 'Concluído';

  if (status === 'pausado') return 'Pausado';

  if (
    status === 'jogando' ||
    status === 'em andamento'
  ) {
    return 'Em andamento';
  }

  return 'Sem situação';
}

function normalizeGame(game) {
  const inicioDate = parseDate(game.inicio);
  const terminoDate = parseDate(game.termino);

  return {
    ...game,

    nome: clean(game.nome) || 'Jogo sem nome',

    horas: parseHours(game['Horas De Jogo']),

    inicioDate,
    terminoDate,

    plataformaNormalizada: normalizePlatform(game.plataforma),

    statusNormalizado: normalizeStatus(game.situacao),

    notaNumerica: (clean(game.nota).match(/★/g) || []).length,

    replaySim: ['sim', 'yes', 'true'].includes(
      normalize(game.replay)
    ),

    // Para os filtros, utiliza a data de conclusão
    // quando disponível; caso contrário, utiliza o início.
    dataReferencia: terminoDate || inicioDate,
  };
}

// ======================================================
// CÁLCULO DAS ESTATÍSTICAS
// ======================================================

function calculateGameStatistics(games = []) {
  const normalizedGames = games.map(normalizeGame);

  const completed = normalizedGames.filter(
    (game) => game.statusNormalizado === 'Concluído'
  );

  const paused = normalizedGames.filter(
    (game) => game.statusNormalizado === 'Pausado'
  );

  const inProgress = normalizedGames.filter(
    (game) => game.statusNormalizado === 'Em andamento'
  );

  const definedStatus = normalizedGames.filter(
    (game) => game.statusNormalizado !== 'Sem situação'
  );

  const gamesWithHours = normalizedGames.filter(
    (game) => game.horas !== null
  );

  const totalHours = gamesWithHours.reduce(
    (total, game) => total + game.horas,
    0
  );

  const ratedCompleted = completed.filter(
    (game) => game.notaNumerica > 0
  );

  const ratingAverage = ratedCompleted.length
    ? ratedCompleted.reduce(
        (total, game) => total + game.notaNumerica,
        0
      ) / ratedCompleted.length
    : 0;

  // --------------------------------------------------
  // SITUAÇÃO DOS JOGOS
  // --------------------------------------------------

  const statusOrder = [
    'Concluído',
    'Pausado',
    'Em andamento',
    'Sem situação',
  ];

  const statusChart = statusOrder
    .map((name) => ({
      name,
      value: normalizedGames.filter(
        (game) => game.statusNormalizado === name
      ).length,
    }))
    .filter((item) => item.value > 0);

  // --------------------------------------------------
  // PLATAFORMAS
  // --------------------------------------------------

  const platformMap = new Map();

  normalizedGames.forEach((game) => {
    const platform = game.plataformaNormalizada;

    const current = platformMap.get(platform) || {
      plataforma: platform,
      jogos: 0,
      horas: 0,
    };

    current.jogos += 1;
    current.horas += game.horas ?? 0;

    platformMap.set(platform, current);
  });

  const platformChart = [...platformMap.values()].sort(
    (a, b) => b.horas - a.horas || b.jogos - a.jogos
  );

  // --------------------------------------------------
  // CONCLUSÕES POR MÊS
  // --------------------------------------------------

  const monthMap = new Map();

  completed.forEach((game) => {
    const date = game.terminoDate || game.inicioDate;

    if (!date) return;

    const key = `${date.getFullYear()}-${String(
      date.getMonth() + 1
    ).padStart(2, '0')}`;

    const label = date.toLocaleDateString('pt-BR', {
      month: 'short',
      year: '2-digit',
    });

    const current = monthMap.get(key) || {
      mes: label,
      jogos: 0,
      horas: 0,
      sort: key,
    };

    current.jogos += 1;
    current.horas += game.horas ?? 0;

    monthMap.set(key, current);
  });

  const monthlyChart = [...monthMap.values()].sort(
    (a, b) => a.sort.localeCompare(b.sort)
  );

  // --------------------------------------------------
  // DIFICULDADE
  // --------------------------------------------------

  const difficultyMap = new Map();

  completed.forEach((game) => {
    const difficulty = clean(game.dificuldade).toUpperCase();

    if (!difficulty || difficulty === '-') return;

    difficultyMap.set(
      difficulty,
      (difficultyMap.get(difficulty) || 0) + 1
    );
  });

  const difficultyChart = [...difficultyMap.entries()]
    .map(([name, value]) => ({ name, value }))
    .sort((a, b) => a.name.localeCompare(b.name));

  // --------------------------------------------------
  // RANKING
  // --------------------------------------------------

  const topGames = [...gamesWithHours]
    .filter((game) => game.horas > 0)
    .sort((a, b) => b.horas - a.horas)
    .slice(0, 5);

  // --------------------------------------------------
  // RESULTADO
  // --------------------------------------------------

  return {
    games: normalizedGames,

    totalGames: normalizedGames.length,

    completedCount: completed.length,

    pausedCount: paused.length,

    inProgressCount: inProgress.length,

    undefinedCount: normalizedGames.filter(
      (game) => game.statusNormalizado === 'Sem situação'
    ).length,

    totalHours,

    completionRate: definedStatus.length
      ? (completed.length / definedStatus.length) * 100
      : 0,

    completionDenominator: definedStatus.length,

    averageHours: gamesWithHours.length
      ? totalHours / gamesWithHours.length
      : 0,

    ratingAverage,

    ratedCount: ratedCompleted.length,

    replayCount: normalizedGames.filter(
      (game) => game.replaySim
    ).length,

    statusChart,

    platformChart,

    monthlyChart,

    difficultyChart,

    topGames,
  };
}

// ======================================================
// COMPONENTES VISUAIS
// ======================================================

function StatCard({ label, value, detail, accent }) {
  return (
    <article
      className="gd-stat-card"
      style={{ '--accent': accent }}
    >
      <span className="gd-stat-label">{label}</span>

      <strong className="gd-stat-value">{value}</strong>

      <span className="gd-stat-detail">{detail}</span>
    </article>
  );
}

function ChartCard({ title, subtitle, children, className = '' }) {
  return (
    <section className={`gd-panel ${className}`}>
      <div className="gd-panel-heading">
        <div>
          <h2>{title}</h2>
          {subtitle && <p>{subtitle}</p>}
        </div>
      </div>

      {children}
    </section>
  );
}

// ======================================================
// DASHBOARD PRINCIPAL
// ======================================================

export default function GameDashboard_2026({ games: gamesProp }) {
  const navigate = useNavigate();
  const [gamesFromJson, setGamesFromJson] = useState([]);

  const [loading, setLoading] = useState(true);

  const [error, setError] = useState(null);

  const [year, setYear] = useState('todos');

  // --------------------------------------------------
  // CARREGAMENTO DO JSON
  // --------------------------------------------------

  useEffect(() => {
    // Caso os jogos sejam enviados pelo componente pai,
    // utiliza diretamente os dados recebidos.

    if (Array.isArray(gamesProp)) {
      setLoading(false);
      setError(null);
      return;
    }

    const controller = new AbortController();

    async function loadGames() {
      try {
        setLoading(true);
        setError(null);

        const response = await fetch(JSON_URL, {
          signal: controller.signal,
        });

        if (!response.ok) {
          throw new Error(
            `Não foi possível acessar o JSON. Código: ${response.status}`
          );
        }

        const data = await response.json();

        if (!Array.isArray(data)) {
          throw new Error(
            'O arquivo JSON não contém uma lista válida de jogos.'
          );
        }

        setGamesFromJson(data);
      } catch (err) {
        if (err.name === 'AbortError') return;

        console.error('Erro ao carregar jogos:', err);

        setError(err.message);
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    loadGames();

    return () => controller.abort();
  }, [gamesProp]);

  // --------------------------------------------------
  // DADOS UTILIZADOS
  // --------------------------------------------------

  const games = Array.isArray(gamesProp)
    ? gamesProp
    : gamesFromJson;

  const stats = useMemo(
    () => calculateGameStatistics(games),
    [games]
  );

  // --------------------------------------------------
  // FILTROS DE ANO
  // --------------------------------------------------

  const years = useMemo(() => {
    return [
      ...new Set(
        stats.games
          .map((game) => game.dataReferencia?.getFullYear())
          .filter(Boolean)
      ),
    ].sort((a, b) => b - a);
  }, [stats.games]);

  const filteredGames = useMemo(() => {
    if (year === 'todos') return stats.games;

    return stats.games.filter(
      (game) =>
        game.dataReferencia?.getFullYear() === Number(year)
    );
  }, [stats.games, year]);

  const visibleStats = useMemo(
    () => calculateGameStatistics(filteredGames),
    [filteredGames]
  );

  // --------------------------------------------------
  // DADOS DOS GRÁFICOS
  // --------------------------------------------------

  const pieData = visibleStats.statusChart;

  const platformData = visibleStats.platformChart.filter(
    (item) => item.horas > 0 || item.jogos > 0
  );

  // --------------------------------------------------
  // CARREGAMENTO E ERRO
  // --------------------------------------------------

  if (loading) {
    return (
      <main className="game-dashboard">
        <section className="gd-empty">
          Carregando estatísticas dos jogos...
        </section>
      </main>
    );
  }

  if (error) {
    return (
      <main className="game-dashboard">
        <section className="gd-empty">
          <h2>Erro ao carregar o Dashboard</h2>

          <p>{error}</p>

          <p>
            Verifique se o arquivo existe em
            {' '}public/Data/jogos_2026.json.
          </p>

          <button
            type="button"
            onClick={() => window.location.reload()}
          >
            Tentar novamente
          </button>
        </section>
      </main>
    );
  }

  // --------------------------------------------------
  // RENDERIZAÇÃO
  // --------------------------------------------------

  return (
    <main className="game-dashboard">

      {/* CABEÇALHO */}

      
<header className="gd-header">

  <div>
    <button
      className="gd-back-button"
      type="button"
      onClick={() => navigate('/')}
    >
      ← Voltar para Home
    </button>

    <span className="gd-eyebrow">
      CENTRAL DE ESTATÍSTICAS
    </span>

    <h1>Meu Dashboard Gamer</h1>

    <p>
      Acompanhe suas jornadas, conquistas e tempo
      dedicado aos jogos.
    </p>
  </div>

  <label className="gd-filter">
    <span>Período</span>

    <select
      value={year}
      onChange={(event) => setYear(event.target.value)}
    >
      <option value="todos">Todo o histórico</option>

      {years.map((item) => (
        <option key={item} value={item}>
          {item}
        </option>
      ))}
    </select>
  </label>

</header>

{visibleStats.totalGames === 0 ? (

  <section className="gd-empty">
    Nenhum jogo encontrado para este período.
  </section>

) : (

  <>

          {/* INDICADORES */}

          <section className="gd-stats-grid">

            <StatCard
              label="TEMPO JOGADO"
              value={formatHours(visibleStats.totalHours)}
              detail="Soma das horas informadas"
              accent="#a78bfa"
            />

            <StatCard
              label="TAXA DE CONCLUSÃO"
              value={`${formatNumber(visibleStats.completionRate)}%`}
              detail={`${visibleStats.completedCount} de ${visibleStats.completionDenominator} com situação definida`}
              accent="#34d399"
            />

            <StatCard
              label="JOGOS REGISTRADOS"
              value={visibleStats.totalGames}
              detail={`${visibleStats.pausedCount} pausados`}
              accent="#38bdf8"
            />

            <StatCard
              label="MÉDIA DE AVALIAÇÃO"
              value={
                visibleStats.ratedCount
                  ? `${formatNumber(visibleStats.ratingAverage)}/5`
                  : '—'
              }
              detail={`${visibleStats.ratedCount} jogos concluídos avaliados`}
              accent="#fbbf24"
            />

          </section>

          {/* GRÁFICOS PRINCIPAIS */}

          <section className="gd-chart-grid">

            {/* SITUAÇÃO */}

            <ChartCard
              title="Situação dos jogos"
              subtitle="Distribuição do seu catálogo"
            >

              <div className="gd-chart gd-donut-wrap">

                <ResponsiveContainer width="100%" height="100%">

                  <PieChart>

                    <Pie
                      data={pieData}
                      dataKey="value"
                      nameKey="name"
                      innerRadius="58%"
                      outerRadius="82%"
                      paddingAngle={3}
                      stroke="none"
                    >

                      {pieData.map((entry, index) => (
                        <Cell
                          key={entry.name}
                          fill={COLORS[index % COLORS.length]}
                        />
                      ))}

                    </Pie>

                    <Tooltip
                      contentStyle={{
                        background: '#171923',
                        border: '1px solid #303344',
                        borderRadius: 10,
                        color: '#f8fafc',
                      }}
                    />

                  </PieChart>

                </ResponsiveContainer>

                <div className="gd-donut-center">
                  <strong>{visibleStats.totalGames}</strong>
                  <span>jogos</span>
                </div>

              </div>

              <div className="gd-legend">

                {pieData.map((item, index) => (
                  <div key={item.name}>

                    <i
                      style={{
                        background: COLORS[index % COLORS.length],
                      }}
                    />

                    <span>{item.name}</span>

                    <b>{item.value}</b>

                  </div>
                ))}

              </div>

            </ChartCard>

            {/* JOGOS POR PLATAFORMA */}

            <ChartCard
              title="Jogos por plataforma"
              subtitle="Quantidade de títulos em cada plataforma"
            >

              <div className="gd-chart">

                <ResponsiveContainer width="100%" height="100%">

                  <BarChart
                    data={platformData}
                    layout="vertical"
                    margin={{
                      top: 5,
                      right: 16,
                      left: 12,
                      bottom: 5,
                    }}
                  >

                    <CartesianGrid
                      stroke="#292d3b"
                      strokeDasharray="3 3"
                      horizontal={false}
                    />

                    <XAxis
                      type="number"
                      allowDecimals={false}
                      stroke="#85899b"
                    />

                    <YAxis
                      type="category"
                      dataKey="plataforma"
                      width={105}
                      stroke="#a5a8b7"
                      tick={{ fontSize: 11 }}
                    />

                    <Tooltip
                      contentStyle={{
                        background: '#171923',
                        border: '1px solid #303344',
                        borderRadius: 10,
                        color: '#f8fafc',
                      }}
                    />

                    <Bar
                      dataKey="jogos"
                      name="Jogos"
                      fill="#8b5cf6"
                      radius={[0, 6, 6, 0]}
                      barSize={22}
                    />

                  </BarChart>

                </ResponsiveContainer>

              </div>

            </ChartCard>

            {/* CONCLUSÕES POR MÊS */}

            <ChartCard
              title="Conclusões ao longo do tempo"
              subtitle="Jogos finalizados por mês"
            >

              <div className="gd-chart gd-chart-wide">

                <ResponsiveContainer width="100%" height="100%">

                  <LineChart
                    data={visibleStats.monthlyChart}
                    margin={{
                      top: 10,
                      right: 12,
                      left: -18,
                      bottom: 4,
                    }}
                  >

                    <CartesianGrid
                      stroke="#292d3b"
                      strokeDasharray="3 3"
                    />

                    <XAxis
                      dataKey="mes"
                      stroke="#85899b"
                      tick={{ fontSize: 11 }}
                    />

                    <YAxis
                      allowDecimals={false}
                      stroke="#85899b"
                    />

                    <Tooltip
                      contentStyle={{
                        background: '#171923',
                        border: '1px solid #303344',
                        borderRadius: 10,
                        color: '#f8fafc',
                      }}
                    />

                    <Line
                      type="monotone"
                      dataKey="jogos"
                      name="Jogos concluídos"
                      stroke="#34d399"
                      strokeWidth={3}
                      dot={{
                        r: 4,
                        fill: '#34d399',
                      }}
                      activeDot={{ r: 6 }}
                    />

                  </LineChart>

                </ResponsiveContainer>

              </div>

            </ChartCard>

            {/* HORAS POR PLATAFORMA */}

            <ChartCard
              title="Horas por plataforma"
              subtitle="Onde você investiu mais tempo"
            >

              <div className="gd-chart">

                <ResponsiveContainer width="100%" height="100%">

                  <BarChart
                    data={platformData}
                    margin={{
                      top: 10,
                      right: 12,
                      left: -8,
                      bottom: 5,
                    }}
                  >

                    <CartesianGrid
                      stroke="#292d3b"
                      strokeDasharray="3 3"
                      vertical={false}
                    />

                    <XAxis
                      dataKey="plataforma"
                      stroke="#85899b"
                      tick={{ fontSize: 10 }}
                      interval={0}
                    />

                    <YAxis stroke="#85899b" />

                    <Tooltip
                      formatter={(value) => formatHours(value)}
                      contentStyle={{
                        background: '#171923',
                        border: '1px solid #303344',
                        borderRadius: 10,
                        color: '#f8fafc',
                      }}
                    />

                    <Bar
                      dataKey="horas"
                      name="Horas"
                      fill="#38bdf8"
                      radius={[6, 6, 0, 0]}
                    />

                  </BarChart>

                </ResponsiveContainer>

              </div>

            </ChartCard>

          </section>

          {/* RANKING E DIFICULDADE */}

          <section className="gd-bottom-grid">

            <ChartCard
              title="Maiores jornadas"
              subtitle="Seus cinco jogos com mais horas"
            >

              <div className="gd-ranking">

                {visibleStats.topGames.length > 0 ? (

                  visibleStats.topGames.map((game, index) => (

                    <div
                      className="gd-ranking-row"
                      key={`${game.nome}-${index}`}
                    >

                      <span className="gd-rank">
                        {String(index + 1).padStart(2, '0')}
                      </span>

                      <span className="gd-game-name">
                        {game.nome}
                      </span>

                      <strong>
                        {formatHours(game.horas)}
                      </strong>

                    </div>

                  ))

                ) : (

                  <p className="gd-muted">
                    Nenhuma hora registrada.
                  </p>

                )}

              </div>

            </ChartCard>

            <ChartCard
              title="Dificuldade"
              subtitle="Classificação dos jogos concluídos"
            >

              <div className="gd-difficulty">

                {visibleStats.difficultyChart.length > 0 ? (

                  visibleStats.difficultyChart.map((item) => {

                    const maxValue = Math.max(
                      ...visibleStats.difficultyChart.map(
                        (entry) => entry.value
                      )
                    );

                    return (

                      <div
                        className="gd-difficulty-row"
                        key={item.name}
                      >

                        <span>{item.name}</span>

                        <div>
                          <i
                            style={{
                              width: `${
                                (item.value / maxValue) * 100
                              }%`,
                            }}
                          />
                        </div>

                        <b>{item.value}</b>

                      </div>

                    );

                  })

                ) : (

                  <p className="gd-muted">
                    Sem dificuldades registradas.
                  </p>

                )}

              </div>

            </ChartCard>

          </section>

          {/* RODAPÉ */}

          <footer className="gd-footer">

            Estatísticas calculadas automaticamente a partir
            dos dados cadastrados.

            Campos sem informação não são contabilizados como
            zero, exceto quando o valor informado é explicitamente 0.

            <br />

            Jogos registrados: {visibleStats.totalGames} |
            Jogos concluídos: {visibleStats.completedCount} |
            Replays: {visibleStats.replayCount}

          </footer>

        </>

      )}

    </main>
  );
}
