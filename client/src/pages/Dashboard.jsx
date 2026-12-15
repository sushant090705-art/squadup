
import {
  LayoutDashboard,
  Users,
  UserRoundSearch,
  Trophy,
  Shield,
  UserCircle,
  Bell,
  Search,
  ChevronDown,
  ArrowRight,
  CalendarDays,
  MapPin,
  Clock,
  Crown,
  Gamepad2,
  Swords,
  Target,
  CheckCircle2,
  Menu,
  X,
  LogOut,
} from 'lucide-react';

import { useState } from 'react';
import { useNavigate } from 'react-router-dom';

const players = [
  { name: 'HexZor', role: 'IGL', region: 'India', experience: '3+ Years', initials: 'HZ', color: 'bg-purple-100 text-purple-700' },
  { name: 'NovaAru', role: 'Assaulter', region: 'India', experience: '2+ Years', initials: 'NA', color: 'bg-blue-100 text-blue-700' },
  { name: 'RexOG', role: 'Support', region: 'India', experience: '4+ Years', initials: 'RX', color: 'bg-orange-100 text-orange-700' },
  { name: 'K1netic', role: 'Sniper', region: 'India', experience: '3+ Years', initials: 'K1', color: 'bg-green-100 text-green-700' },
];

const squads = [
  { name: 'Vortex Esports', tag: 'VTX', region: 'India', level: 'Competitive', roster: '4/4', status: 'Looking for Players' },
  { name: 'Regal Five', tag: 'RF', region: 'India', level: 'Semi-Pro', roster: '3/4', status: '1 Player Needed' },
  { name: 'NightHawks', tag: 'NH', region: 'India', level: 'Competitive', roster: '4/4', status: 'Complete' },
  { name: 'Team Aegis', tag: 'TFA', region: 'India', level: 'Amateur', roster: '2/4', status: 'Looking for Players' },
];

const scrims = [
  { name: 'SquadUp Weekly Scrim', type: 'BGMI SCRIM', teams: '64 Teams', map: 'Erangel + Miramar', date: '26 January', time: '6:00 PM', status: 'Registration Open' },
  { name: 'Weekend Practice Room', type: 'PRACTICE', teams: '32 Teams', map: 'Miramar', date: '28 January', time: '7:00 PM', status: 'Coming Soon' },
];

function Dashboard() {
  const navigate = useNavigate();

  const [activeTab, setActiveTab] = useState('Dashboard');
  const [mobileMenu, setMobileMenu] = useState(false);
  const [search, setSearch] = useState('');

  function handleLogout() {
    localStorage.removeItem('squadup_token');
    localStorage.removeItem('squadup_user');
    navigate('/login', { replace: true });
  }

  const navigation = [
    { name: 'Dashboard', icon: LayoutDashboard },
    { name: 'Find Players', icon: UserRoundSearch },
    { name: 'Find Squads', icon: Users },
    { name: 'Scrims', icon: Trophy },
    { name: 'My Squad', icon: Shield },
    { name: 'Profile', icon: UserCircle },
  ];

  const filteredPlayers = players.filter((player) =>
    `${player.name} ${player.role} ${player.region}`.toLowerCase().includes(search.toLowerCase())
  );

  const filteredSquads = squads.filter((squad) =>
    `${squad.name} ${squad.level} ${squad.region}`.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="min-h-screen bg-[#171616] text-[#F8F5EF]">

      {mobileMenu && (
        <div
          className="fixed inset-0 z-40 bg-black/70 lg:hidden"
          onClick={() => setMobileMenu(false)}
        />
      )}

      {/* SIDEBAR */}
      <aside className={`fixed left-0 top-0 z-50 flex h-dvh w-[245px] flex-col overflow-hidden border-r border-white/10 bg-[#111111] transition-transform duration-300 ${mobileMenu ? 'translate-x-0' : '-translate-x-full'} lg:translate-x-0`}>

        {/* SIDEBAR HEADER */}
        <div className="flex h-[82px] shrink-0 items-center justify-between border-b border-white/10 px-7">
          <div className="flex items-center gap-2">
            <div className="rounded-lg bg-purple-600 p-2">
              <Gamepad2 size={23} />
            </div>
            <span className="text-xl font-black tracking-tight">
              SQUAD<span className="text-purple-400">UP</span>
            </span>
          </div>

          <button className="lg:hidden" onClick={() => setMobileMenu(false)} aria-label="Close menu">
            <X size={22} />
          </button>
        </div>

        {/* SCROLLABLE SIDEBAR CONTENT: only this area scrolls */}
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
          <div className="px-4 py-7">
            <p className="mb-4 px-3 text-[10px] font-bold uppercase tracking-[2px] text-gray-500">
              Main Menu
            </p>

            <nav className="space-y-2">
              {navigation.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.name;

                return (
                  <button
                    key={item.name}
                    onClick={() => {
                      setMobileMenu(false);

                      if (item.name === 'Profile') {
                        navigate('/profile');
                        return;
                      }

                      setActiveTab(item.name);
                    }}
                    className={`flex w-full items-center gap-3 rounded-xl px-4 py-3 text-sm font-semibold transition ${active ? 'bg-purple-600/20 text-purple-300 ring-1 ring-purple-500/30' : 'text-gray-400 hover:bg-white/5 hover:text-white'}`}
                  >
                    <Icon size={19} />
                    {item.name}
                  </button>
                );
              })}
            </nav>
          </div>

          {/* HOST SCRIM CARD */}
          <div className="mx-5 mb-5 rounded-2xl border border-purple-400/20 bg-gradient-to-br from-[#241735] to-[#17151C] p-5">
            <div className="mb-3 inline-flex rounded-xl bg-purple-500/20 p-2 text-purple-300">
              <Crown size={22} />
            </div>

            <h3 className="text-base font-bold">Host a Scrim</h3>
            <p className="mt-2 text-xs leading-5 text-gray-400">
              Create and manage custom BGMI scrims for your community.
            </p>

            <button
              onClick={() => {
                setActiveTab('Scrims');
                setMobileMenu(false);
              }}
              className="mt-4 flex w-full items-center justify-center gap-2 rounded-lg bg-purple-500 py-2.5 text-xs font-bold text-white transition hover:bg-purple-400"
            >
              Create Scrim <ArrowRight size={14} />
            </button>
          </div>
        </div>

        {/* FIXED BOTTOM AREA: Logout stays visible */}
        <div className="shrink-0 border-t border-white/10 bg-[#111111] px-5 pb-4 pt-4">
          <button
            onClick={handleLogout}
            className="flex w-full items-center gap-3 rounded-xl border border-red-500/20 bg-red-500/10 px-4 py-3 text-sm font-semibold text-red-400 transition hover:bg-red-500/20"
          >
            <LogOut size={18} />
            Logout
          </button>

          <p className="mt-4 text-center text-[9px] font-semibold tracking-[1.5px] text-gray-600">
            SQUADUP ESPORTS PLATFORM
          </p>
        </div>
      </aside>

      {/* MAIN CONTENT */}
      <main className="min-h-screen lg:ml-[245px]">

        {/* TOPBAR */}
        <header className="sticky top-0 z-30 flex h-[82px] items-center justify-between border-b border-white/10 bg-[#171616]/95 px-5 backdrop-blur-xl md:px-8">

          <div className="flex items-center gap-4">
            <button className="text-gray-300 lg:hidden" onClick={() => setMobileMenu(true)}>
              <Menu size={24} />
            </button>

            <div>
              <h1 className="text-lg font-bold md:text-xl">{activeTab}</h1>
              <p className="hidden text-xs text-gray-500 sm:block">
                Welcome to your competitive gaming hub.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 md:gap-5">
            <div className="relative hidden md:block">
              <Search size={17} className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-500" />
              <input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search players, squads..."
                className="w-64 rounded-full border border-white/10 bg-white/5 py-2.5 pl-11 pr-4 text-xs outline-none focus:border-purple-400"
              />
            </div>

            <button className="relative rounded-full p-2 text-gray-300 hover:bg-white/5">
              <Bell size={20} />
              <span className="absolute right-1 top-1 h-2 w-2 rounded-full bg-purple-500" />
            </button>

            <div className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-2 py-2 md:px-3">
              <div className="flex h-8 w-8 items-center justify-center rounded-full bg-purple-500/20 text-xs font-black text-purple-300">
                P
              </div>
              <span className="hidden text-sm font-semibold sm:block">Player</span>
              <ChevronDown size={15} className="text-gray-400" />
            </div>
          </div>
        </header>

        <div className="mx-auto max-w-[1600px] space-y-7 p-5 md:p-8">

          {/* MOBILE SEARCH */}
          <div className="relative md:hidden">
            <Search size={17} className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-500" />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search players, squads..."
              className="w-full rounded-xl border border-white/10 bg-white/5 py-3 pl-11 pr-4 text-sm outline-none focus:border-purple-400"
            />
          </div>

          {/* HERO */}
          <section className="relative min-h-[300px] overflow-hidden rounded-[26px] border border-white/10 bg-gradient-to-r from-[#28202F] via-[#211C26] to-[#171616] p-7 md:p-10">
            <div className="absolute -right-10 -top-20 h-80 w-80 rounded-full bg-purple-600/20 blur-[90px]" />

            <div className="absolute right-0 top-0 hidden h-full w-[48%] items-center justify-center md:flex">
              <div className="absolute right-10 top-8 h-64 w-64 rounded-full border border-purple-400/20" />
              <div className="absolute right-20 top-16 h-48 w-48 rounded-full border border-purple-400/20" />
              <div className="relative flex h-60 w-60 items-center justify-center rounded-full bg-gradient-to-br from-purple-500/30 to-transparent">
                <div className="text-purple-200">
                  <Gamepad2 size={110} strokeWidth={1} />
                </div>
              </div>
            </div>

            <div className="relative z-10 max-w-xl">
              <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-purple-400/30 bg-purple-500/10 px-4 py-2 text-[10px] font-bold tracking-[1.5px] text-purple-300">
                <Target size={13} />
                BGMI TEAM FINDER & SCRIM PLATFORM
              </div>

              <h2 className="text-4xl font-black leading-[1.12] tracking-tight md:text-5xl">
                Build Your
                <span className="block text-purple-400">Perfect Squad.</span>
              </h2>

              <p className="mt-4 max-w-md text-sm leading-6 text-gray-300">
                Discover skilled BGMI players, join competitive squads
                and register for scrims — all in one place.
              </p>

              <div className="mt-7 flex flex-wrap gap-3">
                <button
                  onClick={() => setActiveTab('Find Players')}
                  className="flex items-center gap-2 rounded-xl bg-purple-600 px-5 py-3 text-sm font-bold text-white transition hover:bg-purple-500"
                >
                  <UserRoundSearch size={17} />
                  Find Players
                  <ArrowRight size={16} />
                </button>

                <button
                  onClick={() => setActiveTab('Find Squads')}
                  className="flex items-center gap-2 rounded-xl border border-white/20 bg-white/5 px-5 py-3 text-sm font-bold text-white transition hover:bg-white/10"
                >
                  <Users size={17} />
                  Find Squads
                </button>
              </div>
            </div>
          </section>

          {/* STATS */}
          <section className="grid grid-cols-2 gap-3 rounded-2xl bg-[#F2EDE4] p-5 text-[#201B26] md:grid-cols-4 md:p-6">
            <Stat icon={<Users />} value="--" label="Active Players" />
            <Stat icon={<Shield />} value="--" label="Active Squads" />
            <Stat icon={<CalendarDays />} value="--" label="Scrims Hosted" />
            <Stat icon={<Trophy />} value="--" label="Matches Played" />
          </section>

          {/* PLAYERS AND SQUADS */}
          <section className="grid gap-6 xl:grid-cols-2">

            {/* PLAYERS */}
            <div>
              <div className="mb-4 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <UserRoundSearch className="text-purple-400" size={22} />
                  <h2 className="text-xl font-bold">Discover Players</h2>
                </div>
                <button onClick={() => setActiveTab('Find Players')} className="flex items-center gap-1 text-xs font-semibold text-purple-400">
                  View All <ArrowRight size={14} />
                </button>
              </div>

              <div className="overflow-hidden rounded-2xl bg-[#F2EDE4] p-4 text-[#201B26] md:p-5">
                <div className="mb-4 flex flex-wrap gap-2">
                  {['Role', 'Region', 'Experience', 'Playstyle'].map((filter) => (
                    <button key={filter} className="rounded-lg border border-[#D5CEC3] px-3 py-2 text-xs font-semibold text-[#403947] hover:border-purple-400">
                      {filter} <ChevronDown size={12} className="ml-1 inline" />
                    </button>
                  ))}
                </div>

                <div className="divide-y divide-[#DED8CE]">
                  {filteredPlayers.map((player) => (
                    <div key={player.name} className="flex items-center justify-between gap-3 py-4">
                      <div className="flex min-w-0 items-center gap-3">
                        <div className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-xs font-black ${player.color}`}>
                          {player.initials}
                        </div>
                        <div className="min-w-0">
                          <p className="truncate text-sm font-bold">
                            {player.name}
                            <CheckCircle2 size={13} className="ml-1 inline text-purple-600" />
                          </p>
                          <p className="mt-1 text-[10px] text-[#756D77]">{player.role} · {player.region}</p>
                        </div>
                      </div>

                      <div className="hidden items-center gap-2 lg:flex">
                        <span className="rounded-md bg-purple-100 px-2 py-1 text-[10px] font-bold text-purple-700">{player.role}</span>
                        <span className="rounded-md bg-[#E4DED4] px-2 py-1 text-[10px] text-[#514A54]">{player.experience}</span>
                      </div>

                      <button onClick={() => setActiveTab('Find Players')} className="shrink-0 rounded-lg border border-[#BEB6AB] px-3 py-2 text-xs font-bold transition hover:border-purple-500 hover:text-purple-700">
                        Connect
                      </button>
                    </div>
                  ))}

                  {filteredPlayers.length === 0 && (
                    <p className="py-8 text-center text-sm text-gray-500">No matching players found.</p>
                  )}
                </div>
              </div>
            </div>

            {/* SQUADS */}
            <div>
              <div className="mb-4 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <Users className="text-purple-400" size={22} />
                  <h2 className="text-xl font-bold">Discover Squads</h2>
                </div>
                <button onClick={() => setActiveTab('Find Squads')} className="flex items-center gap-1 text-xs font-semibold text-purple-400">
                  View All <ArrowRight size={14} />
                </button>
              </div>

              <div className="overflow-hidden rounded-2xl bg-[#F2EDE4] p-4 text-[#201B26] md:p-5">
                <div className="mb-4 flex flex-wrap gap-2">
                  {['Region', 'Experience', 'Playstyle'].map((filter) => (
                    <button key={filter} className="rounded-lg border border-[#D5CEC3] px-3 py-2 text-xs font-semibold text-[#403947] hover:border-purple-400">
                      {filter} <ChevronDown size={12} className="ml-1 inline" />
                    </button>
                  ))}
                </div>

                <div className="divide-y divide-[#DED8CE]">
                  {filteredSquads.map((squad) => (
                    <div key={squad.name} className="flex items-center justify-between gap-3 py-4">
                      <div className="flex min-w-0 items-center gap-3">
                        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#29232E] text-xs font-black text-purple-300">
                          {squad.tag}
                        </div>
                        <div className="min-w-0">
                          <p className="truncate text-sm font-bold">{squad.name}</p>
                          <p className="mt-1 text-[10px] text-[#756D77]">
                            {squad.region} · {squad.level} · {squad.roster}
                          </p>
                        </div>
                      </div>

                      <div className="hidden lg:block">
                        <span className={`rounded-md px-2 py-1 text-[10px] font-bold ${squad.status === 'Complete' ? 'bg-green-100 text-green-700' : 'bg-purple-100 text-purple-700'}`}>
                          {squad.status}
                        </span>
                      </div>

                      <button onClick={() => setActiveTab('Find Squads')} className="shrink-0 rounded-lg border border-[#BEB6AB] px-3 py-2 text-xs font-bold transition hover:border-purple-500 hover:text-purple-700">
                        View Squad
                      </button>
                    </div>
                  ))}

                  {filteredSquads.length === 0 && (
                    <p className="py-8 text-center text-sm text-gray-500">No matching squads found.</p>
                  )}
                </div>
              </div>
            </div>
          </section>

          {/* FEATURED SCRIMS */}
          <section>
            <div className="mb-4 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <Trophy size={22} className="text-purple-400" />
                <h2 className="text-xl font-bold">Featured Scrims</h2>
              </div>
              <button onClick={() => setActiveTab('Scrims')} className="flex items-center gap-1 text-xs font-semibold text-purple-400">
                View All <ArrowRight size={14} />
              </button>
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              {scrims.map((scrim) => (
                <div key={scrim.name} className="rounded-2xl border border-white/10 bg-[#242127] p-5 transition hover:border-purple-400/50">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <span className="rounded-md bg-purple-500/15 px-2 py-1 text-[10px] font-bold tracking-wide text-purple-300">{scrim.type}</span>
                      <h3 className="mt-3 text-lg font-bold">{scrim.name}</h3>
                    </div>
                    <div className="rounded-xl bg-purple-500/10 p-3 text-purple-300">
                      <Swords size={22} />
                    </div>
                  </div>

                  <div className="mt-5 grid grid-cols-2 gap-3 text-xs text-gray-400">
                    <p className="flex items-center gap-2"><Users size={14} /> {scrim.teams}</p>
                    <p className="flex items-center gap-2"><MapPin size={14} /> {scrim.map}</p>
                    <p className="flex items-center gap-2"><CalendarDays size={14} /> {scrim.date}</p>
                    <p className="flex items-center gap-2"><Clock size={14} /> {scrim.time}</p>
                  </div>

                  <div className="mt-5 flex items-center justify-between border-t border-white/10 pt-4">
                    <span className="text-xs font-semibold text-green-400">{scrim.status}</span>
                    <button onClick={() => setActiveTab('Scrims')} className="flex items-center gap-2 rounded-lg bg-purple-600 px-4 py-2 text-xs font-bold text-white hover:bg-purple-500">
                      View Scrim <ArrowRight size={13} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>

          <footer className="border-t border-white/10 py-6 text-center text-xs text-gray-600">
            © 2026 SquadUp. Built for the competitive gaming community.
          </footer>
        </div>
      </main>
    </div>
  );
}

function Stat({ icon, value, label }) {
  return (
    <div className="flex items-center gap-3 border-b border-[#DAD2C6] py-3 last:border-0 md:border-b-0 md:border-r md:px-4 md:py-2 md:last:border-0">
      <div className="text-purple-700">{icon}</div>
      <div>
        <p className="text-xl font-black md:text-2xl">{value}</p>
        <p className="mt-1 text-[10px] font-medium text-[#756D77] md:text-xs">{label}</p>
      </div>
    </div>
  );
}

export default Dashboard;
