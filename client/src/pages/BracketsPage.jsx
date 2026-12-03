import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Users } from 'lucide-react';
import { api } from '../api/client';
import PageHeader from '../components/PageHeader';
import StatusBadge from '../components/StatusBadge';
import BracketView from '../components/BracketView';
import StandingsTable from '../components/StandingsTable';
import { SkeletonGrid } from '../components/LoadingState';

export default function BracketsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [sports, setSports] = useState([]);
  const [selectedSportId, setSelectedSportId] = useState(searchParams.get('sport_id') || '');
  const [matches, setMatches] = useState([]);
  const [standings, setStandings] = useState([]);
  const [tab, setTab] = useState(searchParams.get('tab') === 'standings' ? 'standings' : 'bracket');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    api
      .get('/sports')
      .then((res) => {
        const list = res.sports || [];
        setSports(list);
        const paramId = searchParams.get('sport_id');
        if (paramId && list.some((s) => String(s.id) === paramId)) {
          setSelectedSportId(paramId);
        } else if (list[0]) {
          setSelectedSportId(String(list[0].id));
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    const paramId = searchParams.get('sport_id');
    if (paramId && paramId !== selectedSportId && sports.some((s) => String(s.id) === paramId)) {
      setSelectedSportId(paramId);
    }
  }, [searchParams, sports]);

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

  function handleSportChange(id) {
    setSelectedSportId(id);
    setSearchParams({ sport_id: id, tab });
  }

  function handleTabChange(nextTab) {
    setTab(nextTab);
    if (selectedSportId) {
      setSearchParams({ sport_id: selectedSportId, tab: nextTab });
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Tournament Draw"
        title="Events, Brackets & Standings"
        description="Inspect tournament progression, completed match scores, and official rankings per sport."
        actions={
          <div className="flex flex-wrap items-center gap-3">
            <select
              aria-label="Select sport event"
              value={selectedSportId}
              onChange={(e) => handleSportChange(e.target.value)}
              className="px-3.5 py-2 text-sm rounded-lg border border-stone-300 bg-white font-medium focus:outline-none focus:ring-2 focus:ring-crimson-800/20 focus:border-crimson-800"
            >
              {sports.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} ({s.format.replace(/_/g, ' ')})
                </option>
              ))}
            </select>

            <div className="inline-flex rounded-lg border border-stone-200 bg-stone-100/80 p-1" role="tablist">
              <button
                type="button"
                role="tab"
                aria-selected={tab === 'bracket'}
                onClick={() => handleTabChange('bracket')}
                className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition ${
                  tab === 'bracket' ? 'bg-crimson-800 text-white' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Bracket
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={tab === 'standings'}
                onClick={() => handleTabChange('standings')}
                className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition ${
                  tab === 'standings' ? 'bg-crimson-800 text-white' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Standings
              </button>
            </div>
          </div>
        }
      >
        {currentSport && (
          <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600">
            <span className="font-bold uppercase tracking-wider text-crimson-800">
              {currentSport.category}
            </span>
            <span className="text-stone-300">|</span>
            <span className="capitalize">Format: {currentSport.format.replace(/_/g, ' ')}</span>
            <span className="text-stone-300">|</span>
            <span className="inline-flex items-center gap-1 font-mono tabular-nums">
              <Users className="w-3.5 h-3.5 text-slate-400" /> {currentSport.approved_teams_count} Approved Teams
            </span>
            <StatusBadge status={currentSport.status} />
          </div>
        )}
      </PageHeader>

      {loading ? (
        <SkeletonGrid count={3} columns="grid-cols-1 md:grid-cols-3" />
      ) : tab === 'bracket' ? (
        <BracketView matches={matches} />
      ) : (
        <StandingsTable standings={standings} />
      )}
    </div>
  );
}
