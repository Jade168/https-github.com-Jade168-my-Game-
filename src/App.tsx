import { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  Camera,
  ChevronDown,
  ChevronUp,
  Coins,
  Cpu,
  Crosshair,
  Dna,
  Eye,
  EyeOff,
  Globe2,
  Hammer,
  Heart,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { AenoEngine, CameraPreset, GameMode, HuntHudState } from './game/engine';
import { SoundEngine } from './game/audio';
import {
  BUILDINGS,
  getAssistant,
  getPlanet,
  pickCompanionLine,
  PLANETS,
} from './game/data';

const SAVE_KEY = 'aeno_horizon_v4_save';

interface SaveData {
  playerName: string;
  coins: number;
  planetId: string;
  unlockedPlanets: string[];
  builtIds: string[];
  droneCount: number;
  mutationLevel: number;
  bestHuntScore: number;
}

const DEFAULT_SAVE: SaveData = {
  playerName: '',
  coins: 120,
  planetId: PLANETS[0].id,
  unlockedPlanets: [PLANETS[0].id],
  builtIds: ['cottage'],
  droneCount: 1,
  mutationLevel: 0,
  bestHuntScore: 0,
};

function loadSave(): SaveData {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return DEFAULT_SAVE;
    const parsed = JSON.parse(raw) as Partial<SaveData>;
    return {
      ...DEFAULT_SAVE,
      ...parsed,
      unlockedPlanets: Array.isArray(parsed.unlockedPlanets) && parsed.unlockedPlanets.length > 0
        ? parsed.unlockedPlanets
        : DEFAULT_SAVE.unlockedPlanets,
      builtIds: Array.isArray(parsed.builtIds) ? parsed.builtIds : DEFAULT_SAVE.builtIds,
    };
  } catch {
    return DEFAULT_SAVE;
  }
}

type DockTab = 'build' | 'companion' | 'planets';

const CAMERA_PRESETS: CameraPreset[] = ['overview', 'companion', 'village'];
const CAMERA_LABELS: Record<CameraPreset, string> = {
  overview: '全景',
  companion: '夥伴',
  village: '村落',
};

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<AenoEngine | null>(null);
  const soundRef = useRef<SoundEngine | null>(null);

  const [save, setSave] = useState<SaveData>(() => loadSave());
  const [nameInput, setNameInput] = useState(() => loadSave().playerName);
  const [mode, setMode] = useState<GameMode>('title');
  const [muted, setMuted] = useState(false);
  const [dockOpen, setDockOpen] = useState(true);
  const [zenMode, setZenMode] = useState(false);
  const [dockTab, setDockTab] = useState<DockTab>('build');
  const [camPresetIdx, setCamPresetIdx] = useState(0);
  const [toast, setToast] = useState<string | null>(null);
  const [contextLost, setContextLost] = useState(false);
  const [studyOpen, setStudyOpen] = useState(false);
  const [studyIdx, setStudyIdx] = useState(0);
  const [huntHud, setHuntHud] = useState<HuntHudState>({
    phase: 'playing',
    score: 0,
    combo: 0,
    hp: 5,
    maxHp: 5,
    timeLeft: 60,
    wave: 1,
    rewardCoins: 0,
    kills: 0,
  });

  const planet = useMemo(() => getPlanet(save.planetId), [save.planetId]);
  const assistant = useMemo(() => getAssistant(planet), [planet]);
  const [companionLine, setCompanionLine] = useState(() => pickCompanionLine('greet', planet, assistant));

  const incomePerSec = useMemo(() => {
    const bInc = BUILDINGS.filter((b) => save.builtIds.includes(b.id)).reduce((s, b) => s + b.incomePerSec, 0);
    return bInc + save.droneCount * 1.4 + save.mutationLevel * 0.9;
  }, [save.builtIds, save.droneCount, save.mutationLevel]);

  const civLevel = useMemo(
    () => 1 + save.builtIds.length + Math.floor(save.droneCount / 2) + save.mutationLevel,
    [save.builtIds.length, save.droneCount, save.mutationLevel]
  );

  // Persist save to localStorage
  useEffect(() => {
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(save));
    } catch {
      // Ignore quota errors in private mode
    }
  }, [save]);

  // Passive economy tick while in hub
  useEffect(() => {
    if (mode !== 'hub') return;
    const id = window.setInterval(() => {
      setSave((prev) => ({
        ...prev,
        coins: prev.coins + incomePerSec * 0.5,
      }));
    }, 500);
    return () => clearInterval(id);
  }, [mode, incomePerSec]);

  // Auto-hide toast
  useEffect(() => {
    if (!toast) return;
    const id = window.setTimeout(() => setToast(null), 2400);
    return () => clearTimeout(id);
  }, [toast]);

  // Mount isolated Three.js engine once
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const sound = new SoundEngine();
    soundRef.current = sound;

    const initialSave = loadSave();
    const initialPlanet = getPlanet(initialSave.planetId);

    const engine = new AenoEngine(container, initialPlanet, sound, {
      onCompanionClick: () => {
        setCompanionLine((prev) => {
          const p = getPlanet(loadSave().planetId);
          const a = getAssistant(p);
          const next = pickCompanionLine('feed', p, a);
          return next === prev ? pickCompanionLine('talk', p, a) : next;
        });
        setSave((prev) => ({ ...prev, coins: prev.coins + 8 }));
        setToast('互動獎勵 +8 AENO');
      },
      onHuntUpdate: (state) => {
        setHuntHud(state);
      },
      onHuntEnd: (state) => {
        setHuntHud(state);
        setSave((prev) => ({
          ...prev,
          coins: prev.coins + state.rewardCoins,
          bestHuntScore: Math.max(prev.bestHuntScore, state.score),
        }));
      },
      onContextLost: (lost) => setContextLost(lost),
    });

    engine.syncState(initialSave.builtIds, initialSave.droneCount, initialSave.mutationLevel);
    engineRef.current = engine;

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  // Push building / drone / mutation changes to the 3D scene without rebuilding renderer
  useEffect(() => {
    engineRef.current?.syncState(save.builtIds, save.droneCount, save.mutationLevel);
  }, [save.builtIds, save.droneCount, save.mutationLevel]);

  // Keyboard shortcuts for Title Screen start & Zen Mode toggle
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (mode === 'title' && (e.code === 'Enter' || e.code === 'Space')) {
        e.preventDefault();
        enterHub();
      } else if (mode === 'hub' && e.code === 'KeyH') {
        setZenMode((z) => !z);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const showToast = (msg: string) => setToast(msg);

  const enterHub = () => {
    soundRef.current?.unlock();
    soundRef.current?.click();
    const cleaned = nameInput.trim() || save.playerName || '旅人';
    setSave((prev) => ({ ...prev, playerName: cleaned }));
    setMode('hub');
    engineRef.current?.setMode('hub');
    setCompanionLine(pickCompanionLine('greet', planet, assistant));
  };

  const toggleMute = () => {
    const next = !muted;
    setMuted(next);
    soundRef.current?.setMuted(next);
    if (!next) soundRef.current?.click();
  };

  const cycleCamera = () => {
    const nextIdx = (camPresetIdx + 1) % CAMERA_PRESETS.length;
    setCamPresetIdx(nextIdx);
    soundRef.current?.click();
    engineRef.current?.setCameraPreset(CAMERA_PRESETS[nextIdx]);
    showToast(`視角：${CAMERA_LABELS[CAMERA_PRESETS[nextIdx]]}`);
  };

  const startHunt = () => {
    soundRef.current?.unlock();
    soundRef.current?.click();
    setStudyOpen(false);
    setZenMode(false);
    setMode('hunt');
    engineRef.current?.setMode('hunt');
  };

  const returnToHub = () => {
    soundRef.current?.click();
    setMode('hub');
    engineRef.current?.setMode('hub');
  };

  const handleBuild = (id: string) => {
    const def = BUILDINGS.find((b) => b.id === id);
    if (!def) return;
    if (save.builtIds.includes(id)) {
      showToast(`${def.name} 已落成`);
      return;
    }
    if (save.coins < def.cost) {
      showToast(`需要 ${def.cost} AENO`);
      return;
    }
    soundRef.current?.build();
    setSave((prev) => ({
      ...prev,
      coins: prev.coins - def.cost,
      builtIds: [...prev.builtIds, id],
    }));
    engineRef.current?.hopCompanion();
    setCompanionLine(pickCompanionLine('build', planet, assistant));
    showToast(`已建造 ${def.name}（+${def.incomePerSec}/s）`);
  };

  const handleDispatchDrone = () => {
    const cost = 90 + save.droneCount * 65;
    if (save.droneCount >= 6) {
      showToast('巡邏機已達上限（6 架）');
      return;
    }
    if (save.coins < cost) {
      showToast(`需要 ${cost} AENO`);
      return;
    }
    soundRef.current?.coin();
    setSave((prev) => ({
      ...prev,
      coins: prev.coins - cost,
      droneCount: prev.droneCount + 1,
    }));
    setCompanionLine(pickCompanionLine('robot', planet, assistant));
    showToast('探索機已升空巡邏');
  };

  const handleMutate = () => {
    const cost = 110 + save.mutationLevel * 95;
    if (save.coins < cost) {
      showToast(`需要 ${cost} AENO`);
      return;
    }
    soundRef.current?.evolve();
    setSave((prev) => ({
      ...prev,
      coins: prev.coins - cost,
      mutationLevel: prev.mutationLevel + 1,
    }));
    engineRef.current?.hopCompanion();
    setCompanionLine(pickCompanionLine('mutate', planet, assistant));
    showToast(`DNA 進化至 Lv.${save.mutationLevel + 1}`);
  };

  const handleFeed = () => {
    soundRef.current?.coin();
    engineRef.current?.hopCompanion();
    setSave((prev) => ({ ...prev, coins: prev.coins + 18 }));
    setCompanionLine(pickCompanionLine('feed', planet, assistant));
    showToast('餵食獎勵 +18 AENO');
  };

  const handleTalk = () => {
    soundRef.current?.click();
    engineRef.current?.hopCompanion();
    setCompanionLine(pickCompanionLine('talk', planet, assistant));
  };

  const handleSelectPlanet = (targetId: string) => {
    const target = getPlanet(targetId);
    const unlocked = save.unlockedPlanets.includes(targetId);
    if (!unlocked) {
      if (save.coins < target.unlockCost) {
        showToast(`解鎖 ${target.name} 需要 ${target.unlockCost} AENO`);
        return;
      }
      soundRef.current?.evolve();
      setSave((prev) => ({
        ...prev,
        coins: prev.coins - target.unlockCost,
        unlockedPlanets: [...prev.unlockedPlanets, targetId],
        planetId: targetId,
      }));
      engineRef.current?.setPlanet(target);
      setCompanionLine(pickCompanionLine('greet', target, getAssistant(target)));
      showToast(`已解鎖並前往 ${target.name}`);
      return;
    }
    if (targetId === save.planetId) return;
    soundRef.current?.planetSwitch();
    setSave((prev) => ({ ...prev, planetId: targetId }));
    engineRef.current?.setPlanet(target);
    setCompanionLine(pickCompanionLine('greet', target, getAssistant(target)));
    showToast(`切換至 ${target.name}`);
  };

  const speakWord = (word: string, locale: string) => {
    if (!('speechSynthesis' in window)) return;
    try {
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(word);
      u.lang = locale;
      u.rate = 0.9;
      window.speechSynthesis.speak(u);
    } catch {
      // Ignore synthesis errors
    }
  };

  const completeStudyCard = () => {
    soundRef.current?.coin();
    const reward = 28;
    setSave((prev) => ({ ...prev, coins: prev.coins + reward }));
    setCompanionLine(pickCompanionLine('study', planet, assistant));
    setStudyIdx((i) => (i + 1) % planet.studyCards.length);
    showToast(`語言學習獎勵 +${reward} AENO`);
  };

  const droneCost = 90 + save.droneCount * 65;
  const mutateCost = 110 + save.mutationLevel * 95;
  const activeCard = planet.studyCards[studyIdx % planet.studyCards.length];

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#0b1322]">
      {/* Isolated Full-Viewport WebGL Mount */}
      <div ref={mountRef} className="absolute inset-0 w-full h-full" />

      {/* Subtle Cinema Vignette (no backdrop-filter, zero event blocking) */}
      <div className="pointer-events-none absolute inset-0 cinema-vignette" />

      {contextLost && (
        <div className="absolute inset-0 z-50 flex items-center justify-center bg-[#0b1322]/90 text-center p-6">
          <div>
            <p className="font-display text-xl font-bold mb-2">3D 畫面暫時中斷</p>
            <button
              onClick={() => window.location.reload()}
              className="px-5 py-2.5 rounded-lg bg-amber-400 text-[#121620] font-semibold cursor-pointer"
            >
              重新載入
            </button>
          </div>
        </div>
      )}

      {/* ==================== TITLE SCREEN ==================== */}
      {mode === 'title' && (
        <div className="absolute inset-0 z-20 flex flex-col justify-between p-6 md:p-12 title-scrim pointer-events-none">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium tracking-wide text-white/85">
              {planet.name} · {planet.language}
            </span>
            <button
              onClick={toggleMute}
              className="pointer-events-auto h-10 w-10 flex items-center justify-center rounded-lg bg-[#0d1628]/70 border border-white/15 text-white/90 hover:bg-[#0d1628]/90 transition-colors cursor-pointer"
              aria-label="切換音效"
            >
              {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>
          </div>

          <div className="max-w-xl space-y-6 pb-4 pointer-events-auto">
            {/* Bespoke SVG Title Lockup */}
            <svg
              viewBox="0 0 380 86"
              className="w-[290px] sm:w-[360px] h-auto overflow-visible"
              aria-label="AENO Horizon"
            >
              <defs>
                <linearGradient id="aenoSun" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stopColor="#fff4d6" />
                  <stop offset="55%" stopColor="#f8c878" />
                  <stop offset="100%" stopColor="#eb8d5a" />
                </linearGradient>
              </defs>
              <circle cx="34" cy="40" r="22" fill="url(#aenoSun)" opacity="0.92" />
              <path
                d="M12 46 Q34 32 56 46 L52 60 Q34 50 16 60 Z"
                fill="#162338"
                opacity="0.9"
              />
              <text
                x="70"
                y="49"
                fill="#ffffff"
                fontFamily="Bricolage Grotesque, sans-serif"
                fontWeight="800"
                fontSize="50"
                letterSpacing="3"
              >
                AENO
              </text>
              <text
                x="72"
                y="72"
                fill="#f8d8a2"
                fontFamily="Plus Jakarta Sans, sans-serif"
                fontWeight="600"
                fontSize="14"
                letterSpacing="5.5"
              >
                HORIZON · 量子星球
              </text>
            </svg>

            <p className="text-sm sm:text-base text-white/85 leading-relaxed max-w-md">
              陽光灑落二十個語言星球。建立你的山谷聖所、陪伴動物夥伴，隨時出發參與 3D 狩獵衝刺挑戰。
            </p>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 max-w-md">
              <input
                type="text"
                value={nameInput}
                maxLength={14}
                onChange={(e) => setNameInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') enterHub();
                }}
                placeholder="輸入旅人代號"
                className="flex-1 h-12 px-4 rounded-xl bg-[#0b1322]/78 border border-white/20 text-white placeholder-white/50 text-sm focus:outline-none focus:border-amber-300"
              />
              <button
                onClick={enterHub}
                className="h-12 px-7 rounded-xl bg-amber-300 hover:bg-amber-200 active:scale-[0.98] text-[#141923] font-display font-bold text-sm tracking-wide transition-all cursor-pointer whitespace-nowrap shrink-0 flex items-center justify-center gap-2"
              >
                <Play className="w-4 h-4 fill-current" />
                進入世界
              </button>
            </div>

            <p className="text-xs text-white/65 tracking-wide">
              拖曳環繞視角 · Enter 開始 · H 隱藏介面 · 狩獵：WASD 移動 / Space 射擊 / Shift 衝刺
            </p>
          </div>
        </div>
      )}

      {/* ==================== SANCTUARY HUB HUD ==================== */}
      {mode === 'hub' && (
        <div className="absolute inset-0 z-20 pointer-events-none flex flex-col justify-between p-3 sm:p-5">
          {/* Minimal Perimeter Top Bar */}
          <div className="flex items-center justify-between gap-3">
            <div className="pointer-events-auto flex items-center gap-3 px-4 py-2 rounded-xl bg-[#0b1322]/82 border border-white/12">
              <span className="font-display font-extrabold tracking-wide text-white whitespace-nowrap shrink-0">
                AENO
              </span>
              <span className="text-white/25" aria-hidden="true">|</span>
              <div className="flex items-center gap-1.5 text-amber-300 font-mono-num text-sm font-bold whitespace-nowrap shrink-0">
                <Coins className="w-3.5 h-3.5" />
                {Math.floor(save.coins).toLocaleString()}
              </div>
              <span className="hidden sm:inline text-white/55 text-xs font-mono-num whitespace-nowrap shrink-0">
                +{incomePerSec.toFixed(1)}/s
              </span>
              <span className="hidden sm:inline text-white/25" aria-hidden="true">·</span>
              <span className="hidden sm:inline text-xs text-white/80 whitespace-nowrap shrink-0">
                Lv.{civLevel}
              </span>
              <span className="hidden md:inline text-white/25" aria-hidden="true">·</span>
              <span className="hidden md:inline text-xs text-white/75 whitespace-nowrap shrink-0">
                {planet.flag} {planet.name}
              </span>
            </div>

            <div className="pointer-events-auto flex items-center gap-2 shrink-0">
              <button
                onClick={cycleCamera}
                className="h-9 px-3 rounded-lg bg-[#0b1322]/82 border border-white/12 text-xs text-white/90 hover:bg-[#16233a] transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
                title="切換鏡頭"
              >
                <Camera className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">{CAMERA_LABELS[CAMERA_PRESETS[camPresetIdx]]}</span>
              </button>
              <button
                onClick={() => setZenMode((z) => !z)}
                className="h-9 w-9 rounded-lg bg-[#0b1322]/82 border border-white/12 text-white/90 hover:bg-[#16233a] transition-colors flex items-center justify-center cursor-pointer"
                title="淨空視角 (H)"
                aria-label="切換淨空視角"
              >
                {zenMode ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
              </button>
              <button
                onClick={toggleMute}
                className="h-9 w-9 rounded-lg bg-[#0b1322]/82 border border-white/12 text-white/90 hover:bg-[#16233a] transition-colors flex items-center justify-center cursor-pointer"
                title="切換音效"
                aria-label="切換音效"
              >
                {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {/* Toast */}
          {toast && (
            <div className="fixed top-16 left-1/2 -translate-x-1/2 z-40 px-4 py-2 rounded-lg bg-[#0b1322]/92 border border-amber-300/40 text-amber-200 text-xs font-medium tracking-wide whitespace-nowrap">
              {toast}
            </div>
          )}

          {/* Unified Collapsible Bottom Control Dock (zero side-panel clutter) */}
          {!zenMode && (
            <div className="flex flex-col items-center gap-1.5 mx-auto w-full max-w-[920px]">
              <button
                onClick={() => setDockOpen((o) => !o)}
                className="pointer-events-auto h-7 px-3.5 rounded-t-lg bg-[#0b1322]/86 border border-b-0 border-white/14 text-[11px] font-medium text-white/80 hover:text-white flex items-center gap-1 cursor-pointer"
              >
                {dockOpen ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronUp className="w-3.5 h-3.5" />}
                {dockOpen ? '收起面板' : '展開控制台'}
              </button>

              {dockOpen && (
                <div className="pointer-events-auto w-full rounded-2xl bg-[#0b1322]/88 border border-white/14 p-3 sm:p-3.5 space-y-3">
                  {/* Dock Header: Segmented Tabs + Primary Hunt Launch */}
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1 bg-white/6 p-1 rounded-xl">
                      <button
                        onClick={() => setDockTab('build')}
                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 flex items-center gap-1.5 ${
                          dockTab === 'build' ? 'bg-white text-[#101827]' : 'text-white/75 hover:text-white'
                        }`}
                      >
                        <Hammer className="w-3.5 h-3.5" />
                        建造
                      </button>
                      <button
                        onClick={() => setDockTab('companion')}
                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 flex items-center gap-1.5 ${
                          dockTab === 'companion' ? 'bg-white text-[#101827]' : 'text-white/75 hover:text-white'
                        }`}
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                        夥伴
                      </button>
                      <button
                        onClick={() => setDockTab('planets')}
                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 flex items-center gap-1.5 ${
                          dockTab === 'planets' ? 'bg-white text-[#101827]' : 'text-white/75 hover:text-white'
                        }`}
                      >
                        <Globe2 className="w-3.5 h-3.5" />
                        星球 ({save.unlockedPlanets.length}/{PLANETS.length})
                      </button>
                    </div>

                    <button
                      onClick={startHunt}
                      className="h-9 px-4 rounded-xl bg-amber-300 hover:bg-amber-200 active:scale-[0.98] text-[#141923] font-display font-bold text-xs tracking-wide transition-all cursor-pointer whitespace-nowrap shrink-0 flex items-center gap-1.5"
                    >
                      <Crosshair className="w-3.5 h-3.5" />
                      狩獵挑戰
                    </button>
                  </div>

                  {/* Tab 1: Village Building & Upgrades */}
                  {dockTab === 'build' && (
                    <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
                      {BUILDINGS.map((b) => {
                        const built = save.builtIds.includes(b.id);
                        return (
                          <button
                            key={b.id}
                            onClick={() => handleBuild(b.id)}
                            className={`flex flex-col items-start justify-center px-3 py-2 rounded-xl border text-left transition-colors cursor-pointer shrink-0 min-w-[116px] ${
                              built
                                ? 'bg-emerald-500/14 border-emerald-400/35 text-emerald-200'
                                : save.coins >= b.cost
                                ? 'bg-white/6 border-white/14 text-white hover:bg-white/12'
                                : 'bg-white/4 border-white/8 text-white/45'
                            }`}
                          >
                            <span className="text-xs font-semibold whitespace-nowrap">{b.name}</span>
                            <span className="text-[11px] font-mono-num mt-0.5 opacity-85 whitespace-nowrap">
                              {built ? `已建 · +${b.incomePerSec}/s` : `${b.cost} AENO`}
                            </span>
                          </button>
                        );
                      })}
                      <button
                        onClick={handleDispatchDrone}
                        className="flex flex-col items-start justify-center px-3 py-2 rounded-xl border bg-sky-500/14 border-sky-400/35 text-sky-100 hover:bg-sky-500/24 transition-colors cursor-pointer shrink-0 min-w-[122px]"
                      >
                        <span className="text-xs font-semibold flex items-center gap-1 whitespace-nowrap">
                          <Cpu className="w-3 h-3" /> 探索機 ({save.droneCount}/6)
                        </span>
                        <span className="text-[11px] font-mono-num mt-0.5 opacity-85 whitespace-nowrap">
                          {save.droneCount >= 6 ? '已滿額' : `${droneCost} AENO`}
                        </span>
                      </button>
                    </div>
                  )}

                  {/* Tab 2: Companion Interaction & Language Study */}
                  {dockTab === 'companion' && (
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-xs text-white/65">
                          {assistant.name} · {assistant.speciesZh} · DNA Lv.{save.mutationLevel}
                        </p>
                        <p className="text-sm text-white/95 truncate mt-0.5">{companionLine}</p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          onClick={handleTalk}
                          className="h-9 px-3 rounded-lg bg-white/8 hover:bg-white/15 border border-white/12 text-xs text-white cursor-pointer whitespace-nowrap"
                        >
                          聊天
                        </button>
                        <button
                          onClick={handleFeed}
                          className="h-9 px-3 rounded-lg bg-white/8 hover:bg-white/15 border border-white/12 text-xs text-white cursor-pointer whitespace-nowrap"
                        >
                          餵食 (+18)
                        </button>
                        <button
                          onClick={() => {
                            soundRef.current?.click();
                            setStudyIdx(0);
                            setStudyOpen(true);
                          }}
                          className="h-9 px-3 rounded-lg bg-sky-500/20 hover:bg-sky-500/32 border border-sky-400/40 text-xs text-sky-100 flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                        >
                          <BookOpen className="w-3.5 h-3.5" />
                          學外語
                        </button>
                        <button
                          onClick={handleMutate}
                          className="h-9 px-3 rounded-lg bg-fuchsia-500/18 hover:bg-fuchsia-500/30 border border-fuchsia-400/35 text-xs text-fuchsia-100 flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                        >
                          <Dna className="w-3.5 h-3.5" />
                          進化 ({mutateCost})
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Tab 3: 20 Language Planets Switcher */}
                  {dockTab === 'planets' && (
                    <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
                      {PLANETS.map((p) => {
                        const unlocked = save.unlockedPlanets.includes(p.id);
                        const active = p.id === save.planetId;
                        return (
                          <button
                            key={p.id}
                            onClick={() => handleSelectPlanet(p.id)}
                            className={`flex flex-col items-start px-3 py-2 rounded-xl border transition-colors cursor-pointer shrink-0 min-w-[116px] ${
                              active
                                ? 'bg-amber-300 border-amber-200 text-[#121620]'
                                : unlocked
                                ? 'bg-white/6 border-white/14 text-white hover:bg-white/12'
                                : 'bg-white/4 border-white/8 text-white/55 hover:bg-white/8'
                            }`}
                          >
                            <span className="text-xs font-semibold whitespace-nowrap">
                              {p.flag} {p.name}
                            </span>
                            <span className="text-[11px] font-mono-num mt-0.5 opacity-80 whitespace-nowrap">
                              {unlocked ? p.language : `解鎖 ${p.unlockCost}`}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* ==================== LANGUAGE STUDY MODAL ==================== */}
      {mode === 'hub' && studyOpen && activeCard && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#060b14]/70 p-4">
          <div className="w-full max-w-sm rounded-2xl bg-[#10192c] border border-white/15 p-6 text-center space-y-5">
            <div className="flex items-center justify-between">
              <span className="text-xs text-white/65">
                {planet.flag} {planet.language}
              </span>
              <button
                onClick={() => setStudyOpen(false)}
                className="h-8 w-8 rounded-lg flex items-center justify-center text-white/70 hover:bg-white/10 cursor-pointer"
                aria-label="關閉"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="py-4">
              <p className="font-display text-3xl font-bold text-white">{activeCard.word}</p>
              <p className="text-sm text-amber-200/90 mt-2">{activeCard.reading}</p>
              <p className="text-sm text-white/75 mt-1">{activeCard.meaning}</p>
            </div>
            <div className="flex items-center gap-2.5">
              <button
                onClick={() => speakWord(activeCard.word, planet.locale)}
                className="flex-1 h-11 rounded-xl bg-white/8 hover:bg-white/15 border border-white/12 text-xs font-semibold text-white cursor-pointer"
              >
                朗讀發音
              </button>
              <button
                onClick={completeStudyCard}
                className="flex-1 h-11 rounded-xl bg-amber-300 hover:bg-amber-200 text-[#121620] font-display font-bold text-xs cursor-pointer"
              >
                記住了 (+28)
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ==================== WILD HUNT MINI-GAME HUD ==================== */}
      {mode === 'hunt' && (
        <div className="absolute inset-0 z-20 pointer-events-none flex flex-col justify-between p-4 sm:p-6">
          {/* Top Perimeter Counters */}
          <div className="flex items-start justify-between gap-4">
            <div className="flex flex-col gap-1.5 px-4 py-2.5 rounded-xl bg-[#0b1322]/84 border border-white/14">
              <div className="flex items-baseline gap-3">
                <span className="font-mono-num text-2xl font-bold text-white">{huntHud.score.toLocaleString()}</span>
                {huntHud.combo > 1 && (
                  <span className="font-mono-num text-sm font-bold text-amber-300">×{huntHud.combo}</span>
                )}
              </div>
              <div className="flex items-center gap-1.5">
                {Array.from({ length: huntHud.maxHp }).map((_, i) => (
                  <Heart
                    key={i}
                    className={`w-4 h-4 ${i < huntHud.hp ? 'fill-rose-400 text-rose-400' : 'text-white/25'}`}
                  />
                ))}
              </div>
            </div>

            <div className="flex items-center gap-2 pointer-events-auto">
              <div className="px-4 py-2 rounded-xl bg-[#0b1322]/84 border border-white/14 text-right">
                <p className="font-mono-num text-xl font-bold text-amber-300">{huntHud.timeLeft}s</p>
                <p className="text-[11px] text-white/65">Wave {huntHud.wave}</p>
              </div>
              <button
                onClick={() => engineRef.current?.togglePauseHunt()}
                className="h-12 w-12 rounded-xl bg-[#0b1322]/84 border border-white/14 text-white hover:bg-[#16233a] flex items-center justify-center cursor-pointer"
                aria-label="暫停"
              >
                <Pause className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* Mobile Touch Controls */}
          <div className="flex items-end justify-between md:hidden pb-2 pointer-events-auto">
            <div className="grid grid-cols-3 gap-1.5">
              <div />
              <button
                onPointerDown={() => engineRef.current?.setVirtualMove(0, 1)}
                onPointerUp={() => engineRef.current?.setVirtualMove(0, 0)}
                onPointerCancel={() => engineRef.current?.setVirtualMove(0, 0)}
                className="w-12 h-12 rounded-xl bg-[#0b1322]/80 border border-white/16 text-white text-sm font-bold"
              >
                ↑
              </button>
              <div />
              <button
                onPointerDown={() => engineRef.current?.setVirtualMove(-1, 0)}
                onPointerUp={() => engineRef.current?.setVirtualMove(0, 0)}
                onPointerCancel={() => engineRef.current?.setVirtualMove(0, 0)}
                className="w-12 h-12 rounded-xl bg-[#0b1322]/80 border border-white/16 text-white text-sm font-bold"
              >
                ←
              </button>
              <button
                onPointerDown={() => engineRef.current?.setVirtualMove(0, -1)}
                onPointerUp={() => engineRef.current?.setVirtualMove(0, 0)}
                onPointerCancel={() => engineRef.current?.setVirtualMove(0, 0)}
                className="w-12 h-12 rounded-xl bg-[#0b1322]/80 border border-white/16 text-white text-sm font-bold"
              >
                ↓
              </button>
              <button
                onPointerDown={() => engineRef.current?.setVirtualMove(1, 0)}
                onPointerUp={() => engineRef.current?.setVirtualMove(0, 0)}
                onPointerCancel={() => engineRef.current?.setVirtualMove(0, 0)}
                className="w-12 h-12 rounded-xl bg-[#0b1322]/80 border border-white/16 text-white text-sm font-bold"
              >
                →
              </button>
            </div>

            <div className="flex items-center gap-2.5">
              <button
                onPointerDown={() => engineRef.current?.triggerDash()}
                className="w-14 h-14 rounded-full bg-sky-500/80 border border-white/25 text-white text-xs font-bold"
              >
                衝刺
              </button>
              <button
                onPointerDown={() => engineRef.current?.triggerFire()}
                className="w-16 h-16 rounded-full bg-amber-300 text-[#121620] text-xs font-bold"
              >
                射擊
              </button>
            </div>
          </div>

          {/* Desktop Control Hint */}
          <p className="hidden md:block text-center text-xs text-white/75 tracking-wide">
            WASD 移動 · Space / 點擊 射擊（自動輔助瞄準）· Shift 衝刺閃避 · Esc 暫停
          </p>

          {/* Pause / Victory / Game Over Modal */}
          {huntHud.phase !== 'playing' && (
            <div className="pointer-events-auto fixed inset-0 z-30 flex items-center justify-center bg-[#060b14]/68 p-4">
              <div className="w-full max-w-sm rounded-2xl bg-[#10192c] border border-white/15 p-7 text-center space-y-5">
                <h2 className="font-display text-2xl font-extrabold text-white">
                  {huntHud.phase === 'paused'
                    ? '遊戲暫停'
                    : huntHud.phase === 'victory'
                    ? '狩獵勝利！'
                    : '挑戰結束'}
                </h2>
                <div className="grid grid-cols-3 gap-2 py-2 border-y border-white/10">
                  <div>
                    <p className="font-mono-num text-lg font-bold text-white">{huntHud.score.toLocaleString()}</p>
                    <p className="text-[11px] text-white/55">分數</p>
                  </div>
                  <div>
                    <p className="font-mono-num text-lg font-bold text-white">{huntHud.kills}</p>
                    <p className="text-[11px] text-white/55">擊倒</p>
                  </div>
                  <div>
                    <p className="font-mono-num text-lg font-bold text-amber-300">+{huntHud.rewardCoins}</p>
                    <p className="text-[11px] text-white/55">AENO</p>
                  </div>
                </div>
                <div className="flex flex-col gap-2.5">
                  {huntHud.phase === 'paused' ? (
                    <button
                      onClick={() => engineRef.current?.togglePauseHunt()}
                      className="h-11 rounded-xl bg-amber-300 hover:bg-amber-200 text-[#121620] font-display font-bold text-sm cursor-pointer"
                    >
                      繼續挑戰
                    </button>
                  ) : (
                    <button
                      onClick={() => engineRef.current?.startHuntRun()}
                      className="h-11 rounded-xl bg-amber-300 hover:bg-amber-200 text-[#121620] font-display font-bold text-sm flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <RotateCcw className="w-4 h-4" />
                      再玩一局
                    </button>
                  )}
                  <button
                    onClick={returnToHub}
                    className="h-11 rounded-xl bg-white/8 hover:bg-white/15 border border-white/12 text-white text-sm font-medium cursor-pointer"
                  >
                    返回聖所
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
