import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Axe,
  CloudRain,
  Coins,
  Compass,
  Fish,
  Heart,
  Home,
  Maximize,
  Minimize,
  Moon,
  Settings,
  Sparkles,
  Sun,
  Trees,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { HouseModal } from './components/HouseModal';
import { InventoryDrawer } from './components/InventoryDrawer';
import { PixelFishIcon } from './components/PixelFishIcon';
import { TouchControls } from './components/TouchControls';
import { WorldAtlasModal } from './components/WorldAtlasModal';
import { COUNTRIES, COUNTRY_BY_ID, WATER_BY_ID, WATERS } from './game/atlasData';
import { audio } from './game/audio';
import {
  BAIT_BY_ID,
  BAITS,
  BOAT_BY_ID,
  FISH_SPECIES,
  LINE_BY_ID,
  RARITY_META,
  REEL_BY_ID,
  ROD_BY_ID,
} from './game/catalogData';
import { QuietWatersEngine } from './game/engine';
import {
  createInitialSave,
  formatGameClock,
  getTimeLabel,
  loadSave,
  persistSave,
} from './game/saveAndFish';
import {
  ActiveModal,
  CaughtFish,
  FishSpecies,
  HouseState,
  HudSnapshot,
  SaveData,
  WaterBody,
  WeatherKind,
} from './game/types';

type GameState = 'TITLE_MENU' | 'PLAYING';

const INITIAL_HUD: HudSnapshot = {
  day: 1,
  timeOfDay: 0.34,
  weather: 'clear',
  fishingPhase: 'idle',
  castPower: 0,
  tension: 0,
  fishProgress: 0,
  fishPulling: false,
  hookedFishName: null,
  nearSpot: 'none',
  hintText: '',
  wormsCooldownSec: 0,
  isSpinning: false,
  activeLureKind: null,
  retrieveSpeed: 14,
  retrieveProgress: 0,
  retrieveStyle: 'none',
  lureDepthM: 0.5,
  depthZone: 'surface',
  activeLureSpeedRange: null,
  floatDepthM: 1.2,
  floatDepthZone: 'mid',
  floatMaxDepthM: 5,
  targetFishPreview: [],
  rodLoad: 0,
  reelLoad: 0,
  lineLoad: 0,
  weakestPart: 'line',
  hookedWeightKg: null,
  overloaded: false,
  inBoat: false,
  hasBoat: false,
  boatName: null,
  canDisembark: false,
  shoreDistanceM: 0,
  waterZoneLabel: 'Прибрежье',
  mapWaterType: 'pond',
  currentDepthM: 1.5,
  toolMode: 'rod',
  wood: 0,
  houseStage: 0,
  houseHasBed: false,
  insideHouse: false,
  houseSceneState: 'none',
  nearHouseSpot: 'none',
  isNightDanger: false,
  beastActive: false,
  playerHp: 100,
  pierDistanceM: 0,
  pierDirX: 0,
  pierDirY: 0,
};

const DEPTH_ZONE_LABELS = {
  surface: 'Поверхность',
  mid: 'Толща',
  bottom: 'У дна',
} as const;

const WEATHER_LABELS: Record<WeatherKind, string> = {
  clear: 'Ясно',
  rain: 'Дождь',
  snow: 'Снег',
  mist: 'Туман',
  petals: 'Лепестки',
};

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<QuietWatersEngine | null>(null);
  const saveRef = useRef<SaveData>(loadSave());

  const [gameState, setGameState] = useState<GameState>('TITLE_MENU');
  const [save, setSave] = useState<SaveData>(saveRef.current);
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [modal, setModal] = useState<ActiveModal>(null);
  const [lastCatch, setLastCatch] = useState<{ species: FishSpecies; caught: CaughtFish } | null>(null);
  const [beastAlert, setBeastAlert] = useState<string | null>(null);
  const [isTouchDevice, setIsTouchDevice] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const catchTimerRef = useRef<number | null>(null);
  const beastTimerRef = useRef<number | null>(null);

  const commitSave = useCallback((updater: (prev: SaveData) => SaveData) => {
    setSave((prev) => {
      const next = updater(prev);
      saveRef.current = next;
      persistSave(next);
      engineRef.current?.syncSave(next);
      return next;
    });
  }, []);

  const currentWater = useMemo(
    () => WATER_BY_ID[save.currentWaterId] || WATERS[0],
    [save.currentWaterId],
  );
  const currentCountry = useMemo(
    () => COUNTRY_BY_ID[currentWater.countryId] || COUNTRIES[0],
    [currentWater.countryId],
  );

  useEffect(() => {
    const check = () => {
      setIsTouchDevice(
        window.matchMedia('(pointer: coarse)').matches || window.innerWidth < 768,
      );
    };
    check();
    window.addEventListener('resize', check);
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    onFsChange();
    document.addEventListener('fullscreenchange', onFsChange);
    return () => {
      window.removeEventListener('resize', check);
      document.removeEventListener('fullscreenchange', onFsChange);
    };
  }, []);

  const toggleFullscreen = useCallback(async () => {
    audio.playClick();
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen?.();
      } else {
        await document.exitFullscreen?.();
      }
    } catch {
      // Ignore if fullscreen API is unsupported in WebView
    }
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    audio.setEnabled(saveRef.current.soundEnabled);

    const engine = new QuietWatersEngine(canvas, {
      onHudUpdate: (snapshot) => setHud(snapshot),
      onFishCaught: (species, caught) => {
        setLastCatch({ species, caught });
        if (catchTimerRef.current) window.clearTimeout(catchTimerRef.current);
        catchTimerRef.current = window.setTimeout(() => setLastCatch(null), 5500);

        commitSave((prev) => {
          const prevEntry = prev.codex[species.id];
          const bestWeightKg = Math.max(prevEntry?.bestWeightKg || 0, caught.weightKg);
          const bestLengthCm = Math.max(prevEntry?.bestLengthCm || 0, caught.lengthCm);
          const xpGain =
            species.rarity === 'legendary'
              ? 120
              : species.rarity === 'epic'
                ? 55
                : species.rarity === 'rare'
                  ? 28
                  : species.rarity === 'uncommon'
                    ? 14
                    : 8;
          return {
            ...prev,
            xp: prev.xp + xpGain,
            keepnet: [caught, ...prev.keepnet],
            codex: {
              ...prev.codex,
              [species.id]: {
                count: (prevEntry?.count || 0) + 1,
                bestWeightKg,
                bestLengthCm,
                firstWaterId: prevEntry?.firstWaterId || caught.waterId,
                lastCaughtAt: Date.now(),
              },
            },
            waterCatches: {
              ...prev.waterCatches,
              [caught.waterId]: (prev.waterCatches[caught.waterId] || 0) + 1,
            },
          };
        });
      },
      onFishEscaped: () => {},
      onLineSnap: (lineId) => {
        commitSave((prev) => {
          const nextQty = Math.max(0, (prev.lines[lineId] || 0) - 1);
          const nextLines = { ...prev.lines, [lineId]: nextQty };
          return {
            ...prev,
            lines: nextLines,
            equippedLineId: nextQty > 0 ? lineId : null,
          };
        });
      },
      onRodBreak: (rodId) => {
        commitSave((prev) => {
          const nextOwned = prev.ownedRodIds.filter((id) => id !== rodId);
          return {
            ...prev,
            ownedRodIds: nextOwned,
            equippedRodId: nextOwned[0] || '',
          };
        });
      },
      onReelBreak: (reelId) => {
        commitSave((prev) => {
          const nextOwned = prev.ownedReelIds.filter((id) => id !== reelId);
          return {
            ...prev,
            ownedReelIds: nextOwned,
            equippedReelId: nextOwned[0] || '',
          };
        });
      },
      onBaitConsumed: (baitId) => {
        commitSave((prev) => {
          const spec = BAIT_BY_ID[baitId];
          if (spec?.reusable) return prev;
          const nextCount = Math.max(0, (prev.baits[baitId] || 0) - 1);
          const nextBaits = { ...prev.baits, [baitId]: nextCount };
          let nextEquipped = prev.equippedBaitId;
          if (nextCount <= 0 && prev.equippedBaitId === baitId) {
            const fallback = Object.entries(nextBaits).find(([, qty]) => qty > 0);
            nextEquipped = fallback ? fallback[0] : 'bait_worm';
          }
          return {
            ...prev,
            baits: nextBaits,
            equippedBaitId: nextEquipped,
          };
        });
      },
      onDigWorms: () => {
        commitSave((prev) => ({
          ...prev,
          baits: { ...prev.baits, bait_worm: (prev.baits.bait_worm || 0) + 8 },
          equippedBaitId:
            prev.equippedRodId &&
            ROD_BY_ID[prev.equippedRodId]?.kind === 'float' &&
            (prev.baits[prev.equippedBaitId] || 0) <= 0
              ? 'bait_worm'
              : prev.equippedBaitId,
        }));
      },
      onChopWood: (amount) => {
        commitSave((prev) => ({
          ...prev,
          wood: (prev.wood || 0) + amount,
        }));
      },
      onOpenMarket: () => setModal('market'),
      onOpenTackle: () => setModal('tackle'),
      onOpenAtlas: () => setModal('atlas'),
      onOpenHouse: () => setModal('house'),
      onBeastAttack: () => {
        let lostCoins = 0;
        let lostFish = false;
        commitSave((prev) => {
          lostCoins = Math.min(30, Math.round(prev.coins * 0.15));
          lostFish = prev.keepnet.length > 0;
          return {
            ...prev,
            coins: Math.max(0, prev.coins - lostCoins),
            keepnet: lostFish ? prev.keepnet.slice(1) : prev.keepnet,
          };
        });
        const penalty =
          lostCoins > 0 && lostFish
            ? `Потеряно ${lostCoins} монет и 1 рыба из садка.`
            : lostCoins > 0
              ? `Потеряно ${lostCoins} монет.`
              : lostFish
                ? 'Потеряна 1 рыба из садка.'
                : 'Вы очнулись у пирса.';
        setBeastAlert(`Ночью напали волки! ${penalty} Спите в доме, чтобы защититься.`);
        if (beastTimerRef.current) window.clearTimeout(beastTimerRef.current);
        beastTimerRef.current = window.setTimeout(() => setBeastAlert(null), 7000);
      },
      onSeaDevilAttack: () => {
        let lostCoins = 0;
        let hadFish = false;
        commitSave((prev) => {
          lostCoins = Math.round(prev.coins * 0.2);
          hadFish = prev.keepnet.length > 0;
          return {
            ...prev,
            coins: Math.max(0, prev.coins - lostCoins),
            ownedRodIds: [],
            equippedRodId: '',
            ownedReelIds: [],
            equippedReelId: '',
            lines: {},
            equippedLineId: null,
            keepnet: [],
          };
        });
        const extras = [
          lostCoins > 0 ? `−${lostCoins} монет` : '',
          hadFish ? 'улов потерян' : '',
        ]
          .filter(Boolean)
          .join(', ');
        setBeastAlert(
          `Ночью на лодку выпрыгнул Морской чёрт! Вы очнулись на берегу без снастей${extras ? ` (${extras})` : ''}.`,
        );
        if (beastTimerRef.current) window.clearTimeout(beastTimerRef.current);
        beastTimerRef.current = window.setTimeout(() => setBeastAlert(null), 14000);
      },
      onTimeSave: (day, timeOfDay) => {
        commitSave((prev) => ({ ...prev, day, timeOfDay }));
      },
    });

    engineRef.current = engine;
    const initWater = WATER_BY_ID[saveRef.current.currentWaterId] || WATERS[0];
    const initCountry = COUNTRY_BY_ID[initWater.countryId] || COUNTRIES[0];
    engine.resize(window.innerWidth, window.innerHeight);
    engine.loadLocation(initWater, initCountry, saveRef.current);
    engine.setTitleMode(true);
    engine.start();

    const onResize = () => engine.resize(window.innerWidth, window.innerHeight);
    window.addEventListener('resize', onResize);

    return () => {
      window.removeEventListener('resize', onResize);
      if (catchTimerRef.current) window.clearTimeout(catchTimerRef.current);
      if (beastTimerRef.current) window.clearTimeout(beastTimerRef.current);
      engine.destroy();
      engineRef.current = null;
    };
  }, [commitSave]);

  useEffect(() => {
    engineRef.current?.setPaused(modal !== null);
  }, [modal]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (gameState !== 'PLAYING') return;
      if (e.code === 'Escape') {
        setModal(null);
        return;
      }
      if (modal) return;
      if (e.code === 'KeyI' || e.code === 'Tab') {
        e.preventDefault();
        audio.playClick();
        setModal('keepnet');
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [gameState, modal]);

  const handleStartGame = () => {
    audio.unlock();
    audio.playClick();
    setGameState('PLAYING');
    engineRef.current?.setTitleMode(false);
  };

  const handleTravel = (water: WaterBody, unlockCost: number) => {
    if (save.coins < unlockCost) return;
    audio.playCoin();
    const country = COUNTRY_BY_ID[water.countryId];
    if (!country) return;

    let nextSave!: SaveData;
    commitSave((prev) => {
      nextSave = {
        ...prev,
        coins: prev.coins - unlockCost,
        currentWaterId: water.id,
        unlockedCountryIds: prev.unlockedCountryIds.includes(water.countryId)
          ? prev.unlockedCountryIds
          : [...prev.unlockedCountryIds, water.countryId],
        unlockedWaterIds: prev.unlockedWaterIds.includes(water.id)
          ? prev.unlockedWaterIds
          : [...prev.unlockedWaterIds, water.id],
        visitedWaterIds: prev.visitedWaterIds.includes(water.id)
          ? prev.visitedWaterIds
          : [...prev.visitedWaterIds, water.id],
      };
      return nextSave;
    });

    engineRef.current?.loadLocation(water, country, nextSave || saveRef.current);
    setModal(null);
    if (gameState === 'TITLE_MENU') {
      setGameState('PLAYING');
      engineRef.current?.setTitleMode(false);
    }
  };

  const handleReleaseFish = (uid: string) => {
    audio.playSplash(0.45);
    commitSave((prev) => ({
      ...prev,
      keepnet: prev.keepnet.filter((f) => f.uid !== uid),
    }));
  };

  const handleSellFish = (uid: string) => {
    audio.playCoin();
    commitSave((prev) => {
      const fish = prev.keepnet.find((f) => f.uid === uid);
      if (!fish) return prev;
      return {
        ...prev,
        coins: prev.coins + fish.value,
        keepnet: prev.keepnet.filter((f) => f.uid !== uid),
      };
    });
  };

  const handleSellAllFish = () => {
    if (save.keepnet.length === 0) return;
    audio.playCoin();
    commitSave((prev) => {
      const sum = prev.keepnet.reduce((a, f) => a + f.value, 0);
      return { ...prev, coins: prev.coins + sum, keepnet: [] };
    });
  };

  const pickCompatibleBaitForRod = (prev: SaveData, rodId: string): string => {
    const rod = ROD_BY_ID[rodId];
    if (!rod) return prev.equippedBaitId;
    const current = BAIT_BY_ID[prev.equippedBaitId];
    const currentOk =
      current &&
      (rod.kind === 'float'
        ? current.kind === 'bait' && (prev.baits[current.id] || 0) > 0
        : current.kind !== 'bait' && prev.ownedLureIds.includes(current.id));
    if (currentOk) return prev.equippedBaitId;

    const match = BAITS.find((b) =>
      rod.kind === 'float'
        ? b.kind === 'bait' && (prev.baits[b.id] || 0) > 0
        : b.kind !== 'bait' && prev.ownedLureIds.includes(b.id),
    );
    return match ? match.id : prev.equippedBaitId;
  };

  const handleEquipRod = (rodId: string) => {
    audio.playClick();
    commitSave((prev) => ({
      ...prev,
      equippedRodId: rodId,
      equippedBaitId: pickCompatibleBaitForRod(prev, rodId),
    }));
  };

  const handleBuyRod = (rodId: string) => {
    const rod = ROD_BY_ID[rodId];
    if (!rod || save.ownedRodIds.includes(rodId) || save.coins < rod.price) return;
    audio.playCoin();
    commitSave((prev) => ({
      ...prev,
      coins: prev.coins - rod.price,
      ownedRodIds: [...prev.ownedRodIds, rodId],
      equippedRodId: rodId,
      equippedBaitId: pickCompatibleBaitForRod(prev, rodId),
    }));
  };

  const handleBuyReel = (reelId: string) => {
    const reel = REEL_BY_ID[reelId];
    if (!reel || save.ownedReelIds.includes(reelId) || save.coins < reel.price) return;
    audio.playCoin();
    commitSave((prev) => ({
      ...prev,
      coins: prev.coins - reel.price,
      ownedReelIds: [...prev.ownedReelIds, reelId],
      equippedReelId: reelId,
    }));
  };

  const handleBuyLine = (lineId: string) => {
    const line = LINE_BY_ID[lineId];
    if (!line || save.coins < line.price) return;
    audio.playCoin();
    commitSave((prev) => ({
      ...prev,
      coins: prev.coins - line.price,
      lines: { ...prev.lines, [lineId]: (prev.lines[lineId] || 0) + 1 },
      equippedLineId: lineId,
    }));
  };

  const handleBuyBoat = (boatId: string) => {
    const boat = BOAT_BY_ID[boatId];
    if (!boat || save.ownedBoatIds.includes(boatId) || save.coins < boat.price) return;
    audio.playCoin();
    commitSave((prev) => ({
      ...prev,
      coins: prev.coins - boat.price,
      ownedBoatIds: [...prev.ownedBoatIds, boatId],
      equippedBoatId: boatId,
    }));
  };

  const handleBuyBaitOrLure = (baitId: string) => {
    const bait = BAIT_BY_ID[baitId];
    if (!bait || save.coins < bait.pricePerPack) return;
    if (bait.reusable && save.ownedLureIds.includes(baitId)) return;
    audio.playCoin();
    commitSave((prev) => {
      const rod = ROD_BY_ID[prev.equippedRodId];
      const matchesRod =
        rod && (rod.kind === 'float' ? bait.kind === 'bait' : bait.kind !== 'bait');
      if (bait.reusable) {
        return {
          ...prev,
          coins: prev.coins - bait.pricePerPack,
          ownedLureIds: [...prev.ownedLureIds, baitId],
          equippedBaitId: matchesRod ? baitId : prev.equippedBaitId,
        };
      }
      return {
        ...prev,
        coins: prev.coins - bait.pricePerPack,
        baits: { ...prev.baits, [baitId]: (prev.baits[baitId] || 0) + bait.packSize },
        equippedBaitId: matchesRod ? baitId : prev.equippedBaitId,
      };
    });
  };

  const handleGrantEmergencyLine = () => {
    audio.playClick();
    commitSave((prev) => {
      const totalLines = Object.values(prev.lines).reduce((s, n) => s + Math.max(0, n), 0);
      if (totalLines > 0 || prev.keepnet.length > 0 || prev.coins >= 14) return prev;
      return {
        ...prev,
        lines: { ...prev.lines, line_nylon_18: 1 },
        equippedLineId: 'line_nylon_18',
      };
    });
  };

  const handleGrantEmergencyRod = () => {
    audio.playClick();
    commitSave((prev) => {
      if (prev.ownedRodIds.length > 0 || prev.keepnet.length > 0 || prev.coins >= 45) return prev;
      return {
        ...prev,
        ownedRodIds: ['rod_bamboo'],
        equippedRodId: 'rod_bamboo',
        equippedBaitId: pickCompatibleBaitForRod(prev, 'rod_bamboo'),
      };
    });
  };

  const handleGrantEmergencyReel = () => {
    audio.playClick();
    commitSave((prev) => {
      if (prev.ownedReelIds.length > 0 || prev.keepnet.length > 0 || prev.coins >= 45) return prev;
      return {
        ...prev,
        ownedReelIds: ['reel_basic'],
        equippedReelId: 'reel_basic',
      };
    });
  };

  const handleGrantStarterKit = () => {
    audio.playCatch('uncommon');
    commitSave((prev) => {
      const nextRods = prev.ownedRodIds.includes('rod_bamboo')
        ? prev.ownedRodIds
        : [...prev.ownedRodIds, 'rod_bamboo'];
      const nextReels = prev.ownedReelIds.includes('reel_basic')
        ? prev.ownedReelIds
        : [...prev.ownedReelIds, 'reel_basic'];
      const nextLines = {
        ...prev.lines,
        line_nylon_18: Math.max(1, prev.lines.line_nylon_18 || 0),
      };
      const nextBaits = {
        ...prev.baits,
        bait_worm: Math.max(10, prev.baits.bait_worm || 0),
      };
      return {
        ...prev,
        ownedRodIds: nextRods,
        equippedRodId: prev.equippedRodId || 'rod_bamboo',
        ownedReelIds: nextReels,
        equippedReelId: prev.equippedReelId || 'reel_basic',
        lines: nextLines,
        equippedLineId: prev.equippedLineId || 'line_nylon_18',
        baits: nextBaits,
        equippedBaitId: 'bait_worm',
      };
    });
    setBeastAlert(null);
  };

  const handleBuildHouseStage = (nextStage: 1 | 2, costWood: number) => {
    if (save.wood < costWood || save.house.stage >= nextStage) return;
    audio.playCatch(nextStage === 2 ? 'rare' : 'uncommon');
    commitSave((prev) => ({
      ...prev,
      wood: prev.wood - costWood,
      house: { ...prev.house, stage: nextStage },
    }));
  };

  const handleCraftFurniture = (key: keyof Omit<HouseState, 'stage'>, costWood: number) => {
    if (save.wood < costWood || save.house.stage < 2 || save.house[key]) return;
    audio.playCoin();
    commitSave((prev) => ({
      ...prev,
      wood: prev.wood - costWood,
      house: { ...prev.house, [key]: true },
    }));
  };

  const handleSleepAtHouse = () => {
    setModal(null);
    engineRef.current?.sleepAtHouse();
  };

  const toggleSound = () => {
    const next = !save.soundEnabled;
    audio.setEnabled(next);
    if (next) audio.playClick();
    commitSave((prev) => ({ ...prev, soundEnabled: next }));
  };

  const cycleWeather = () => {
    audio.playClick();
    const order: WeatherKind[] = ['clear', 'mist', 'rain', 'snow', 'petals'];
    const next = order[(order.indexOf(hud.weather) + 1) % order.length];
    engineRef.current?.setWeather(next);
  };

  const handleResetSave = () => {
    const fresh = createInitialSave();
    saveRef.current = fresh;
    persistSave(fresh);
    setSave(fresh);
    const w = WATER_BY_ID[fresh.currentWaterId] || WATERS[0];
    const c = COUNTRY_BY_ID[w.countryId] || COUNTRIES[0];
    engineRef.current?.loadLocation(w, c, fresh);
    setConfirmReset(false);
    setLastCatch(null);
    setModal(null);
  };

  const activeRod = save.equippedRodId ? ROD_BY_ID[save.equippedRodId] || null : null;
  const activeReel = save.equippedReelId ? REEL_BY_ID[save.equippedReelId] || null : null;
  const activeLine =
    save.equippedLineId && (save.lines[save.equippedLineId] || 0) > 0
      ? LINE_BY_ID[save.equippedLineId] || null
      : null;
  const activeBait = BAIT_BY_ID[save.equippedBaitId] || null;
  const baitCompatible =
    activeRod !== null &&
    activeBait !== null &&
    (activeRod.kind === 'float'
      ? activeBait.kind === 'bait' && (save.baits[activeBait.id] || 0) > 0
      : activeBait.kind !== 'bait' && save.ownedLureIds.includes(activeBait.id));
  const activeBaitQty = activeBait && !activeBait.reusable ? save.baits[activeBait.id] || 0 : 0;
  const showTouch =
    gameState === 'PLAYING' &&
    modal === null &&
    (save.showTouchControls === true || (save.showTouchControls === null && isTouchDevice));
  const totalLineSpools = Object.values(save.lines).reduce((s, n) => s + Math.max(0, n), 0);
  const isGearSoftlocked =
    save.keepnet.length === 0 &&
    save.coins < 100 &&
    (save.ownedRodIds.length === 0 || save.ownedReelIds.length === 0 || totalLineSpools === 0);
  const pierAngleDeg = Math.round((Math.atan2(hud.pierDirY, hud.pierDirX) * 180) / Math.PI);

  return (
    <div className="relative w-full h-[100dvh] overflow-hidden bg-[#0e151d]">
      <canvas
        ref={canvasRef}
        className="block w-full h-full canvas-crisp cursor-crosshair touch-none"
      />

      {/* ================= TITLE SCREEN ================= */}
      {gameState === 'TITLE_MENU' && (
        <div className="fixed inset-0 z-30 flex flex-col items-center justify-between py-12 px-5 safe-top safe-bottom safe-x pointer-events-none">
          <div className="mt-6 text-center max-w-xl px-5 py-4 bg-[#1c1612]/80 border-2 border-[#75583d]">
            <h1 className="font-pixel text-4xl sm:text-6xl font-bold tracking-wide text-[#f7e7c0]">
              Тихие Воды
            </h1>
            <p className="mt-2 text-xs sm:text-sm text-[#d9ccb8]">
              Уютная пиксельная рыбалка с видом сверху
            </p>
            <p className="mt-1.5 text-[11px] text-[#b5a38e]">
              {COUNTRIES.length} стран · {WATERS.length} водоёмов · {FISH_SPECIES.length} видов рыб
            </p>
          </div>

          <div className="flex flex-col items-center gap-2.5 mb-4 pointer-events-auto">
            <button
              onClick={handleStartGame}
              className="pixel-btn px-10 py-3.5 text-lg font-pixel font-semibold tracking-wider bg-[#d99d43] hover:bg-[#e8ab4f] text-[#1c140a] border-[#fae099] cursor-pointer"
            >
              Играть
            </button>
          </div>
        </div>
      )}

      {/* ================= ACTIVE HUD ================= */}
      {gameState === 'PLAYING' && (
        <>
          {/* Top Bar */}
          <div className="fixed inset-x-0 top-0 z-20 flex flex-wrap items-start justify-between gap-2 p-2.5 sm:p-3 safe-top safe-x pointer-events-none">
            <div className="pixel-panel px-3 py-2 flex flex-wrap items-center gap-x-3 gap-y-1 pointer-events-auto max-w-full">
              <div className="text-left min-w-0">
                <div className="font-pixel text-sm sm:text-base text-[#f7e7c0] leading-tight truncate max-w-[210px] sm:max-w-[280px]">
                  {currentWater.name}
                </div>
                <div className="text-[11px] text-[#b5a38e] truncate max-w-[240px] sm:max-w-[360px]">
                  {currentCountry.name} · {currentWater.city} ({currentWater.regionNote}) · {currentWater.depthMeters} м · цена ×{currentWater.priceMult.toFixed(2)}
                </div>
              </div>

              <div className="h-6 w-px bg-[#4a3a2d] hidden sm:block" />

              <div className="text-[11px] sm:text-xs text-[#e3d7c5] font-mono-num whitespace-nowrap">
                День {hud.day} · {formatGameClock(hud.timeOfDay)} · {getTimeLabel(hud.timeOfDay)}
              </div>

              <button
                onClick={cycleWeather}
                className="text-[11px] text-[#cfc3b2] hover:text-white inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                title="Сменить погоду"
              >
                {hud.weather === 'rain' ? (
                  <CloudRain className="w-3.5 h-3.5 text-[#7ec8f2]" />
                ) : hud.weather === 'snow' || hud.weather === 'petals' ? (
                  <Sparkles className="w-3.5 h-3.5 text-[#ffc9de]" />
                ) : getTimeLabel(hud.timeOfDay) === 'Ночь' ? (
                  <Moon className="w-3.5 h-3.5 text-[#b5c9f5]" />
                ) : (
                  <Sun className="w-3.5 h-3.5 text-[#f5d27a]" />
                )}
                {WEATHER_LABELS[hud.weather]}
              </button>

              <div className="inline-flex items-center gap-1 text-xs sm:text-sm font-mono-num text-[#f5d27a] font-bold">
                <Coins className="w-3.5 h-3.5" />
                {save.coins}
              </div>

              <div className="inline-flex items-center gap-1 text-xs font-mono-num text-[#d6be96]" title="Брёвна для дома и мебели">
                <Trees className="w-3.5 h-3.5 text-[#8ad198]" />
                {save.wood}
              </div>

              {hud.pierDistanceM > 18 && (
                <div
                  className="inline-flex items-center gap-1 text-[11px] font-mono-num text-[#8be8ff] pl-1 border-l border-[#4a3a2d]"
                  title="Направление к пирсу и дому"
                >
                  <Compass className="w-3.5 h-3.5" />
                  <span
                    className="inline-block leading-none font-bold"
                    style={{ transform: `rotate(${pierAngleDeg}deg)` }}
                  >
                    →
                  </span>
                  <span>{hud.pierDistanceM} м</span>
                </div>
              )}
            </div>

            {/* Minimal Top Controls (Atlas / Market / Tackle Shop require walking on shore!) */}
            <div className="flex items-center gap-1.5 pointer-events-auto">
              <button
                onClick={() => {
                  audio.playClick();
                  setModal('keepnet');
                }}
                className="pixel-btn px-2.5 py-2 text-xs font-medium bg-[#261f1a] hover:bg-[#382d25] text-[#f2ead8] inline-flex items-center gap-1.5 cursor-pointer"
                title="Садок и снасти (I)"
              >
                <Fish className="w-4 h-4" />
                <span className="hidden sm:inline">Садок</span>
                {save.keepnet.length > 0 && (
                  <span className="font-mono-num text-[11px] text-[#f5d27a]">{save.keepnet.length}</span>
                )}
              </button>
              <button
                onClick={toggleSound}
                className="pixel-btn p-2 bg-[#261f1a] hover:bg-[#382d25] text-[#e3d7c5] cursor-pointer"
                aria-label={save.soundEnabled ? 'Выключить звук' : 'Включить звук'}
              >
                {save.soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4 text-[#9c8b78]" />}
              </button>
              <button
                onClick={toggleFullscreen}
                className="pixel-btn p-2 bg-[#261f1a] hover:bg-[#382d25] text-[#e3d7c5] cursor-pointer"
                aria-label={isFullscreen ? 'Выйти из полноэкранного режима' : 'Полный экран'}
                title={isFullscreen ? 'Выйти из полноэкранного режима' : 'Полный экран'}
              >
                {isFullscreen ? <Minimize className="w-4 h-4" /> : <Maximize className="w-4 h-4" />}
              </button>
              <button
                onClick={() => {
                  audio.playClick();
                  setModal('settings');
                }}
                className="pixel-btn p-2 bg-[#261f1a] hover:bg-[#382d25] text-[#e3d7c5] cursor-pointer"
                aria-label="Настройки"
              >
                <Settings className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Night Beast Danger & HP Badge */}
          {!modal && (hud.isNightDanger || hud.playerHp < 100) && (
            <div className="fixed left-1/2 -translate-x-1/2 top-16 sm:top-20 z-20 pointer-events-none">
              <div
                className={`px-3 py-1.5 border-2 flex items-center gap-2.5 text-xs font-medium ${
                  hud.beastActive
                    ? 'bg-[#3d1714]/95 border-[#ff7066] text-[#ffd9d6]'
                    : hud.isNightDanger
                      ? 'bg-[#2a1d19]/90 border-[#d68c5e] text-[#ffdcb8]'
                      : 'bg-[#1c1713]/90 border-[#594636] text-[#f2ead8]'
                }`}
              >
                <span className="inline-flex items-center gap-1 font-mono-num font-bold">
                  <Heart className="w-3.5 h-3.5 text-[#ff6b5e]" />
                  {hud.playerHp}%
                </span>
                {hud.isNightDanger && (
                  <span>
                    {hud.inBoat
                      ? hud.beastActive
                        ? 'Морской чёрт рядом! Срочно на берег!'
                        : 'Ночь на воде — опасность! Плывите к берегу!'
                      : hud.beastActive
                        ? 'Волки рядом! Бегите в дом!'
                        : hud.houseStage === 2 && hud.houseHasBed
                          ? 'Ночь — ложитесь спать в доме!'
                          : 'Ночь — выходят волки! Постройте дом'}
                  </span>
                )}
              </div>
            </div>
          )}

          {/* Wolf / Sea Devil aftermath banner + friendly free starter float kit button */}
          {beastAlert && !modal && (
            <div className="fixed left-1/2 -translate-x-1/2 top-28 z-30 max-w-[92vw] w-[440px] pointer-events-auto">
              <div className="p-3 bg-[#3d1714]/95 border-2 border-[#ff7066] text-xs text-[#ffe2df] space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <span className="leading-relaxed">{beastAlert}</span>
                  <button
                    onClick={() => setBeastAlert(null)}
                    className="p-0.5 hover:text-white cursor-pointer shrink-0"
                    aria-label="Закрыть предупреждение"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
                {isGearSoftlocked && (
                  <button
                    onClick={handleGrantStarterKit}
                    className="pixel-btn w-full py-1.5 text-xs font-semibold bg-[#3d7349] hover:bg-[#488756] text-white border-[#9be8b0] cursor-pointer"
                  >
                    Получить бесплатную поплавочку и наживку
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Fishing Power / Spinning Retrieve / Fight 3-Part Load Meter */}
          {(hud.fishingPhase === 'charging' ||
            hud.fishingPhase === 'retrieving' ||
            hud.fishingPhase === 'fighting') && (
            <div className="fixed left-1/2 -translate-x-1/2 bottom-24 z-20 w-[min(92vw,345px)] pointer-events-none">
              <div className="pixel-panel px-4 py-3 space-y-2.5">
                {hud.fishingPhase === 'charging' && (
                  <div>
                    <div className="flex justify-between text-xs mb-1">
                      <span className="text-[#f5d27a] font-medium">Сила заброса</span>
                      <span className="font-mono-num text-white">{Math.round(hud.castPower * 100)}%</span>
                    </div>
                    <div className="h-3 bg-[#14100d] border-2 border-[#594636]">
                      <div
                        className="h-full bg-[#e3a849]"
                        style={{ width: `${Math.round(hud.castPower * 100)}%` }}
                      />
                    </div>
                  </div>
                )}

                {hud.fishingPhase === 'retrieving' && (
                  <>
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span
                        className={`font-semibold ${
                          hud.retrieveStyle === 'twitch'
                            ? 'text-[#7ef0a6]'
                            : hud.retrieveStyle === 'surface'
                              ? 'text-[#9bd8ff]'
                              : hud.retrieveStyle === 'bottom'
                                ? 'text-[#f2c47c]'
                                : hud.retrieveStyle === 'steady'
                                  ? 'text-[#7ec8f2]'
                                  : hud.retrieveStyle === 'pause'
                                    ? 'text-[#d9ccb8]'
                                    : 'text-[#cfc3b2]'
                        }`}
                      >
                        {hud.retrieveStyle === 'twitch'
                          ? 'Твичинг'
                          : hud.retrieveStyle === 'surface'
                            ? 'Поверхностная'
                            : hud.retrieveStyle === 'bottom'
                              ? 'У дна'
                              : hud.retrieveStyle === 'steady'
                                ? 'Равномерная'
                                : hud.retrieveStyle === 'pause'
                                  ? 'Пауза (тонет)'
                                  : hud.activeLureKind === 'wobbler'
                                    ? 'Клики ЛКМ с паузой'
                                    : 'Держите ЛКМ — проводка'}
                      </span>
                      <span className="font-mono-num text-[11px] text-[#f5d27a] shrink-0">
                        {hud.retrieveSpeed}/30
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-[10px] text-[#b5a38e] font-mono-num">
                      <span>Глубина: {hud.lureDepthM.toFixed(1)} м ({DEPTH_ZONE_LABELS[hud.depthZone]})</span>
                      {hud.activeLureSpeedRange && (
                        <span>
                          Раб.: {hud.activeLureSpeedRange[0]}–{hud.activeLureSpeedRange[1]}
                        </span>
                      )}
                    </div>
                    <div className="h-2.5 bg-[#14100d] border-2 border-[#4d3d2f]">
                      <div
                        className="h-full bg-[#69b8f5]"
                        style={{ width: `${Math.round((1 - hud.retrieveProgress) * 100)}%` }}
                      />
                    </div>
                  </>
                )}

                {hud.fishingPhase === 'fighting' && (
                  <>
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className={`font-semibold ${hud.overloaded ? 'text-[#ff7c6e]' : 'text-white'}`}>
                        {hud.overloaded
                          ? `Перегруз! ${hud.hookedWeightKg ? `${hud.hookedWeightKg} кг` : ''}`
                          : hud.fishPulling
                            ? 'Рывок! Отпустите ЛКМ'
                            : 'Держите ЛКМ — тянем'}
                      </span>
                      <span className="font-mono-num text-[#cfc3b2]">
                        {Math.round(hud.fishProgress * 100)}%
                      </span>
                    </div>
                    <div className="h-2.5 bg-[#14100d] border-2 border-[#4d3d2f]">
                      <div
                        className="h-full bg-[#68ba78]"
                        style={{ width: `${Math.round(hud.fishProgress * 100)}%` }}
                      />
                    </div>
                    <div>
                      <div className="flex justify-between text-[10px] text-[#b5a38e] mb-0.5">
                        <span>
                          Натяжение (
                          {hud.weakestPart === 'line'
                            ? 'слабее леска'
                            : hud.weakestPart === 'rod'
                              ? 'слабее удилище'
                              : 'слабее катушка'}
                          )
                        </span>
                        <span className="font-mono-num">{Math.round(hud.tension * 100)}%</span>
                      </div>
                      <div className="h-2.5 bg-[#14100d] border-2 border-[#4d3d2f]">
                        <div
                          className={`h-full ${
                            hud.tension > 0.78
                              ? 'bg-[#e05846]'
                              : hud.tension > 0.5
                                ? 'bg-[#e3a849]'
                                : 'bg-[#69b8f5]'
                          }`}
                          style={{ width: `${Math.round(hud.tension * 100)}%` }}
                        />
                      </div>
                    </div>
                    {/* 3-part gear load breakdown (shows real overload % above 100%!) */}
                    <div className="grid grid-cols-3 gap-2 pt-1 border-t border-[#3b2f25]">
                      {(
                        [
                          { id: 'rod', label: 'Удилище', val: hud.rodLoad },
                          { id: 'reel', label: 'Катушка', val: hud.reelLoad },
                          { id: 'line', label: 'Леска', val: hud.lineLoad },
                        ] as const
                      ).map((part) => {
                        const rawPct = Math.round(part.val * 100);
                        const barPct = Math.min(100, rawPct);
                        const isWeak = hud.weakestPart === part.id;
                        return (
                          <div key={part.id}>
                            <div
                              className={`flex justify-between text-[10px] mb-0.5 ${
                                rawPct > 115
                                  ? 'text-[#ff7c6e] font-bold'
                                  : isWeak
                                    ? 'text-[#f5d27a] font-semibold'
                                    : 'text-[#a89681]'
                              }`}
                            >
                              <span>{part.label}</span>
                              <span className="font-mono-num">{rawPct}%</span>
                            </div>
                            <div className="h-1.5 bg-[#14100d] border border-[#4d3d2f]">
                              <div
                                className={`h-full ${
                                  part.val >= 0.95
                                    ? 'bg-[#e05846]'
                                    : part.val >= 0.65
                                      ? 'bg-[#e3a849]'
                                      : 'bg-[#68ba78]'
                                }`}
                                style={{ width: `${barPct}%` }}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </>
                )}
              </div>
            </div>
          )}

          {/* Catch Card — NO INSTANT SELL! Always goes to Keepnet */}
          {lastCatch && !modal && (
            <div className="fixed right-3 top-20 z-20 w-72 max-w-[calc(100vw-24px)] pixel-panel p-3.5">
              <div className="flex items-start gap-3">
                <div className="bg-[#14100d] border-2 border-[#4a3a2d] p-2 shrink-0 flex items-center justify-center">
                  <PixelFishIcon species={lastCatch.species} size={52} />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-[11px] font-medium" style={{ color: RARITY_META[lastCatch.species.rarity].color }}>
                    {RARITY_META[lastCatch.species.rarity].label}
                    {lastCatch.caught.isRecord ? ' · Рекорд' : ''}
                  </div>
                  <div className="font-pixel text-base text-white leading-tight mt-0.5 truncate">
                    {lastCatch.species.name}
                  </div>
                  <div className="text-xs font-mono-num text-[#d9ccb8] mt-1">
                    {lastCatch.caught.weightKg} кг · {lastCatch.caught.lengthCm} см
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-2 mt-3">
                <button
                  onClick={() => {
                    setLastCatch(null);
                    setModal('keepnet');
                  }}
                  className="pixel-btn flex-1 py-1.5 text-xs font-semibold bg-[#382d23] hover:bg-[#4a3b2e] text-[#f5d27a] cursor-pointer"
                >
                  Открыть садок
                </button>
                <button
                  onClick={() => setLastCatch(null)}
                  className="pixel-btn flex-1 py-1.5 text-xs font-medium bg-[#261f1a] hover:bg-[#332a23] text-[#cfc3b2] cursor-pointer"
                >
                  Закрыть
                </button>
              </div>
            </div>
          )}

          {/* Mobile touch controls */}
          {showTouch && (
            <TouchControls
              fishingPhase={hud.fishingPhase}
              onInput={(k, p) => engineRef.current?.setVirtualInput(k, p)}
            />
          )}

          {/* Bottom compact gear bar, tool toggle, depth/speed selector & hint */}
          <div className="fixed inset-x-0 bottom-0 z-20 flex flex-col items-start gap-1.5 p-2.5 safe-bottom safe-x pointer-events-none">
            {/* Boat status / board-disembark button when near boat or sailing */}
            {!modal && (hud.inBoat || hud.nearSpot === 'boat') && hud.fishingPhase === 'idle' && (
              <div className="pixel-panel px-2.5 py-1.5 flex items-center gap-2 pointer-events-auto text-[11px]">
                {hud.inBoat && (
                  <span className="text-[#8be8ff] font-mono-num whitespace-nowrap">
                    {hud.boatName} · {hud.currentDepthM.toFixed(1)} м · {hud.shoreDistanceM} м от берега ({hud.waterZoneLabel})
                  </span>
                )}
                <button
                  onClick={() => engineRef.current?.toggleBoat()}
                  disabled={hud.inBoat && !hud.canDisembark}
                  className="px-2.5 py-1 bg-[#254d5e] hover:bg-[#316378] disabled:opacity-45 disabled:cursor-not-allowed text-[#e8fbff] border border-[#75d5f0] cursor-pointer font-medium whitespace-nowrap"
                >
                  {hud.inBoat ? 'Выйти на берег [B]' : `Сесть в лодку [B]`}
                </button>
              </div>
            )}

            {/* Quick chop button near tree or house button near cabin plot */}
            {!modal && hud.fishingPhase === 'idle' && hud.nearSpot === 'house' && !hud.inBoat && (
              <div className="pixel-panel px-2.5 py-1.5 flex items-center gap-2 pointer-events-auto text-[11px]">
                <button
                  onClick={() => setModal('house')}
                  className="px-2.5 py-1 bg-[#4d3720] hover:bg-[#614528] text-[#fae6b9] border border-[#e3b354] cursor-pointer font-medium inline-flex items-center gap-1.5 whitespace-nowrap"
                >
                  <Home className="w-3.5 h-3.5" />
                  {hud.houseStage === 0 ? 'Начать стройку дома [E]' : hud.houseStage === 1 ? 'Достроить дом [E]' : 'Войти в дом [E]'}
                </button>
              </div>
            )}

            {!modal && hud.fishingPhase === 'idle' && hud.nearSpot === 'tree' && !hud.inBoat && (
              <div className="pixel-panel px-2.5 py-1.5 flex items-center gap-2 pointer-events-auto text-[11px]">
                <button
                  onClick={() => engineRef.current?.triggerChop()}
                  className="px-2.5 py-1 bg-[#4a3723] hover:bg-[#5e462c] text-[#f7dfb2] border border-[#d6a46f] cursor-pointer font-medium inline-flex items-center gap-1.5 whitespace-nowrap"
                >
                  <Axe className="w-3.5 h-3.5" />
                  Срубить дерево [F]
                </button>
              </div>
            )}

            {/* Spinning retrieve speed selector (1..30) + target fish preview */}
            {hud.isSpinning && hud.toolMode === 'rod' && !modal && (
              <div className="pixel-panel px-2.5 py-1.5 flex flex-wrap items-center gap-2 pointer-events-auto text-[11px]">
                <span className="text-[#b5a38e] whitespace-nowrap">Скорость:</span>
                <button
                  onClick={() => engineRef.current?.setRetrieveSpeed(hud.retrieveSpeed - 1)}
                  className="w-6 h-6 flex items-center justify-center bg-[#261f1a] hover:bg-[#382d25] text-[#f2ead8] border border-[#4d3d2f] cursor-pointer font-mono-num"
                  aria-label="Уменьшить скорость"
                >
                  −
                </button>
                <input
                  type="range"
                  min={1}
                  max={30}
                  step={1}
                  value={hud.retrieveSpeed}
                  onChange={(e) => engineRef.current?.setRetrieveSpeed(Number(e.target.value))}
                  className="w-28 sm:w-36 accent-[#d99d43] cursor-pointer"
                  aria-label="Скорость проводки от 1 до 30"
                />
                <button
                  onClick={() => engineRef.current?.setRetrieveSpeed(hud.retrieveSpeed + 1)}
                  className="w-6 h-6 flex items-center justify-center bg-[#261f1a] hover:bg-[#382d25] text-[#f2ead8] border border-[#4d3d2f] cursor-pointer font-mono-num"
                  aria-label="Увеличить скорость"
                >
                  +
                </button>
                <span
                  className={`font-mono-num font-bold min-w-[40px] text-center ${
                    hud.activeLureSpeedRange &&
                    hud.retrieveSpeed >= hud.activeLureSpeedRange[0] &&
                    hud.retrieveSpeed <= hud.activeLureSpeedRange[1]
                      ? 'text-[#7ef0a6]'
                      : 'text-[#f5d27a]'
                  }`}
                >
                  {hud.retrieveSpeed}/30
                </span>
                {hud.activeLureSpeedRange && (
                  <span className="text-[10px] px-1.5 py-0.5 bg-[#1b1511] border border-[#4d3d2f] text-[#cfc3b2] font-mono-num whitespace-nowrap">
                    раб. {hud.activeLureSpeedRange[0]}–{hud.activeLureSpeedRange[1]}
                  </span>
                )}
                <span className="text-[10px] text-[#9ec7e8] whitespace-nowrap">
                  {DEPTH_ZONE_LABELS[hud.depthZone]}
                </span>
                {hud.targetFishPreview.length > 0 && (
                  <span className="text-[10px] text-[#9be8b0] pl-2 border-l border-[#4d3d2f]">
                    Ловится: {hud.targetFishPreview.join(', ')}
                  </span>
                )}
              </div>
            )}

            {/* Float rod depth selector (0.3 м .. max depth) + strict pool preview */}
            {!hud.isSpinning && activeRod && hud.toolMode === 'rod' && !modal && (
              <div className="pixel-panel px-2.5 py-1.5 flex flex-wrap items-center gap-2 pointer-events-auto text-[11px]">
                <span className="text-[#b5a38e] whitespace-nowrap">Глубина:</span>
                <button
                  onClick={() => engineRef.current?.setFloatDepth(hud.floatDepthM - 0.2)}
                  className="w-6 h-6 flex items-center justify-center bg-[#261f1a] hover:bg-[#382d25] text-[#f2ead8] border border-[#4d3d2f] cursor-pointer font-mono-num"
                  aria-label="Уменьшить глубину"
                >
                  −
                </button>
                <input
                  type="range"
                  min={0.3}
                  max={hud.floatMaxDepthM}
                  step={0.1}
                  value={hud.floatDepthM}
                  onChange={(e) => engineRef.current?.setFloatDepth(Number(e.target.value))}
                  className="w-24 sm:w-32 accent-[#69b8f5] cursor-pointer"
                  aria-label="Глубина поплавка"
                />
                <button
                  onClick={() => engineRef.current?.setFloatDepth(hud.floatDepthM + 0.2)}
                  className="w-6 h-6 flex items-center justify-center bg-[#261f1a] hover:bg-[#382d25] text-[#f2ead8] border border-[#4d3d2f] cursor-pointer font-mono-num"
                  aria-label="Увеличить глубину"
                >
                  +
                </button>
                <span className="font-mono-num font-bold text-[#8be8ff] whitespace-nowrap">
                  {hud.floatDepthM.toFixed(1)} м
                </span>
                <span className="text-[10px] px-1.5 py-0.5 bg-[#1b1511] border border-[#4d3d2f] text-[#cfc3b2] whitespace-nowrap">
                  {DEPTH_ZONE_LABELS[hud.floatDepthZone]}
                </span>
                {hud.targetFishPreview.length > 0 && (
                  <span className="text-[10px] text-[#9be8b0] pl-2 border-l border-[#4d3d2f]">
                    Здесь клюёт: {hud.targetFishPreview.join(', ')}
                  </span>
                )}
              </div>
            )}

            <div className="w-full flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5 pointer-events-auto">
                {/* Tool mode switcher: Rod [1] / Axe [2] */}
                <div className="pixel-panel p-1 flex items-center gap-1">
                  <button
                    onClick={() => engineRef.current?.setToolMode('rod')}
                    className={`px-2 py-1 text-[11px] font-medium cursor-pointer inline-flex items-center gap-1 ${
                      hud.toolMode === 'rod'
                        ? 'bg-[#365c3e] text-[#e6ffeb] border border-[#78bd86]'
                        : 'text-[#cfc3b2] hover:bg-[#332920] border border-transparent'
                    }`}
                    title="Взять удочку (1)"
                  >
                    <Fish className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">Удочка</span>
                  </button>
                  <button
                    onClick={() => engineRef.current?.setToolMode('axe')}
                    className={`px-2 py-1 text-[11px] font-medium cursor-pointer inline-flex items-center gap-1 ${
                      hud.toolMode === 'axe'
                        ? 'bg-[#6b4827] text-[#ffefd4] border border-[#e3b354]'
                        : 'text-[#cfc3b2] hover:bg-[#332920] border border-transparent'
                    }`}
                    title="Взять топор (2)"
                  >
                    <Axe className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">Топор</span>
                  </button>
                </div>

                {/* Gear summary button */}
                <button
                  onClick={() => {
                    audio.playClick();
                    setModal('keepnet');
                  }}
                  className="pixel-panel px-3 py-1.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs cursor-pointer hover:brightness-110"
                  title="Открыть садок и сменить снасти (I)"
                >
                  <div className="flex items-center gap-1.5">
                    {activeRod ? (
                      <>
                        <span className="w-2.5 h-2.5 border border-black/50" style={{ backgroundColor: activeRod.color }} />
                        <span className="text-[#f2ead8] font-medium whitespace-nowrap">{activeRod.name}</span>
                      </>
                    ) : (
                      <span className="text-[#ff7c6e] font-semibold whitespace-nowrap">Нет удилища!</span>
                    )}
                  </div>
                  <span className="text-[#594636] hidden sm:inline">·</span>
                  <span className={`hidden sm:inline whitespace-nowrap ${activeReel ? 'text-[#c7b8a3]' : 'text-[#ff7c6e] font-semibold'}`}>
                    {activeReel ? activeReel.name : 'Нет катушки!'}
                  </span>
                  <span className="text-[#594636]">·</span>
                  <span className={`font-mono-num whitespace-nowrap ${activeLine ? 'text-[#d9e8f5]' : 'text-[#ff7c6e] font-semibold'}`}>
                    {activeLine ? `${activeLine.diameterMm} мм` : 'Нет лески!'}
                  </span>
                  <span className="text-[#594636]">·</span>
                  {activeRod && baitCompatible && activeBait ? (
                    <div className="flex items-center gap-1 whitespace-nowrap">
                      <span className="w-2.5 h-2.5 border border-black/50" style={{ backgroundColor: activeBait.color }} />
                      <span className="text-[#d9ccb8]">{activeBait.name}</span>
                      <span className={`font-mono-num font-bold ${!activeBait.reusable && activeBaitQty <= 3 ? 'text-[#f28c79]' : 'text-[#f5d27a]'}`}>
                        {activeBait.reusable ? '∞' : activeBaitQty}
                      </span>
                    </div>
                  ) : (
                    <span className="text-[#f0a875] font-medium whitespace-nowrap">
                      {!activeRod ? 'Купите удочку' : activeRod.kind === 'spinning' ? 'Нужна блесна!' : 'Нет наживки!'}
                    </span>
                  )}
                </button>
              </div>

              {hud.hintText && !showTouch && (
                <div className="px-3 py-1.5 bg-[#1c1612]/90 border-2 border-[#5c4632] text-[11px] text-[#f2ead8]">
                  {hud.hintText}
                </div>
              )}
            </div>
          </div>
        </>
      )}

      {/* ================= MODALS ================= */}
      {modal === 'atlas' && (
        <WorldAtlasModal
          save={save}
          onClose={() => setModal(null)}
          onTravel={handleTravel}
        />
      )}

      {(modal === 'keepnet' || modal === 'market' || modal === 'tackle' || modal === 'codex') && (
        <InventoryDrawer
          tab={modal}
          save={save}
          onSwitchTab={(t) => setModal(t)}
          onClose={() => setModal(null)}
          onReleaseFish={handleReleaseFish}
          onSellFish={handleSellFish}
          onSellAllFish={handleSellAllFish}
          onEquipRod={handleEquipRod}
          onEquipReel={(reelId) => {
            audio.playClick();
            commitSave((prev) => ({ ...prev, equippedReelId: reelId }));
          }}
          onEquipLine={(lineId) => {
            audio.playClick();
            commitSave((prev) => ({ ...prev, equippedLineId: lineId }));
          }}
          onEquipBait={(baitId) => {
            audio.playClick();
            commitSave((prev) => ({ ...prev, equippedBaitId: baitId }));
          }}
          onEquipBoat={(boatId) => {
            audio.playClick();
            commitSave((prev) => ({ ...prev, equippedBoatId: boatId }));
          }}
          onBuyRod={handleBuyRod}
          onBuyReel={handleBuyReel}
          onBuyLine={handleBuyLine}
          onBuyBaitOrLure={handleBuyBaitOrLure}
          onBuyBoat={handleBuyBoat}
          onGrantEmergencyLine={handleGrantEmergencyLine}
          onGrantEmergencyRod={handleGrantEmergencyRod}
          onGrantEmergencyReel={handleGrantEmergencyReel}
          onGrantStarterKit={handleGrantStarterKit}
        />
      )}

      {modal === 'house' && (
        <HouseModal
          save={save}
          isNightDanger={hud.isNightDanger}
          onClose={() => setModal(null)}
          onBuildStage={handleBuildHouseStage}
          onCraftFurniture={handleCraftFurniture}
          onSleep={handleSleepAtHouse}
        />
      )}

      {modal === 'settings' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
          <div className="pixel-panel w-full max-w-md p-5 space-y-5 text-[#f2ead8]">
            <div className="flex items-center justify-between border-b-2 border-[#473729] pb-3">
              <h2 className="font-pixel text-xl text-[#f5d27a]">Настройки</h2>
              <button
                onClick={() => {
                  setConfirmReset(false);
                  setModal(null);
                }}
                className="pixel-btn p-1.5 bg-[#382d25] hover:bg-[#4a3b30] cursor-pointer"
                aria-label="Закрыть настройки"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div>
              <div className="text-xs text-[#b5a38e] mb-2">Время суток</div>
              <div className="grid grid-cols-4 gap-1.5">
                {[
                  ['Утро', 0.27],
                  ['День', 0.5],
                  ['Закат', 0.75],
                  ['Ночь', 0.94],
                ].map(([label, tod]) => (
                  <button
                    key={label as string}
                    onClick={() => {
                      audio.playClick();
                      engineRef.current?.setTimeOfDay(tod as number);
                    }}
                    className="pixel-btn py-1.5 text-xs bg-[#2e241d] hover:bg-[#42352a] cursor-pointer"
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="text-xs text-[#b5a38e] mb-2">Погода на водоёме</div>
              <div className="flex flex-wrap gap-1.5">
                {(['clear', 'mist', 'rain', 'snow', 'petals'] as WeatherKind[]).map((w) => (
                  <button
                    key={w}
                    onClick={() => {
                      audio.playClick();
                      engineRef.current?.setWeather(w);
                    }}
                    className={`px-2.5 py-1.5 text-xs border-2 cursor-pointer ${
                      hud.weather === w
                        ? 'bg-[#d99d43] text-[#1c140a] border-[#f7cf7c]'
                        : 'bg-[#2e241d] text-[#d6c9b8] border-[#524030]'
                    }`}
                  >
                    {WEATHER_LABELS[w]}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="text-xs text-[#b5a38e] mb-2">Экранные кнопки (телефон / APK)</div>
              <div className="grid grid-cols-3 gap-1.5">
                {[
                  { label: 'Авто', val: null },
                  { label: 'Вкл', val: true },
                  { label: 'Выкл', val: false },
                ].map((opt) => (
                  <button
                    key={opt.label}
                    onClick={() => {
                      audio.playClick();
                      commitSave((prev) => ({ ...prev, showTouchControls: opt.val }));
                    }}
                    className={`py-1.5 text-xs border-2 cursor-pointer ${
                      save.showTouchControls === opt.val
                        ? 'bg-[#3d7349] text-white border-[#8ad198]'
                        : 'bg-[#2e241d] text-[#d6c9b8] border-[#524030]'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="pt-3 border-t-2 border-[#473729] flex items-center justify-between gap-3">
              <div className="text-[11px] text-[#9c8b78]">
                Сохранение автоматически в браузере.
              </div>
              {!confirmReset ? (
                <button
                  onClick={() => setConfirmReset(true)}
                  className="px-3 py-1.5 text-xs text-[#ff9f8f] border-2 border-[#6e3832] bg-[#2e1a18] hover:bg-[#422320] cursor-pointer whitespace-nowrap"
                >
                  Сброс прогресса
                </button>
              ) : (
                <button
                  onClick={handleResetSave}
                  className="px-3 py-1.5 text-xs font-semibold text-white bg-[#b83f33] hover:bg-[#d14a3d] border-2 border-[#ff9f8f] cursor-pointer whitespace-nowrap"
                >
                  Точно сбросить?
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
