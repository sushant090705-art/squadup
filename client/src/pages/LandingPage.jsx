import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight, Gamepad2, Menu, X, Users, ShieldCheck, Search, CalendarDays,
  ClipboardList, Trophy, KeyRound, Lock, Timer, CheckCircle2, Zap, Swords,
  UserRound, Sparkles, BarChart3, Code2,
} from 'lucide-react';
import landingImages from './landingImages';
import Operator from '../components/art/Operator';
import ThemeToggle from '../components/ThemeToggle';
import { isLoggedIn } from '../utils/appEnv';
import { BattleRoyaleScene, SurvivalScene, TacticalScene } from '../components/art/GameArt';

const IMG = landingImages;

const FEATURES = [
  { icon: Search, title: 'Find Players', text: 'Filter by game, role, region and mode to find the right teammate.', img: IMG.findPlayers },
  { icon: ShieldCheck, title: 'Create Your Squad', text: 'Build a squad, set the roles you need and invite players.', img: IMG.createSquad },
  { icon: Users, title: 'Discover Squads', text: 'Browse open squads that are looking for players like you.', img: IMG.discoverSquads },
  { icon: CalendarDays, title: 'Host & Join Scrims', text: 'Publish scrims, accept registrations and manage the lobby.', img: IMG.scrims },
  { icon: ClipboardList, title: 'My Registrations', text: 'Track every scrim you applied to and its live status.', img: IMG.registrations },
  { icon: Trophy, title: 'Results & Leaderboards', text: 'Official standings, kills and points once the host publishes.', img: IMG.leaderboard },
];

const SHOWCASE = [
  { key: 'Dashboard', title: 'Your command centre', text: 'Players, squads and featured scrims on one screen, with live registration alerts.', img: IMG.dashboard },
  { key: 'Profile', title: 'A player card that shows who you are', text: 'Role, IGN, experience, languages and a short bio, ready to share with squads.', img: IMG.playerProfile },
  { key: 'Daily Scrim', title: 'Run a scrim like a pro', text: 'Approve teams, track check-ins and keep every slot organised.', img: IMG.dailyScrim },
  { key: 'Match Control', title: 'Host tools in one panel', text: 'Publish room credentials and assign slots manually when needed.', img: IMG.matchControl },
  { key: 'Results', title: 'Clear match results', text: 'Total kills, top team and final standings after every match.', img: IMG.matchResults },
  { key: 'Create Scrim', title: 'Publish in under a minute', text: 'Pick mode, map and timings. Capacity is set automatically.', img: IMG.createScrim },
];

const STEPS = [
  { icon: UserRound, title: 'Create account', text: 'Sign up and set your gaming profile.' },
  { icon: Users, title: 'Find your squad', text: 'Discover players or start your own team.' },
  { icon: Swords, title: 'Join a scrim', text: 'Register, get approved and be ready.' },
  { icon: Trophy, title: 'Check results', text: 'Follow standings and points live.' },
];

const GAMES = [
  { name: 'BGMI', tag: 'Battle royale', text: 'Squad up for classic drops, zone fights and custom-room scrims.', Scene: BattleRoyaleScene, variant: 1, color: '#FF4D94', chips: ['Solo', 'Duo', 'Squad'] },
  { name: 'Free Fire', tag: 'Fast survival', text: 'Quick matches, tight rotations and rush-style teamplay.', Scene: SurvivalScene, variant: 3, color: '#FF8A3D', chips: ['Rusher', 'Support', 'Sniper'] },
  { name: 'COD Mobile', tag: 'Tactical shooter', text: 'Sharp aim, clean callouts and squads that move as one.', Scene: TacticalScene, variant: 2, color: '#22D3EE', chips: ['Fragger', 'IGL', 'Flex'] },
];

const DEVELOPERS = [
  { name: 'Vaibhav', photo: '/team/vaibhav.jpg' },
  { name: 'Sushant Verma', photo: '/team/sushant.jpg' },
];

const MARQUEE = ['BGMI', 'FREE FIRE', 'COD MOBILE', 'SCRIMS', 'SQUADS', 'PLAYER PROFILES', 'LEADERBOARDS', 'ROOM ID & PASSWORD'];

/* scroll reveal */
function Reveal({ children, delay = 0, className = '' }) {
  const ref = useRef(null);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || !('IntersectionObserver' in window)) { setSeen(true); return undefined; }
    const io = new IntersectionObserver(([e]) => {
      if (e.isIntersecting) { setSeen(true); io.disconnect(); }
    }, { threshold: 0.12, rootMargin: '0px 0px -30px 0px' });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return (
    <div
      ref={ref}
      style={{ transitionDelay: `${delay}ms` }}
      className={`transition-all duration-700 ease-out motion-reduce:transition-none ${seen ? 'translate-y-0 opacity-100' : 'translate-y-8 opacity-0'} ${className}`}
    >
      {children}
    </div>
  );
}

function Phone({ src, alt, className = '' }) {
  return (
    <div className={`relative overflow-hidden rounded-[2rem] border-[3px] border-white/25 bg-[#0d0620] shadow-[0_30px_80px_-20px_rgba(255,77,148,0.45)] ${className}`}>
      <div className="absolute left-1/2 top-2 z-10 h-1.5 w-14 -translate-x-1/2 rounded-full bg-black/70" />
      <img src={src} alt={alt} loading="lazy" className="block h-full w-full object-cover object-top" />
    </div>
  );
}

function SectionHead({ kicker, children, text }) {
  return (
    <Reveal className="mx-auto mb-12 max-w-2xl text-center">
      <span className="text-xs font-bold uppercase tracking-[0.25em] text-purple-400">{kicker}</span>
      <h2 className="mt-3 text-4xl text-white sm:text-5xl">{children}</h2>
      {text && <p className="mt-4 text-base text-gray-300">{text}</p>}
    </Reveal>
  );
}

export default function LandingPage() {
  const [menu, setMenu] = useState(false);
  const signedIn = isLoggedIn();
  const [tab, setTab] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (paused) return undefined;
    const t = setInterval(() => setTab((v) => (v + 1) % SHOWCASE.length), 4500);
    return () => clearInterval(t);
  }, [paused]);

  const nav = [['Features', '#features'], ['Product', '#product'], ['Room ID', '#room'], ['How it works', '#how'], ['About', '#about']];
  const btnMain = 'inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-purple-500 to-purple-600 px-6 py-3.5 text-sm font-bold text-white shadow-[0_12px_32px_-10px_rgba(255,77,148,0.8)] transition hover:-translate-y-0.5 hover:brightness-110';
  const btnGhost = 'inline-flex items-center justify-center gap-2 rounded-xl border border-white/20 bg-white/5 px-6 py-3.5 text-sm font-bold text-white transition hover:-translate-y-0.5 hover:border-purple-400/70 hover:bg-white/10';

  return (
    <div className="relative min-h-screen overflow-x-clip text-white">
      <style>{`
        @keyframes su-marquee { to { transform: translateX(-50%); } }
        @keyframes su-shine { to { background-position: 200% center; } }
        .su-marquee { animation: su-marquee 28s linear infinite; }
        .su-shine { background: linear-gradient(90deg,#ff4d94,#ffb3d6,#a78bfa,#ff4d94); background-size: 200% auto; -webkit-background-clip: text; background-clip: text; color: transparent; animation: su-shine 6s linear infinite; }
        .su-landing h1, .su-landing h2, .su-landing h3 { zoom: 1; }
        @media (prefers-reduced-motion: reduce) { .su-marquee, .su-shine { animation: none; } }
      `}</style>

      <div className="su-landing">
        {/* ambient glow */}
        <div className="pointer-events-none fixed inset-0 -z-0 overflow-hidden">
          <div className="anim-drift absolute -left-32 top-10 h-[420px] w-[420px] rounded-full bg-purple-500/20 blur-[110px]" />
          <div className="anim-drift absolute -right-24 top-[40%] h-[380px] w-[380px] rounded-full bg-violet-500/25 blur-[110px]" style={{ animationDelay: '-6s' }} />
        </div>

        {/* NAV */}
        <header className="sticky top-0 z-50 border-b border-white/10 bg-[#170a31]/75 backdrop-blur-xl">
          <div className="mx-auto flex h-[68px] max-w-7xl items-center justify-between px-4 sm:px-6">
            <Link to="/" className="flex items-center gap-2.5">
              <span className="grid h-10 w-10 place-items-center rounded-xl bg-gradient-to-br from-purple-500 to-violet-500 shadow-[0_0_28px_rgba(255,77,148,0.5)]">
                <Gamepad2 size={22} />
              </span>
              <span className="font-[family-name:var(--font-display)] text-2xl font-extrabold leading-none tracking-wide sm:text-3xl">
                SQUAD<span className="text-purple-400">UP</span>
              </span>
            </Link>
            <nav className="hidden items-center gap-8 text-sm font-semibold text-gray-300 md:flex">
              {nav.map(([l, h]) => <a key={h} href={h} className="transition hover:text-purple-300">{l}</a>)}
            </nav>
            <div className="flex items-center gap-2 sm:gap-3">
              <ThemeToggle />
              {!signedIn && <Link to="/login" className="hidden px-3 text-sm font-bold text-gray-200 transition hover:text-purple-300 sm:block">Login</Link>}
              <Link to={signedIn ? '/dashboard' : '/register'} className="whitespace-nowrap rounded-xl bg-gradient-to-r from-purple-500 to-purple-600 px-3 py-2 text-xs font-bold shadow-[0_10px_26px_-10px_rgba(255,77,148,0.9)] transition hover:brightness-110 sm:px-4 sm:py-2.5 sm:text-sm">{signedIn ? 'Open Dashboard' : 'Get Started'}</Link>
              <button onClick={() => setMenu((v) => !v)} aria-label="Toggle navigation" className="grid h-10 w-10 place-items-center rounded-lg border border-white/15 md:hidden">
                {menu ? <X size={20} /> : <Menu size={20} />}
              </button>
            </div>
          </div>
          {menu && (
            <div className="anim-pop border-t border-white/10 bg-[#1d0e3b] px-4 py-3 md:hidden">
              {nav.map(([l, h]) => <a key={h} href={h} onClick={() => setMenu(false)} className="block rounded-lg px-3 py-3 text-sm font-semibold text-gray-200 hover:bg-white/5">{l}</a>)}
              <Link to={signedIn ? '/dashboard' : '/login'} className="block rounded-lg px-3 py-3 text-sm font-bold text-purple-300">{signedIn ? 'Dashboard' : 'Login'}</Link>
            </div>
          )}
        </header>

        {/* hero photo (Unsplash License) */}
        <div aria-hidden="true" className="hero-photo pointer-events-none absolute inset-x-0 top-0 z-0 h-[860px]" />

        {/* HERO */}
        <section className="relative z-10 mx-auto grid max-w-7xl items-center gap-10 px-4 pb-16 pt-12 sm:px-6 lg:grid-cols-[1.05fr_1fr] lg:pb-24 lg:pt-20">
          <div className="stagger">
            <span className="inline-flex items-center gap-2 rounded-full border border-purple-400/40 bg-purple-500/10 px-4 py-2 text-xs font-bold uppercase tracking-[0.2em] text-purple-200">
              <span className="anim-live h-2 w-2 rounded-full bg-purple-400" /> BGMI · Free Fire · COD Mobile
            </span>
            <h1 className="mt-6 text-6xl leading-[0.95] sm:text-7xl xl:text-8xl">
              Find your squad.
              <span className="su-shine block">Compete together.</span>
            </h1>
            <p className="mt-6 max-w-xl text-lg leading-relaxed text-gray-200">
              SquadUp brings mobile esports players and scrim communities into one place. Find teammates, build squads, join scrims, get room details and follow results.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link to="/register" className={btnMain}>Get Started <ArrowRight size={16} /></Link>
              <a href="#features" className={btnGhost}><Zap size={16} /> Explore features</a>
            </div>
            <div className="mt-10 flex flex-wrap gap-3">
              {[[Users, 'Find teammates'], [Swords, 'Join scrims'], [BarChart3, 'Track results']].map(([Icon, t]) => (
                <div key={t} className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-4 py-2.5 text-sm font-semibold text-gray-100">
                  <Icon size={16} className="text-purple-400" /> {t}
                </div>
              ))}
            </div>
          </div>

          {/* hero art */}
          <div className="relative mx-auto h-[460px] w-full max-w-[560px] sm:h-[560px]">
            <div className="anim-orbit absolute inset-6 rounded-full border border-dashed border-purple-400/30" />
            <div className="anim-orbit-rev absolute inset-16 rounded-full border border-violet-300/20" />
            <div className="absolute inset-0 grid place-items-center">
              <div className="h-72 w-72 rounded-full bg-purple-500/30 blur-[80px] sm:h-96 sm:w-96" />
            </div>
            <div className="anim-float absolute -left-2 bottom-4 w-[42%] overflow-hidden rounded-3xl border border-white/15 bg-white/5 sm:left-0">
              <Operator variant={2} color="#8B5CF6" height={230} />
            </div>
            <div className="anim-float absolute -right-2 top-2 w-[40%] overflow-hidden rounded-3xl border border-white/15 bg-white/5 sm:right-0" style={{ animationDelay: '-2s' }}>
              <Operator variant={3} color="#22D3EE" height={220} />
            </div>
            <Phone src={IMG.dashboard} alt="SquadUp dashboard" className="anim-float absolute left-1/2 top-1/2 w-[165px] aspect-[13/24] -translate-x-1/2 -translate-y-1/2 sm:w-[215px]" />
            <div className="glass absolute left-0 top-10 hidden rounded-2xl px-4 py-3 text-sm font-semibold sm:flex sm:items-center sm:gap-2">
              <CheckCircle2 size={16} className="text-emerald-400" /> Slot #1 · Checked in
            </div>
            <div className="glass absolute bottom-10 right-0 hidden items-center gap-2 rounded-2xl px-4 py-3 text-sm font-semibold sm:flex">
              <KeyRound size={16} className="text-purple-300" /> Room ID unlocked
            </div>
          </div>
        </section>

        {/* MARQUEE */}
        <div className="relative z-10 overflow-hidden border-y border-white/10 bg-black/25 py-4">
          <div className="su-marquee flex w-max gap-10 whitespace-nowrap">
            {[...MARQUEE, ...MARQUEE].map((m, i) => (
              <span key={i} className="flex items-center gap-10 font-[family-name:var(--font-display)] text-2xl font-extrabold tracking-wider text-white/80">
                {m} <Sparkles size={16} className="text-purple-400" />
              </span>
            ))}
          </div>
        </div>

        {/* GAMES */}
        <section id="games" className="relative z-10 mx-auto max-w-7xl scroll-mt-20 px-4 pt-20 sm:px-6">
          <SectionHead kicker="Pick your game" text="Find teammates and scrims for the mobile titles you actually play.">
            One platform, <span className="text-purple-400">every squad</span>
          </SectionHead>
          <div className="grid gap-5 md:grid-cols-3">
            {GAMES.map(({ name, tag, text, Scene, variant, color, chips }, i) => (
              <Reveal key={name} delay={i * 110}>
                <div className="group h-full overflow-hidden rounded-3xl border border-white/10 bg-white/[0.06] transition duration-300 hover:-translate-y-1.5 hover:border-purple-400/60 hover:shadow-[0_24px_60px_-28px_rgba(255,77,148,0.8)]">
                  <div className="relative h-56 overflow-hidden">
                    <Scene className="absolute inset-0 h-full w-full transition duration-700 group-hover:scale-110" />
                    <div className="anim-float absolute -bottom-2 right-2 w-[38%]" style={{ animationDelay: `${-i * 1.3}s` }}>
                      <Operator variant={variant} color={color} height={170} backdrop={false} />
                    </div>
                    <span className="absolute left-4 top-4 rounded-full border border-white/25 bg-black/35 px-3 py-1 text-xs font-bold uppercase tracking-widest backdrop-blur">{tag}</span>
                  </div>
                  <div className="p-5">
                    <h3 className="text-3xl text-white">{name}</h3>
                    <p className="mt-1.5 text-sm text-gray-300">{text}</p>
                    <div className="mt-4 flex flex-wrap gap-2">
                      {chips.map((c) => <span key={c} className="rounded-full border border-white/15 bg-white/5 px-3 py-1 text-xs font-semibold text-gray-100">{c}</span>)}
                    </div>
                  </div>
                </div>
              </Reveal>
            ))}
          </div>
        </section>

        {/* FEATURES */}
        <section id="features" className="relative z-10 mx-auto max-w-7xl scroll-mt-20 px-4 py-20 sm:px-6">
          <SectionHead kicker="Powerful features" text="From finding teammates to checking final standings, the whole competitive workflow lives here.">
            Everything you need in <span className="text-purple-400">one place</span>
          </SectionHead>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map(({ icon: Icon, title, text, img }, i) => (
              <Reveal key={title} delay={(i % 3) * 90}>
                <div className="group h-full overflow-hidden rounded-3xl border border-white/10 bg-white/[0.06] p-5 transition duration-300 hover:-translate-y-1.5 hover:border-purple-400/60 hover:shadow-[0_24px_60px_-28px_rgba(255,77,148,0.8)]">
                  <div className="grid h-11 w-11 place-items-center rounded-xl bg-purple-500/20 text-purple-300"><Icon size={22} /></div>
                  <h3 className="mt-4 text-2xl text-white">{title}</h3>
                  <p className="mt-1.5 text-sm text-gray-300">{text}</p>
                  <div className="mt-5 h-44 overflow-hidden rounded-2xl border border-white/10 bg-[#0d0620]">
                    <img src={img} alt={`${title} screen`} loading="lazy" className="h-full w-full object-cover object-top transition duration-500 group-hover:scale-105" />
                  </div>
                </div>
              </Reveal>
            ))}
          </div>
        </section>

        {/* PRODUCT SHOWCASE */}
        <section id="product" className="relative z-10 scroll-mt-20 border-y border-white/10 bg-black/20 py-20">
          <div className="mx-auto max-w-7xl px-4 sm:px-6">
            <SectionHead kicker="Take a look inside" text="The real SquadUp interface, exactly as players and hosts use it.">
              Made for the way <span className="text-purple-400">you play</span>
            </SectionHead>
            <div className="grid items-center gap-10 lg:grid-cols-[1fr_auto]" onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)}>
              <div>
                <div className="flex flex-wrap gap-2">
                  {SHOWCASE.map((s, i) => (
                    <button
                      key={s.key}
                      onClick={() => setTab(i)}
                      className={`rounded-full border px-4 py-2 text-sm font-bold transition ${tab === i ? 'border-transparent bg-gradient-to-r from-purple-500 to-purple-600 text-white shadow-[0_10px_24px_-10px_rgba(255,77,148,0.9)]' : 'border-white/15 bg-white/5 text-gray-200 hover:border-purple-400/60'}`}
                    >
                      {s.key}
                    </button>
                  ))}
                </div>
                <div key={tab} className="anim-rise mt-8 rounded-3xl border border-white/10 bg-white/[0.06] p-6 sm:p-8">
                  <div className="text-xs font-bold uppercase tracking-[0.25em] text-purple-400">0{tab + 1} / 0{SHOWCASE.length}</div>
                  <h3 className="mt-3 text-4xl text-white sm:text-5xl">{SHOWCASE[tab].title}</h3>
                  <p className="mt-3 max-w-lg text-base text-gray-200">{SHOWCASE[tab].text}</p>
                  <Link to="/register" className={`${btnMain} mt-6`}>Try it now <ArrowRight size={16} /></Link>
                </div>
              </div>
              <div className="relative mx-auto">
                <div className="absolute inset-0 -z-0 scale-110 rounded-full bg-purple-500/25 blur-[70px]" />
                <Phone key={tab} src={SHOWCASE[tab].img} alt={SHOWCASE[tab].title} className="anim-pop relative w-[260px] aspect-[13/24] sm:w-[300px]" />
              </div>
            </div>
          </div>
        </section>

        {/* ROOM ID */}
        <section id="room" className="relative z-10 mx-auto grid max-w-7xl scroll-mt-20 items-center gap-12 px-4 py-20 sm:px-6 lg:grid-cols-2">
          <Reveal className="order-2 lg:order-1">
            <span className="text-xs font-bold uppercase tracking-[0.25em] text-purple-400">Secure room details</span>
            <h2 className="mt-3 text-4xl text-white sm:text-5xl">Room ID and password, <span className="text-purple-400">delivered safely</span></h2>
            <p className="mt-4 max-w-lg text-base text-gray-200">Hosts publish the custom room once. SquadUp keeps it encrypted and shows it to the right people at the right time.</p>
            <ul className="mt-7 space-y-4">
              {[[KeyRound, 'Host publishes', 'Add the Room ID and password from Match Control.'], [Lock, 'Stored encrypted', 'Credentials are never exposed in the scrim list.'], [Timer, 'Released 15 minutes before', 'Confirmed team leaders see them when the window opens.']].map(([Icon, t, d]) => (
                <li key={t} className="flex gap-4 rounded-2xl border border-white/10 bg-white/[0.06] p-4">
                  <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-purple-500/20 text-purple-300"><Icon size={20} /></span>
                  <div><div className="font-bold text-white">{t}</div><div className="text-sm text-gray-300">{d}</div></div>
                </li>
              ))}
            </ul>
          </Reveal>
          <Reveal delay={120} className="relative order-1 mx-auto lg:order-2">
            <div className="absolute inset-0 scale-110 rounded-full bg-violet-500/25 blur-[70px]" />
            <Phone src={IMG.matchControl} alt="Match control" className="anim-float relative w-[260px] aspect-[13/24] sm:w-[290px]" />
          </Reveal>
        </section>

        {/* STEPS */}
        <section id="how" className="relative z-10 scroll-mt-20 border-y border-white/10 bg-black/20 py-20">
          <div className="mx-auto max-w-7xl px-4 sm:px-6">
            <SectionHead kicker="How it works">
              Get started in <span className="text-purple-400">4 simple steps</span>
            </SectionHead>
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {STEPS.map(({ icon: Icon, title, text }, i) => (
                <Reveal key={title} delay={i * 100}>
                  <div className="relative h-full rounded-3xl border border-white/10 bg-white/[0.06] p-6 text-center transition duration-300 hover:-translate-y-1.5 hover:border-purple-400/60">
                    <div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-gradient-to-br from-purple-500 to-violet-500 shadow-[0_0_28px_rgba(255,77,148,0.4)]"><Icon size={26} /></div>
                    <div className="mt-4 font-[family-name:var(--font-display)] text-5xl font-extrabold text-white/15">0{i + 1}</div>
                    <h3 className="-mt-3 text-2xl text-white">{title}</h3>
                    <p className="mt-2 text-sm text-gray-300">{text}</p>
                  </div>
                </Reveal>
              ))}
            </div>
          </div>
        </section>

        {/* ABOUT */}
        <section id="about" className="relative z-10 mx-auto max-w-7xl scroll-mt-20 px-4 pt-20 sm:px-6">
          <SectionHead kicker="About" text="SquadUp is built for mobile esports players who want to find teammates, run scrims and track results in one place.">
            Developed <span className="text-purple-400">by</span>
          </SectionHead>
          <div className="mx-auto grid max-w-3xl gap-6 sm:grid-cols-2">
            {DEVELOPERS.map(({ name, photo }, i) => (
              <Reveal key={name} delay={i * 120}>
                <div className="group overflow-hidden rounded-3xl border border-white/10 bg-white/[0.06] transition duration-300 hover:-translate-y-1.5 hover:border-purple-400/60 hover:shadow-[0_24px_60px_-24px_rgba(255,77,148,0.6)]">
                  <div className="aspect-[4/5] overflow-hidden">
                    <img src={photo} alt={name} loading="lazy" className="h-full w-full object-cover transition duration-500 group-hover:scale-105" />
                  </div>
                  <div className="flex items-center justify-between gap-3 p-5">
                    <div>
                      <h3 className="text-2xl text-white">{name}</h3>
                      <p className="mt-0.5 text-sm text-gray-400">Developer</p>
                    </div>
                    <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-purple-500 to-violet-500 shadow-[0_0_24px_rgba(255,77,148,0.4)]"><Code2 size={20} /></span>
                  </div>
                </div>
              </Reveal>
            ))}
          </div>
        </section>

        {/* CTA */}
        <section className="relative z-10 mx-auto max-w-7xl px-4 py-20 sm:px-6">
          <Reveal>
            <div className="game-photo photo-room photo-wide relative overflow-hidden rounded-[2rem] border border-white/15 bg-gradient-to-br from-[#3b1670] via-[#2a1055] to-[#5a1a5a] px-6 py-14 sm:px-12">
              <div className="pointer-events-none absolute -bottom-6 right-2 hidden w-[300px] opacity-95 md:block">
                <Operator variant={1} color="#FF4D94" height={340} backdrop={false} />
              </div>
              <div className="relative max-w-xl">
                <span className="text-xs font-bold uppercase tracking-[0.25em] text-purple-200">Your next match starts here</span>
                <h2 className="mt-3 text-5xl text-white sm:text-6xl">Don't play alone. <span className="su-shine">Build your squad.</span></h2>
                <p className="mt-4 text-base text-gray-100">Find teammates, join the competition and make every match count.</p>
                <div className="mt-7 flex flex-wrap gap-3">
                  <Link to="/register" className={btnMain}>Create free account <ArrowRight size={16} /></Link>
                  <Link to="/login" className={btnGhost}>I already have an account</Link>
                </div>
              </div>
            </div>
          </Reveal>
        </section>

        {/* FOOTER */}
        <footer className="relative z-10 border-t border-white/10 bg-black/30">
          <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-6 px-4 py-8 sm:px-6 md:flex-row md:items-center">
            <div>
              <div className="font-[family-name:var(--font-display)] text-3xl font-extrabold tracking-wide">SQUAD<span className="text-purple-400">UP</span></div>
              <p className="mt-1 text-sm text-gray-400">Find your team. Own the game.</p>
            </div>
            <div className="flex flex-wrap gap-5 text-sm text-gray-300">
              <a href="#features" className="hover:text-purple-300">Features</a>
              <a href="#product" className="hover:text-purple-300">Product</a>
              <a href="#how" className="hover:text-purple-300">How it works</a>
              <a href="#about" className="hover:text-purple-300">About</a>
              <Link to="/login" className="hover:text-purple-300">Login</Link>
              <Link to="/register" className="hover:text-purple-300">Register</Link>
            </div>
            <span className="text-xs text-gray-400">© {new Date().getFullYear()} SquadUp · Developed by Vaibhav &amp; Sushant Verma · Game names belong to their respective owners.</span>
          </div>
        </footer>
      </div>
    </div>
  );
}