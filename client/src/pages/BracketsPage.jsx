import { useEffect, useState } from 'react';
import { api } from '../api/client';
import BracketView from '../components/BracketView';
import StandingsTable from '../components/StandingsTable';

export default function BracketsPage() {
  const [sports, setSports] = useState([]);
  const [selectedSportId, setSelectedSportId] = useState('');
  const [matches, setMatches] = useState([]);
  const [standings, setStandings] = useState([]);
  const [tab, setTab] = useState('bracket');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    api.get('/sports').then((res) => {
      const list = res.sports || [];
      setSports(list);
      if (list[0]) setSelectedSportId(String(list[0].id));
    }).catch(() => {});
  }, []);

  useEffect(() => {
    if (!selectedSportId) return;
    setLoading(true);
    Promise.all([
      api.get(`/matches?sport_id=${selectedSportId}`),
      api.get(`/standings/${selectedSportId}`),
    ])
      .then(([m, s]) => {
        setMatches(m.matches || []);
        setStandings(s.standings || []);
      })
      .catch(() => {
        setMatches([]);
        setStandings([]);
      })
      .finally(() => setLoading(false));
  }, [selectedSportId]);

  const currentSport = sports.find((s) => String(s.id) === selectedSportId);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Brackets & Standings</h1>
          <p className="text-sm text-slate-500">Select a sport to inspect tournament progression and team rankings.</p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <select
            value={selectedSportId}
            onChange={(e) => setSelectedSportId(e.target.value)}
            className="px-3.5 py-2 text-sm rounded-lg border border-slate-300 bg-white font-medium"
          >
            {sports.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name} ({s.format.replace('_', ' ')})
              </option>
            ))}
          </select>

          <div className="inline-flex rounded-lg border border-slate-200 bg-white p-1">
            <button
              onClick={() => setTab('bracket')}
              className={`px-3 py-1.5 text-sm font-medium rounded-md transition ${
                tab === 'bracket' ? 'bg-crimson-800 text-white' : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              Bracket
            </button>
            <button
              onClick={() => setTab('standings')}
              className={`px-3 py-1.5 text-sm font-medium rounded-md transition ${
                tab === 'standings' ? 'bg-crimson-800 text-white' : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              Standings
            </button>
          </div>
        </div>
      </div>

      {currentSport && (
        <div className="text-xs text-slate-500 uppercase tracking-wider font-semibold">
          {currentSport.category} · Format: {currentSport.format.replace('_', ' ')}
        </div>
      )}

      {loading ? (
        <div className="text-center py-12 text-slate-500">Loading tournament data...</div>
      ) : tab === 'bracket' ? (
        <BracketView matches={matches} />
      ) : (
        <StandingsTable standings={standings} />
      )}
    </div>
  );
}
