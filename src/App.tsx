import { useCallback, useEffect, useRef, useState } from 'react';
import { CodexModal, CodexTab } from './components/CodexModal';
import {
  BottomHudBar,
  PickupInspectorCard,
  SectorMutationBadge,
  SectorMutationOverlay,
  TopHudBar,
} from './components/GameHUD';
import { WeaponArmoryModal } from './components/WeaponArmoryModal';
import { CyberdeckBanner, PauseModal, RunEndModal } from './components/GameModals';
import { CustomizeModal } from './components/CustomizeModal';
import { ImplantRigModal } from './components/ImplantRigModal';
import { MobileControls, MobileTopBar } from './components/MobileHUD';
import { ScriptPickupPrompt } from './components/ScriptPickupPrompt';
import { SettingsModal } from './components/SettingsModal';
import { TitleScreen } from './components/TitleScreen';
import { LevelEditor, type LevelData } from './components/LevelEditor';
import { LanLobbyModal } from './components/LanLobbyModal';
import { LanSession, lanLeave, lanSync, normalizeRoomCode } from './game/lan';
import { androidHaptic, isAndroid } from './game/platform';
import { useInstallPrompt } from './hooks/useInstallPrompt';
import { useIsTouchDevice } from './hooks/useIsTouchDevice';
import {
  actionsForKeyboardCode,
  computeKeyboardMove,
  getConnectedGamepad,
  pollGamepad,
} from './game/controls';
import { QUICKHACKS, ROOM_H, ROOM_W } from './game/data';
import { dispatchUiScroll, installSmoothWheel } from './game/uiScroll';
import {
  activateUiFocus,
  adjustFocusedRange,
  clearUiFocus,
  moveUiFocus,
  primeUiFocus,
  pressUiBack,
} from './game/uiFocus';
import { WolfGameEngine } from './game/engine';
import {
  clearSavedRun,
  loadBestStats,
  loadSavedRun,
  saveBestStats,
} from './game/save';
import { sound } from './game/sound';
import {
  BestStats,
  ControlAction,
  DifficultyId,
  GameSettings,
  GameState,
  HudSnapshot,
  ImplantId,
  QuickhackId,
  RunSummary,
  SerializedRunSave,
  WeaponId,
  WolfBuildId,
} from './game/types';

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const glCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const glStateRef = useRef<any>({ program: null, source: null, error: null });
  const arenaWrapperRef = useRef<HTMLDivElement | null>(null);

  const [gameState, setGameState] = useState<GameState>('TITLE_MENU');
  const [hud, setHud] = useState<HudSnapshot | null>(null);
  const [summary, setSummary] = useState<RunSummary | null>(null);
  const [lastBuild, setLastBuild] = useState<WolfBuildId>('HUNTER');
  const [lastDifficulty, setLastDifficulty] = useState<DifficultyId>('STALKER');
  const [bestStats, setBestStats] = useState<BestStats>(() => loadBestStats());
  const [savedRun, setSavedRun] = useState<SerializedRunSave | null>(() => loadSavedRun());
  const [canvasSize, setCanvasSize] = useState<{ w: number; h: number }>({ w: ROOM_W, h: ROOM_H });

  const [settingsOpen, setSettingsOpen] = useState(false);
  const [armoryOpen, setArmoryOpen] = useState(false);
  const [customizeOpen, setCustomizeOpen] = useState(false);
  const [editorOpen, setEditorOpen] = useState(false);
  const [playtestActive, setPlaytestActive] = useState(false);
  const [lanOpen, setLanOpen] = useState(false);
  const [lanSession, setLanSession] = useState<LanSession | null>(null);
  const [rigOpen, setRigOpen] = useState(false);
  const [codexState, setCodexState] = useState<{
    open: boolean;
    tab: CodexTab;
    focusId: string | null;
  }>({ open: false, tab: 'IMPLANTS', focusId: null });

  // Smooth mouse-wheel scrolling for every menu and panel.
  useEffect(() => installSmoothWheel(), []);

  // An invite link (`?raid=CODE`) opens the lobby with the code ready.
  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const invited = normalizeRoomCode(params.get('raid') || params.get('code') || '');
      if (invited) setLanOpen(true);
    } catch {
      /* no location: nothing to do */
    }
  }, []);

  const handleRunEnd = useCallback((runSummary: RunSummary) => {
    setSummary(runSummary);
    setSavedRun(null);
    setBestStats((prev) => {
      const next: BestStats = {
        bestSector: Math.max(prev.bestSector, runSummary.sector),
        bestKills: Math.max(prev.bestKills, runSummary.kills),
        victories: prev.victories + (runSummary.victory ? 1 : 0),
        totalRuns: prev.totalRuns + 1,
        discoveredImplants: prev.discoveredImplants,
      };
      saveBestStats(next);
      return next;
    });
  }, []);

  const handleImplantDiscovered = useCallback((id: ImplantId) => {
    setBestStats((prev) => {
      if (prev.discoveredImplants.includes(id)) return prev;
      const next: BestStats = {
        ...prev,
        discoveredImplants: [...prev.discoveredImplants, id],
      };
      saveBestStats(next);
      return next;
    });
  }, []);

  const handleSaveChanged = useCallback(() => {
    setSavedRun(loadSavedRun());
  }, []);

  const [engine] = useState<WolfGameEngine>(
    () =>
      new WolfGameEngine({
        onHudUpdate: (nextHud) => setHud(nextHud),
        onGameStateChange: (nextState) => setGameState(nextState),
        onRunEnd: handleRunEnd,
        onImplantDiscovered: handleImplantDiscovered,
        onSaveChanged: handleSaveChanged,
      })
  );

  const [settings, setSettings] = useState<GameSettings>(() => engine.settings);
  const [characterLook, setCharacterLook] = useState(() => engine.characterLook);
  const settingsRef = useRef(settings);
  const settingsOpenRef = useRef(settingsOpen);
  const codexOpenRef = useRef(codexState.open);
  const menuOpenRef = useRef(false);
  const rigOpenRef = useRef(rigOpen);
  const customizeOpenRef = useRef(customizeOpen);

  const updateSettings = useCallback(
    (next: GameSettings) => {
      setSettings(next);
      engine.applySettings(next);
    },
    [engine]
  );

  const toggleCodex = useCallback(() => {
    setCodexState((prev) => {
      if (prev.open) return { ...prev, open: false };
      engine.keys.clear();
      engine.inputMove.x = 0;
      engine.inputMove.y = 0;
      engine.mouseDown = false;
      engine.keyboardFiring = false;
      engine.gamepadFiring = false;
      engine.resetMobileInput();
      return { open: true, tab: 'IMPLANTS', focusId: null };
    });
  }, [engine]);

  const openCodex = useCallback(
    (tab: CodexTab = 'IMPLANTS', focusId: string | null = null) => {
      engine.keys.clear();
      engine.inputMove.x = 0;
      engine.inputMove.y = 0;
      engine.mouseDown = false;
      engine.keyboardFiring = false;
      engine.gamepadFiring = false;
      engine.resetMobileInput();
      setCodexState({ open: true, tab, focusId });
    },
    [engine]
  );

  const openSettings = useCallback(() => {
    engine.keys.clear();
    engine.inputMove.x = 0;
    engine.inputMove.y = 0;
    engine.mouseDown = false;
    engine.keyboardFiring = false;
    engine.gamepadFiring = false;
    engine.resetMobileInput();
    setSettingsOpen(true);
  }, [engine]);

  const syncKeyboardMove = useCallback(() => {
    const move = computeKeyboardMove(settingsRef.current.bindings, engine.keys);
    engine.inputMove.x = move.x;
    engine.inputMove.y = move.y;
  }, [engine]);

  const dispatchAction = useCallback(
    (action: ControlAction, source: 'keyboard' | 'gamepad' | 'ui' = 'ui') => {
      if (action === 'CODEX') {
        toggleCodex();
        return;
      }
      if (engine.gameState === 'TITLE_MENU') return;

      // Body map: works in a run and over the pause screen.
      if (action === 'RIG') {
        engine.resetMobileInput();
        if (rigOpenRef.current) {
          setRigOpen(false);
          return;
        }
        if (engine.gameState === 'PLAYING' || engine.gameState === 'PAUSED') {
          engine.keys.clear();
          engine.inputMove.x = 0;
          engine.inputMove.y = 0;
          engine.mouseDown = false;
          engine.keyboardFiring = false;
          engine.gamepadFiring = false;
          setRigOpen(true);
        }
        return;
      }

      // Open tactical deck: arrows/D-pad choose a script, RT/A/LMB uploads it.
      // Nothing fires just because the selection changed.
      if (engine.gameState === 'CYBERDECK_OVERLAY') {
        const qhSlot =
          source === 'gamepad' && action === 'QUICKHACK_3'
            ? -1
            : source === 'gamepad' && action === 'QUICKHACK_1'
            ? -1
            : source === 'gamepad' && action === 'QUICKHACK_4'
            ? 1
            : source === 'gamepad' && action === 'QUICKHACK_2'
            ? 1
            : 0;
        if (qhSlot !== 0) {
          engine.cycleQuickhack(qhSlot);
          return;
        }
        if (action === 'LEFT') {
          engine.cycleQuickhack(-1);
          return;
        }
        if (action === 'RIGHT') {
          engine.cycleQuickhack(1);
          return;
        }
        if (action.startsWith('QUICKHACK_')) {
          engine.selectQuickhackSlot(Number(action.slice(-1)) - 1);
          return;
        }
        if (action === 'FIRE' || action === 'DASH') {
          engine.applySelectedQuickhack();
          return;
        }
      }

      if (action === 'PAUSE') {
        engine.resetMobileInput();
        if (engine.gameState === 'PLAYING') engine.setGameState('PAUSED');
        else if (engine.gameState === 'PAUSED') engine.setGameState('PLAYING');
        else if (engine.gameState === 'CYBERDECK_OVERLAY') engine.setGameState('PLAYING');
        return;
      }

      if (
        engine.gameState === 'PAUSED' ||
        engine.gameState === 'GAME_OVER' ||
        engine.gameState === 'VICTORY'
      ) {
        return;
      }

      if (action === 'LAYER') engine.toggleLayer();
      else if (action === 'DASH') engine.triggerDash();
      else if (action === 'CHRONO') engine.toggleChrono();
      else if (action === 'CYBERDECK') engine.toggleCyberdeckOverlay();
      else if (action === 'SWAP_WEAPON') engine.cycleWeapon();
      else if (action === 'QUICKHACK_1') engine.castQuickhackSlot(0);
      else if (action === 'QUICKHACK_2') engine.castQuickhackSlot(1);
      else if (action === 'QUICKHACK_3') engine.castQuickhackSlot(2);
      else if (action === 'QUICKHACK_4') engine.castQuickhackSlot(3);
    },
    [engine, toggleCodex]
  );

  // Keep refs current for the global input loops without restarting them.
  useEffect(() => {
    settingsRef.current = settings;
    syncKeyboardMove();
  }, [settings, syncKeyboardMove]);

  useEffect(() => {
    settingsOpenRef.current = settingsOpen;
  }, [settingsOpen]);

  useEffect(() => {
    codexOpenRef.current = codexState.open;
  }, [codexState.open]);

  useEffect(() => {
    rigOpenRef.current = rigOpen;
  }, [rigOpen]);

  useEffect(() => {
    customizeOpenRef.current = customizeOpen;
  }, [customizeOpen]);

  // Any open panel shows the gamepad focus ring at once, so D-pad navigation
  // and its animations start without touching the mouse.
  useEffect(() => {
    const open =
      settingsOpen ||
      armoryOpen ||
      customizeOpen ||
      editorOpen ||
      lanOpen ||
      rigOpen ||
      codexState.open ||
      gameState === 'TITLE_MENU' ||
      gameState === 'PAUSED' ||
      gameState === 'GAME_OVER' ||
      gameState === 'VICTORY';
    menuOpenRef.current = open;
    if (open) primeUiFocus();
  }, [
    settingsOpen,
    armoryOpen,
    customizeOpen,
    editorOpen,
    lanOpen,
    rigOpen,
    codexState.open,
    gameState,
  ]);

  // Gamepad polling: left stick moves, right stick aims, RT fires,
  // buttons run the configured actions. Edge-triggered, so holds do not repeat.
  useEffect(() => {
    let raf = 0;
    let prevButtons: boolean[] = [];
    let lastUiScrollTs = performance.now();

    const resetPad = () => {
      engine.gamepadMove.x = 0;
      engine.gamepadMove.y = 0;
      engine.gamepadAim.x = 0;
      engine.gamepadAim.y = 0;
      engine.gamepadAim.active = false;
      engine.gamepadFiring = false;
      prevButtons = [];
    };

    const loop = () => {
      raf = requestAnimationFrame(loop);
      const pad = getConnectedGamepad();
      if (!pad) {
        resetPad();
        return;
      }

      const frame = pollGamepad(pad, settingsRef.current.bindings, prevButtons);
      const prevFrameButtons = prevButtons;
      prevButtons = frame.buttons;

      // Open menus scroll with the stick the player picked in Settings.
      const uiOpen = menuOpenRef.current;
      const scrollStick = settingsRef.current.menuScrollStick;
      const scrollAxis =
        scrollStick === 'LEFT' ? frame.moveY : scrollStick === 'RIGHT' ? frame.aimY : 0;
      const scrollNow = performance.now();
      const scrollDt = Math.min(64, Math.max(0, scrollNow - lastUiScrollTs));
      lastUiScrollTs = scrollNow;
      if (uiOpen && Math.abs(scrollAxis) > 0.12) {
        const shaped =
          Math.sign(scrollAxis) * Math.pow(Math.abs(scrollAxis), 1.6);
        dispatchUiScroll(shaped * 0.6 * scrollDt);
      }

      // Menus are fully playable on the pad: D-pad walks the focus ring,
      // A presses the focused control and B backs out of the open panel.
      if (uiOpen) {
        const edge = (idx: number) =>
          Boolean(frame.buttons[idx]) && !Boolean(prevFrameButtons[idx]);
        if (edge(0)) activateUiFocus();
        if (edge(1)) pressUiBack();
        if (edge(12)) moveUiFocus(0, -1);
        if (edge(13)) moveUiFocus(0, 1);
        if (edge(14) && !adjustFocusedRange(-1)) moveUiFocus(-1, 0);
        if (edge(15) && !adjustFocusedRange(1)) moveUiFocus(1, 0);
      } else {
        clearUiFocus();
      }

      if (settingsOpenRef.current) {
        engine.gamepadMove.x = 0;
        engine.gamepadMove.y = 0;
        engine.gamepadAim.active = false;
        engine.gamepadFiring = false;
        return;
      }

      if (codexOpenRef.current) {
        engine.gamepadMove.x = 0;
        engine.gamepadMove.y = 0;
        engine.gamepadAim.active = false;
        engine.gamepadFiring = false;
        // Back/кнопка справочника закрывает кодекс, остальное игнорируется.
        if (frame.pressedActions.includes('CODEX')) dispatchAction('CODEX');
        return;
      }

      if (rigOpenRef.current) {
        engine.gamepadMove.x = 0;
        engine.gamepadMove.y = 0;
        engine.gamepadAim.active = false;
        engine.gamepadFiring = false;
        // The body-map button (or Start) closes the screen; the stick scrolls it.
        if (frame.pressedActions.includes('RIG') || frame.pressedActions.includes('PAUSE')) {
          dispatchAction('RIG', 'gamepad');
        }
        return;
      }

      if (customizeOpenRef.current) {
        engine.gamepadMove.x = 0;
        engine.gamepadMove.y = 0;
        engine.gamepadAim.active = false;
        engine.gamepadFiring = false;
        return;
      }

      // A script on the floor: A uploads it, B leaves it. That frame must not
      // also dash or toggle the Chrono-Spiral from the same buttons.
      let scriptChoice = false;
      if (engine.gameState === 'PLAYING' && engine.hasPendingScript()) {
        const edge = (idx: number) =>
          Boolean(frame.buttons[idx]) && !Boolean(prevFrameButtons[idx]);
        if (edge(0)) {
          engine.acceptPendingScript();
          scriptChoice = true;
        } else if (edge(1)) {
          engine.dismissPendingScript();
          scriptChoice = true;
        }
      }

      engine.gamepadMove.x = frame.moveX;
      engine.gamepadMove.y = frame.moveY;
      engine.gamepadAim.x = frame.aimX;
      engine.gamepadAim.y = frame.aimY;
      engine.gamepadAim.active = frame.aimActive;
      // Twin-stick: deflecting the right stick aims and fires at the same time.
      engine.gamepadFiring = frame.firing || frame.aimActive;

      for (const action of frame.pressedActions) {
        // While a menu is up, only panel-level shortcuts run: A/B/D-pad belong
        // to the focus ring, so resuming never fires a dash or a quickhack.
        if (uiOpen && action !== 'PAUSE' && action !== 'RIG' && action !== 'CODEX') {
          continue;
        }
        // The take/skip choice already consumed A/B this frame.
        if (scriptChoice && (action === 'DASH' || action === 'CHRONO')) continue;
        dispatchAction(action, 'gamepad');
      }
    };

    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [engine, dispatchAction]);

  // Emit initial HUD safely after mount
  useEffect(() => {
    engine.emitHud();
  }, [engine]);

  // Leaving gameplay (pause, game over) must never leave a touch stick or trigger held.
  useEffect(() => {
    if (gameState !== 'PLAYING') engine.resetMobileInput();
  }, [gameState, engine]);

  // Switching apps on a phone can swallow the pointerup that ends a shot.
  useEffect(() => {
    const onVisibility = () => {
      if (document.hidden) engine.resetMobileInput();
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, [engine]);

  // Expose the live engine for in-browser profiling of the render pass.
  useEffect(() => {
    (window as unknown as { __redlifeEngine?: WolfGameEngine }).__redlifeEngine = engine;
  }, [engine]);

  const isTouch = useIsTouchDevice();
  const installPrompt = useInstallPrompt();
  // Measure arena container reliably (handles standard fit vs full-viewport camera).
  // Phones always play edge-to-edge, with the floating touch HUD on top of the arena.
  const isFullscreenCamera = settings.cameraMode === 'FULLSCREEN' || isTouch;

  // Render scale: quality preset decides supersampling, antialiasing toggles it off.
  const renderScale = settings.ultraLowSpec
    ? 0.6
    : !settings.antialiasing || settings.graphicsQuality === 'LOW'
      ? 1
      : settings.graphicsQuality === 'MEDIUM'
      ? 1.35
      : isTouch
      ? Math.min(window.devicePixelRatio || 1, isAndroid ? 1.35 : 1.6)
      : typeof window !== 'undefined'
      ? Math.min(window.devicePixelRatio || 1, 2)
      : 1;

  useEffect(() => {
    engine.mobileViewport = isTouch;
  }, [engine, isTouch]);

  useEffect(() => {
    if (gameState === 'TITLE_MENU') return;

    const updateSize = () => {
      if (isFullscreenCamera) {
        // visualViewport reports the area actually visible under mobile browser chrome.
        const vv = window.visualViewport;
        setCanvasSize({
          w: Math.max(320, Math.floor(vv?.width ?? window.innerWidth)),
          h: Math.max(240, Math.floor(vv?.height ?? window.innerHeight)),
        });
        return;
      }

      const el = arenaWrapperRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const ratio = ROOM_W / ROOM_H;
      let w = rect.width;
      let h = w / ratio;
      if (h > rect.height) {
        h = rect.height;
        w = h * ratio;
      }
      setCanvasSize({ w: Math.max(320, Math.floor(w)), h: Math.max(186, Math.floor(h)) });
    };

    updateSize();
    const el = arenaWrapperRef.current;
    const ro = el && typeof ResizeObserver !== 'undefined' ? new ResizeObserver(updateSize) : null;
    if (el && ro) ro.observe(el);
    window.addEventListener('resize', updateSize);
    window.addEventListener('orientationchange', updateSize);
    window.visualViewport?.addEventListener('resize', updateSize);
    window.visualViewport?.addEventListener('scroll', updateSize);
    return () => {
      ro?.disconnect();
      window.removeEventListener('resize', updateSize);
      window.removeEventListener('orientationchange', updateSize);
      window.visualViewport?.removeEventListener('resize', updateSize);
      window.visualViewport?.removeEventListener('scroll', updateSize);
    };
  }, [gameState, isFullscreenCamera, renderScale]);

  const handleLookChange = useCallback(
    (next: typeof characterLook) => {
      setCharacterLook(next);
      engine.setCharacterLook(next);
    },
    [engine]
  );

  // 60fps Game Loop (pauses simulation cleanly when Settings or Codex modal is open)
  useEffect(() => {
    let rafId = 0;
    let lastTs = performance.now();
    let lastRenderTs = 0;

    const frame = (ts: number) => {
      rafId = requestAnimationFrame(frame);
      const dt = Math.max(0, Math.min(0.05, (ts - lastTs) / 1000));
      lastTs = ts;
      // Weakest-phone preset caps the loop at 30 fps instead of burning battery.
      if (settingsRef.current.ultraLowSpec && ts - lastRenderTs < 32) return;
      lastRenderTs = ts;

      const canvas = canvasRef.current;
      if (canvas) {
        if (!settingsOpen && !codexState.open && !customizeOpen && !rigOpen && !armoryOpen) {
          engine.update(dt);
        }
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.imageSmoothingEnabled = settingsRef.current.antialiasing;
          engine.render(ctx);
        }
        // Apply shader trigger as a real CSS filter on the canvas, or as a GLSL post-process.
        const shader = (engine.player as any)?.activeShader as string | null | undefined;
        const isGLSL = !!shader && (String(shader).includes('void main') || String(shader).includes('gl_FragColor') || String(shader).includes('uniform '));
        const glCanvas = glCanvasRef.current;
        if (isGLSL) {
          if (canvas) canvas.style.opacity = '0';
          if (glCanvas) {
            glCanvas.style.display = 'block';
            if (glCanvas.width !== canvas.width || glCanvas.height !== canvas.height) {
              glCanvas.width = canvas.width;
              glCanvas.height = canvas.height;
            }
            const gl: any = glCanvas.getContext('webgl') || glCanvas.getContext('experimental-webgl');
            if (gl) {
              const st = glStateRef.current;
              if (st.source !== shader || !st.program) {
                // compile
                const vsSource = `attribute vec2 a_position; varying vec2 v_texCoord; void main(){ gl_Position=vec4(a_position,0.0,1.0); v_texCoord=(a_position+1.0)*0.5; v_texCoord.y=1.0-v_texCoord.y; }`;
                const fsSource = `precision mediump float; uniform sampler2D u_texture; uniform vec2 u_resolution; uniform float u_time; varying vec2 v_texCoord;\n${shader}`;
                const compile = (type: number, src: string) => {
                  const sh = gl.createShader(type);
                  gl.shaderSource(sh, src);
                  gl.compileShader(sh);
                  if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) { console.error(gl.getShaderInfoLog(sh)); gl.deleteShader(sh); return null; }
                  return sh;
                };
                const vs = compile(gl.VERTEX_SHADER, vsSource);
                const fs = compile(gl.FRAGMENT_SHADER, fsSource);
                if (vs && fs) {
                  const program = gl.createProgram();
                  gl.attachShader(program, vs);
                  gl.attachShader(program, fs);
                  gl.linkProgram(program);
                  if (gl.getProgramParameter(program, gl.LINK_STATUS)) {
                    st.program = program;
                    st.source = shader;
                    // vertex buffer
                    const buf = gl.createBuffer();
                    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
                    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1, 1,-1, -1,1, 1,1]), gl.STATIC_DRAW);
                    st.buffer = buf;
                    // texture
                    st.texture = gl.createTexture();
                  } else {
                    console.error(gl.getProgramInfoLog(program));
                    st.program = null; st.source = null;
                  }
                } else {
                  st.program = null; st.source = null;
                }
              }
              const st2 = glStateRef.current;
              if (st2.program) {
                gl.useProgram(st2.program);
                const posLoc = gl.getAttribLocation(st2.program, 'a_position');
                gl.bindBuffer(gl.ARRAY_BUFFER, st2.buffer);
                gl.enableVertexAttribArray(posLoc);
                gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 0, 0);
                // texture
                gl.activeTexture(gl.TEXTURE0);
                gl.bindTexture(gl.TEXTURE_2D, st2.texture);
                gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
                gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
                gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
                gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
                gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, canvas);
                const texLoc = gl.getUniformLocation(st2.program, 'u_texture');
                gl.uniform1i(texLoc, 0);
                const resLoc = gl.getUniformLocation(st2.program, 'u_resolution');
                gl.uniform2f(resLoc, canvas.width, canvas.height);
                const timeLoc = gl.getUniformLocation(st2.program, 'u_time');
                if (timeLoc) gl.uniform1f(timeLoc, performance.now() / 1000);
                gl.viewport(0, 0, glCanvas.width, glCanvas.height);
                gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
              }
            }
          }
        } else {
          if (canvas) canvas.style.opacity = '1';
          if (glCanvas) glCanvas.style.display = 'none';
        }
        const filterMap: Record<string, string> = {
          BLUR: 'blur(6px)',
          ZOOM_BLUR: 'blur(4px) brightness(1.1)',
          MOTION_BLUR: 'blur(3px)',
          INVERT: 'invert(1)',
          GRAYSCALE: 'grayscale(1)',
          SEPIA: 'sepia(1)',
          BLOOM: 'brightness(1.4) saturate(1.6) contrast(1.1)',
          CHROMATIC: 'saturate(2) contrast(1.2)',
          VIGNETTE: 'brightness(0.7) contrast(1.2)',
          DARKNESS: 'brightness(0.4) contrast(1.3)',
          FOG: 'brightness(0.9) blur(2px)',
          UNDERWATER: 'hue-rotate(160deg) saturate(1.3) brightness(0.9)',
          DREAM: 'saturate(1.5) brightness(1.1) blur(1px)',
          NIGHTMARE: 'hue-rotate(320deg) saturate(1.4) brightness(0.6) contrast(1.4)',
          PSYCHEDELIC: 'hue-rotate(90deg) saturate(2) contrast(1.2)',
          HEAT_VISION: 'hue-rotate(30deg) saturate(2) brightness(1.1)',
          NIGHT_VISION: 'hue-rotate(90deg) saturate(1.6) brightness(1.05)',
          RETRO: 'sepia(0.6) contrast(1.3) saturate(1.2)',
          CRT: 'contrast(1.2) saturate(1.3)',
          PIXELATE: 'contrast(1.1)',
          NEON: 'saturate(2) brightness(1.2) contrast(1.2)',
          HOLOGRAM: 'hue-rotate(180deg) saturate(1.5) brightness(1.1)',
          GLITCH: 'contrast(1.4) saturate(1.6)',
          SCANLINES: 'contrast(1.1) brightness(0.95)',
          COLOR_TINT: '',
          POSTERIZE: 'contrast(1.4) saturate(0.6)',
          EDGE_DETECT: 'contrast(2) brightness(1.2)',
          WAVE: 'blur(1px)',
          RIPPLE: 'blur(1px)',
        };
        if (shader && !isGLSL) {
          let f = Object.prototype.hasOwnProperty.call(filterMap, shader) ? filterMap[shader] : shader;
          if (shader === 'COLOR_TINT') {
            f = `hue-rotate(0deg) saturate(1.4)`; // tint handled by overlay
          }
          canvas.style.filter = f;
        } else {
          canvas.style.filter = '';
        }
        // color tint overlay via backdrop? Use box-shadow? Instead apply a CSS overlay div? We'll keep overlay in drawScreenFx.
      }
    };

    rafId = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(rafId);
  }, [engine, settingsOpen, codexState.open, customizeOpen, rigOpen, armoryOpen]);

  const handleToggleMusic = useCallback(() => {
    updateSettings({ ...settings, musicMuted: !settings.musicMuted });
  }, [settings, updateSettings]);

  const handleToggleMute = useCallback(() => {
    updateSettings({ ...settings, muted: !settings.muted });
  }, [settings, updateSettings]);

  // Keyboard & Global Pointer Cleanup (all gameplay keys come from settings.bindings)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      // typing in a field (name, code, level editor) keeps every letter, even
      // ones already bound to WASD/QE/1-4. Escape still closes the panel.
      const typing = e.target instanceof HTMLElement &&
        (e.target.tagName === 'INPUT' ||
          e.target.tagName === 'TEXTAREA' ||
          e.target.tagName === 'SELECT' ||
          e.target.isContentEditable);
      if (typing && e.code !== 'Escape') return;

      const bindings = settingsRef.current.bindings;
      const actions = actionsForKeyboardCode(e.code, bindings);

      if (codexState.open) {
        if (e.code === 'Escape') {
          e.preventDefault();
          setCodexState((prev) => ({ ...prev, open: false }));
          return;
        }
        if (actions.includes('CODEX') && !e.repeat) {
          e.preventDefault();
          dispatchAction('CODEX');
        }
        return;
      }

      if (customizeOpenRef.current && e.code === 'Escape') {
        e.preventDefault();
        setCustomizeOpen(false);
        return;
      }

      if (e.code === 'KeyM' && actions.length === 0) {
        e.preventDefault();
        handleToggleMusic();
        return;
      }

      if (e.code === 'Escape' && settingsOpen) {
        e.preventDefault();
        setSettingsOpen(false);
        return;
      }

      if (settingsOpen) {
        return;
      }

      if (rigOpen) {
        if (e.code === 'Escape' || (actions.includes('RIG') && !e.repeat)) {
          e.preventDefault();
          setRigOpen(false);
        }
        return;
      }

      // Script on the floor: Enter takes it, Backspace skips it (fire takes too).
      if (engine.gameState === 'PLAYING' && engine.hasPendingScript()) {
        if (e.code === 'Enter' || e.code === 'NumpadEnter') {
          e.preventDefault();
          engine.acceptPendingScript();
          return;
        }
        if (e.code === 'Backspace') {
          e.preventDefault();
          engine.dismissPendingScript();
          return;
        }
      }

      engine.keys.add(e.code);
      syncKeyboardMove();

      // Bound gameplay keys should not scroll the page or move focus (e.g. Space/Tab).
      if (actions.length > 0) e.preventDefault();

      if (actions.includes('FIRE')) {
        engine.keyboardFiring = true;
      }

      if (actions.includes('CODEX') && !e.repeat) {
        e.preventDefault();
        dispatchAction('CODEX');
      }

      if (engine.gameState === 'TITLE_MENU') return;

      // Body map opens from the rebindable "Схема тела" action.
      if (actions.includes('RIG') && !e.repeat) {
        e.preventDefault();
        dispatchAction('RIG', 'keyboard');
        return;
      }

      sound.unlockAndStartMusic();

      if (actions.includes('PAUSE')) {
        e.preventDefault();
        dispatchAction('PAUSE');
        return;
      }

      if (
        engine.gameState === 'PAUSED' ||
        engine.gameState === 'GAME_OVER' ||
        engine.gameState === 'VICTORY'
      ) {
        return;
      }

      if (e.repeat) return;
      for (const action of actions) {
        if (action === 'CODEX') continue;
        dispatchAction(action, 'keyboard');
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      engine.keys.delete(e.code);
      syncKeyboardMove();
      if (settingsRef.current.bindings.FIRE.keyboard.includes(e.code)) {
        engine.keyboardFiring = false;
      }
    };

    const onPointerUpGlobal = () => {
      engine.mouseDown = false;
    };

    const onBlur = () => {
      engine.keys.clear();
      engine.mouseDown = false;
      engine.keyboardFiring = false;
      engine.gamepadFiring = false;
      engine.inputMove.x = 0;
      engine.inputMove.y = 0;
      engine.gamepadMove.x = 0;
      engine.gamepadMove.y = 0;
      engine.gamepadAim.active = false;
      engine.resetMobileInput();
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('pointerup', onPointerUpGlobal);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('pointerup', onPointerUpGlobal);
      window.removeEventListener('blur', onBlur);
    };
  }, [
    engine,
    handleToggleMusic,
    codexState.open,
    settingsOpen,
    rigOpen,
    dispatchAction,
    syncKeyboardMove,
  ]);

  const mapPointerToCanvas = (clientX: number, clientY: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const canvasX = (clientX - rect.left) * (canvas.width / rect.width);
    const canvasY = (clientY - rect.top) * (canvas.height / rect.height);
    const world = engine.screenToWorld(canvasX, canvasY, canvas.width, canvas.height);
    engine.mouseX = world.x;
    engine.mouseY = world.y;
  };

  const handleStartGame = (
    buildId: WolfBuildId,
    difficultyId: DifficultyId = lastDifficulty,
    endless = false
  ) => {
    setLastBuild(buildId);
    setLastDifficulty(difficultyId);
    setSummary(null);
    sound.unlockAndStartMusic('EXPLORE');
    engine.initNewRun(buildId, true, true, difficultyId, endless);
  };

  const handleContinueSave = () => {
    const currentSave = loadSavedRun();
    if (!currentSave) return;
    setLastBuild(currentSave.buildId);
    setLastDifficulty(currentSave.difficultyId ?? 'STALKER');
    setSummary(null);
    sound.unlockAndStartMusic('EXPLORE');
    engine.loadFromSave(currentSave);
  };

  const handleDeleteSave = () => {
    clearSavedRun();
    setSavedRun(null);
  };

  const handleExitToMenu = () => {
    engine.persistRun();
    setSavedRun(loadSavedRun());
    if (lanSession) {
      void lanLeave(lanSession.code, lanSession.selfId);
      setLanSession(null);
    }
    engine.setRemoteWolves([]);
    engine.setGameState('TITLE_MENU');
  };

  const handleEnterRaid = useCallback(
    (session: LanSession) => {
      setLanSession(session);
      setSummary(null);
      setLanOpen(false);
      sound.unlockAndStartMusic('EXPLORE');
      engine.initNewRun(lastBuild, true, true, lastDifficulty, true);
    },
    [engine, lastBuild, lastDifficulty]
  );

  // LAN raid: share this wolf's position and paint the other wolves as ghosts.
  useEffect(() => {
    if (!lanSession) return;
    let cancelled = false;
    let inFlight = false;
    const tick = async () => {
      if (inFlight || cancelled) return;
      inFlight = true;
      try {
        const p = engine.player;
        if (!p) return;
        const floor = engine.floor?.sector ?? 1;
        const { room } = await lanSync(lanSession.code, lanSession.selfId, {
          x: p.x,
          y: p.y,
          aimAngle: p.aimAngle,
          hp: p.hp,
          maxHp: p.maxHp,
          floor,
          kills: p.kills,
        });
        if (cancelled) return;
        // The host owns floor progress. Everyone else is pulled onto the host's
        // floor, so the pack never splits between floors and the ghosts persist.
        const hostFloor = room.floor ?? floor;
        if (room.hostId !== lanSession.selfId && hostFloor !== (engine.floor?.sector ?? 1)) {
          engine.syncLanFloor(hostFloor);
        }
        const activeFloor = engine.floor?.sector ?? floor;
        engine.setRemoteWolves(
          room.players
            .filter((other) => other.id !== lanSession.selfId && other.floor === activeFloor)
            .map((other) => ({
              id: other.id,
              name: other.name,
              x: other.x,
              y: other.y,
              aimAngle: other.aimAngle,
              color: other.color,
              hp: other.hp,
              maxHp: other.maxHp,
              floor: other.floor,
              look: other.look,
            }))
        );
      } catch {
        // The relay can vanish mid-raid; the run keeps going solo.
      } finally {
        inFlight = false;
      }
    };
    tick();
    const timer = window.setInterval(tick, 160);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
      engine.setRemoteWolves([]);
    };
  }, [lanSession, engine]);

  const handlePlaytestLevel = useCallback((level: LevelData) => {
    sound.unlockAndStartMusic('EXPLORE');
    engine.initCustomLevel(level);
    setEditorOpen(false);
    setPlaytestActive(true);
  }, [engine]);

  const handleExitPlaytest = useCallback(() => {
    engine.persistRun();
    engine.isCustomLevel = false;
    setPlaytestActive(false);
    setEditorOpen(true);
    engine.setGameState('TITLE_MENU');
  }, [engine]);

  const canvasElement = (
    <div className="relative w-full h-full">
      <canvas
        ref={canvasRef}
        width={Math.round(canvasSize.w * renderScale)}
        height={Math.round(canvasSize.h * renderScale)}
        style={settings.antialiasing ? undefined : { imageRendering: 'pixelated' }}
      onPointerMove={(e) => {
        if (isTouch) return;
        mapPointerToCanvas(e.clientX, e.clientY);
      }}
      onPointerDown={(e) => {
        sound.unlockAndStartMusic();
        // Touch aiming and firing come from the on-screen controller, except when
        // picking a cyberdeck target on the arena.
        if (isTouch && engine.gameState !== 'CYBERDECK_OVERLAY') return;
        mapPointerToCanvas(e.clientX, e.clientY);
        if (e.button === 2) {
          e.preventDefault();
          engine.toggleChrono();
          return;
        }
        if (e.button === 0) {
          if (engine.gameState === 'CYBERDECK_OVERLAY') {
            engine.castQuickhackSlot(engine.selectedQuickhackIndex, true);
          } else {
            engine.mouseDown = true;
          }
        }
      }}
      onPointerUp={(e) => {
        if (e.button === 0) {
          engine.mouseDown = false;
        }
      }}
      onPointerLeave={() => {
        engine.mouseDown = false;
      }}
      onContextMenu={(e) => e.preventDefault()}
      className="w-full h-full block cursor-none touch-none"
    />
      <canvas
        ref={glCanvasRef}
        width={Math.round(canvasSize.w * renderScale)}
        height={Math.round(canvasSize.h * renderScale)}
        style={{ display: 'none', position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none' }}
      />
    </div>
  );

  // A stolen cyberdeck script is the only pickup that waits for a decision.
  const scriptPrompt =
    gameState === 'PLAYING' && hud?.pendingScript ? (
      <ScriptPickupPrompt
        script={hud.pendingScript}
        onAccept={() => engine.acceptPendingScript()}
        onDismiss={() => engine.dismissPendingScript()}
      />
    ) : null;

  return (
    <>
      {gameState === 'TITLE_MENU' && !editorOpen ? (
        <TitleScreen
          bestStats={bestStats}
          savedRun={savedRun}
          musicMuted={settings.musicMuted}
          onToggleMusic={handleToggleMusic}
          onOpenSettings={openSettings}
          onOpenCustomize={() => setCustomizeOpen(true)}
          onOpenCodex={() => openCodex('IMPLANTS', null)}
          onOpenEditor={() => setEditorOpen(true)}
          onOpenLan={() => setLanOpen(true)}
          onStart={handleStartGame}
          onContinue={handleContinueSave}
          onDeleteSave={handleDeleteSave}
        />
      ) : isFullscreenCamera ? (
        <div className="game-viewport bg-[#0D0E12] text-[#EDEAE2]">
          {hud && <SectorMutationOverlay hud={hud} />}
          {hud && <SectorMutationBadge hud={hud} />}
          {/* True Full-Viewport Camera Canvas */}
          <div ref={arenaWrapperRef} className="absolute inset-0 z-0">
            {canvasElement}
            {!isTouch && gameState === 'CYBERDECK_OVERLAY' && hud && (
              <CyberdeckBanner
                hud={hud}
                onSelectSlot={(idx) => {
                  engine.selectedQuickhackIndex = idx;
                  engine.emitHud();
                }}
                onClose={() => engine.setGameState('PLAYING')}
              />
            )}
          </div>

          {isTouch ? (
            <>
              {gameState !== 'CYBERDECK_OVERLAY' && hud && (
                <div
                  className="pointer-events-none absolute inset-x-0 top-0 z-20"
                  style={{
                    paddingTop: 'max(8px, env(safe-area-inset-top))',
                    paddingLeft: 'max(8px, env(safe-area-inset-left))',
                    paddingRight: 'max(8px, env(safe-area-inset-right))',
                  }}
                >
                  <MobileTopBar
                    hud={hud}
                    onPause={() => {
                      engine.resetMobileInput();
                      engine.setGameState('PAUSED');
                    }}
                    onOpenSettings={openSettings}
                  />
                </div>
              )}

              {scriptPrompt && (
                <div className="pointer-events-none absolute inset-x-0 top-[max(72px,calc(env(safe-area-inset-top)+64px))] z-30 flex justify-center px-2">
                  {scriptPrompt}
                </div>
              )}

              {gameState === 'PLAYING' && hud && (
                <MobileControls
                  hud={hud}
                  onMove={(x, y) => {
                    engine.joystickVector = { x, y };
                  }}
                  onFireStart={() => {
                    androidHaptic(6);
                    engine.isMobileFiring = true;
                  }}
                  onFireEnd={() => {
                    engine.isMobileFiring = false;
                  }}
                  onDash={() => {
                    androidHaptic(14);
                    engine.triggerDash();
                  }}
                  onChrono={() => engine.toggleChrono()}
                  onCyberdeck={() => engine.toggleCyberdeckOverlay()}
                  onLayer={() => engine.toggleLayer()}
                  onCycleWeapon={() => engine.cycleWeapon()}
                  onCastQuickhack={(idx) => engine.castQuickhackSlot(idx, true)}
                />
              )}

              {gameState === 'CYBERDECK_OVERLAY' && hud && (
                <div
                  className="pointer-events-none absolute inset-x-0 bottom-0 z-30"
                  style={{
                    paddingBottom: 'max(10px, env(safe-area-inset-bottom))',
                    paddingLeft: 'max(8px, env(safe-area-inset-left))',
                    paddingRight: 'max(8px, env(safe-area-inset-right))',
                  }}
                >
                  <div className="hud-frame pointer-events-auto flex items-center gap-2 px-2.5 py-2">
                    <div className="min-w-0 flex-1">
                      <div className="font-display text-[11px] font-bold uppercase tracking-wide text-cyan-300">
                        Тактический взлом
                      </div>
                      <div className="text-[10px] leading-tight text-stone-400">
                        Выбери скрипт и тапни по арене, чтобы применить.
                      </div>
                    </div>
                    <div className="flex shrink-0 gap-1">
                      {hud.quickhacks.map((qId, idx) => {
                        const q = QUICKHACKS[qId];
                        const selected = hud.selectedQuickhackIndex === idx;
                        return (
                          <button
                            key={`${qId}-${idx}`}
                            type="button"
                            aria-label={q ? q.name : 'Скрипт'}
                            onClick={() => {
                              engine.selectedQuickhackIndex = idx;
                              engine.emitHud();
                            }}
                            className={`touch-btn touch-chip ${selected ? 'amber' : ''}`}
                            style={selected ? undefined : { borderColor: q?.color }}
                          >
                            <span className="text-[9px] leading-none font-mono-num opacity-70">
                              {idx + 1}
                            </span>
                            <span className="text-[8px] leading-none">
                              {q?.ramCost ?? 0} ОЗУ
                            </span>
                          </button>
                        );
                      })}
                    </div>
                    <button
                      type="button"
                      aria-label="Выйти из режима взлома"
                      onClick={() => engine.setGameState('PLAYING')}
                      className="touch-btn touch-util rose shrink-0"
                    >
                      <span className="text-[7px] font-display font-bold leading-tight">ВЫХОД</span>
                    </button>
                  </div>
                </div>
              )}
            </>
          ) : (
            <>
              <div className="pointer-events-none absolute inset-x-0 top-0 z-10 flex justify-center p-2 sm:p-3.5">
                {hud && (
                  <TopHudBar
                    hud={hud}
                    muted={settings.muted}
                    musicMuted={settings.musicMuted}
                    isFullscreenCamera
                    onToggleMute={handleToggleMute}
                    onToggleMusic={handleToggleMusic}
                    onOpenSettings={openSettings}
                    onOpenCodex={() => openCodex('IMPLANTS', null)}
                    onInspectEnemyImplant={() => openCodex('ENEMY_IMPLANTS', null)}
                    onPause={() => engine.setGameState('PAUSED')}
                  />
                )}
              </div>

              {scriptPrompt && (
                <div className="pointer-events-none absolute inset-x-0 bottom-[76px] z-30 flex justify-center px-3">
                  {scriptPrompt}
                </div>
              )}

              <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 flex flex-col items-center gap-2 p-2 sm:p-3.5">
                {hud?.hoveredDetails && !scriptPrompt && (
                  <PickupInspectorCard details={hud.hoveredDetails} />
                )}
                {hud && (
                  <BottomHudBar
                    hud={hud}
                    isFullscreenCamera
                    onToggleChrono={() => engine.toggleChrono()}
                    onToggleCyberdeck={() => engine.toggleCyberdeckOverlay()}
                    onCastQuickhack={(idx) => engine.castQuickhackSlot(idx, true)}
                    onSelectWeapon={(w: WeaponId) => engine.selectWeapon(w)}
                    onInspectImplant={(id: ImplantId) => openCodex('IMPLANTS', id)}
                    onInspectQuickhack={(id: QuickhackId) => openCodex('QUICKHACKS', id)}
                    onOpenCodex={() => openCodex('IMPLANTS', null)}
                    onOpenRig={() => setRigOpen(true)}
                  />
                )}
              </div>
            </>
          )}
        </div>
      ) : (
        <div className="h-[100dvh] w-screen bg-[#121316] text-[#EDEAE2] flex flex-col items-center justify-between p-2 sm:p-3.5 gap-2 overflow-hidden">
          {hud && <SectorMutationOverlay hud={hud} />}
          {hud && <SectorMutationBadge hud={hud} />}
          {hud && (
            <TopHudBar
              hud={hud}
              muted={settings.muted}
              musicMuted={settings.musicMuted}
              onToggleMute={handleToggleMute}
              onToggleMusic={handleToggleMusic}
              onOpenSettings={openSettings}
              onOpenCodex={() => openCodex('IMPLANTS', null)}
              onInspectEnemyImplant={() => openCodex('ENEMY_IMPLANTS', null)}
              onPause={() => engine.setGameState('PAUSED')}
            />
          )}

          {/* Main Framed Arena Canvas Container */}
          <div
            ref={arenaWrapperRef}
            className="w-full max-w-[1280px] flex-1 min-h-0 flex items-center justify-center relative"
          >
            {/* Ambient neon spill behind the arena frame */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-8 top-1/2 -translate-y-1/2 h-[70%] rounded-[40px] bg-[radial-gradient(ellipse_at_30%_50%,rgba(34,211,238,0.16),transparent_62%),radial-gradient(ellipse_at_75%_45%,rgba(245,158,11,0.16),transparent_60%)] blur-2xl"
            />
            <div
              className="relative ink-panel overflow-hidden"
              style={{ width: `${canvasSize.w}px`, height: `${canvasSize.h}px` }}
            >
              {canvasElement}

              {scriptPrompt && (
                <div className="pointer-events-none absolute inset-x-0 top-2 z-30 flex justify-center px-3">
                  {scriptPrompt}
                </div>
              )}

              {gameState === 'CYBERDECK_OVERLAY' && hud && (
                <CyberdeckBanner
                  hud={hud}
                  onSelectSlot={(idx) => {
                    engine.selectedQuickhackIndex = idx;
                    engine.emitHud();
                  }}
                  onClose={() => engine.setGameState('PLAYING')}
                />
              )}
            </div>

            {hud?.hoveredDetails && !scriptPrompt && (
              <div className="absolute bottom-2 inset-x-0 flex justify-center px-3 pointer-events-none z-20">
                <PickupInspectorCard details={hud.hoveredDetails} />
              </div>
            )}
          </div>

          {hud && (
            <BottomHudBar
              hud={hud}
              onToggleChrono={() => engine.toggleChrono()}
              onToggleCyberdeck={() => engine.toggleCyberdeckOverlay()}
              onCastQuickhack={(idx) => engine.castQuickhackSlot(idx, true)}
              onSelectWeapon={(w: WeaponId) => engine.selectWeapon(w)}
              onInspectImplant={(id: ImplantId) => openCodex('IMPLANTS', id)}
              onInspectQuickhack={(id: QuickhackId) => openCodex('QUICKHACKS', id)}
              onOpenCodex={() => openCodex('IMPLANTS', null)}
              onOpenRig={() => setRigOpen(true)}
            />
          )}
        </div>
      )}

      {gameState === 'PAUSED' && hud && (
        <PauseModal
          hud={hud}
          onResume={() => engine.setGameState('PLAYING')}
          onSaveGame={() => engine.persistRun()}
          onOpenSettings={openSettings}
          onOpenCodex={() => openCodex('IMPLANTS', null)}
          onOpenRig={() => setRigOpen(true)}
          onInspectImplant={(id) => openCodex('IMPLANTS', id)}
          onRestart={() => handleStartGame(lastBuild, lastDifficulty, engine.isEndless)}
          onExitMenu={handleExitToMenu}
          onExitEditor={playtestActive ? handleExitPlaytest : undefined}
        />
      )}

      {(gameState === 'GAME_OVER' || gameState === 'VICTORY') && summary && (
        <RunEndModal
          summary={summary}
          onPlayAgain={() => handleStartGame(lastBuild, lastDifficulty, engine.isEndless)}
          onExitMenu={() => {
            setSavedRun(loadSavedRun());
            engine.setGameState('TITLE_MENU');
          }}
          onExitEditor={playtestActive ? handleExitPlaytest : undefined}
        />
      )}

      {settingsOpen && (
        <SettingsModal
          settings={settings}
          onChange={updateSettings}
          onClose={() => setSettingsOpen(false)}
          onOpenCustomize={() => {
            setSettingsOpen(false);
            setCustomizeOpen(true);
          }}
          onOpenArmory={() => {
            setSettingsOpen(false);
            setArmoryOpen(true);
          }}
          onInstall={() => {
            void installPrompt.install();
          }}
          canInstall={installPrompt.canInstall}
          installed={installPrompt.installed}
          isAndroid={installPrompt.isAndroid}
          isIOS={installPrompt.isIOS}
        />
      )}

      {armoryOpen && hud && (
        <WeaponArmoryModal
          unlocked={hud.unlockedWeapons}
          currentWeapon={hud.weapon}
          parts={hud.weaponParts}
          ownedParts={hud.ownedWeaponParts}
          creds={hud.creds}
          onEquip={(weaponId, partId) => {
            engine.equipWeaponPart(weaponId, partId);
          }}
          onUnequip={(weaponId, slot) => {
            engine.unequipWeaponPart(weaponId, slot);
          }}
          onSearch={() => {
            engine.searchWeaponPart();
          }}
          onClose={() => setArmoryOpen(false)}
        />
      )}

      {rigOpen && hud && (
        <ImplantRigModal
          rig={hud.implantRig}
          owned={hud.implants}
          installed={hud.rigInstalled}
          capacity={hud.rigCapacity}
          overload={hud.rigOverload}
          onEquip={(slotId, implantId, fromSlot) => {
            engine.equipImplant(slotId, implantId, fromSlot);
          }}
          onUnequip={(slotId) => {
            engine.unequipImplantSlot(slotId);
          }}
          onClose={() => setRigOpen(false)}
        />
      )}

      {customizeOpen && (
        <CustomizeModal
          look={characterLook}
          onChange={handleLookChange}
          onClose={() => setCustomizeOpen(false)}
        />
      )}

      <LanLobbyModal
        open={lanOpen}
        onClose={() => setLanOpen(false)}
        onEnterRaid={handleEnterRaid}
      />

      {editorOpen && <LevelEditor onClose={() => setEditorOpen(false)} onPlaytest={handlePlaytestLevel} />}

      {playtestActive && (
        <button
          type="button"
          onClick={handleExitPlaytest}
          className="fixed top-3 right-3 z-[60] px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold rounded shadow-lg"
        >
          Выйти в редактор
        </button>
      )}

      {codexState.open && (
        <CodexModal
          installedImplants={hud?.implants ?? []}
          equippedQuickhacks={hud?.quickhacks ?? []}
          discoveredImplants={bestStats.discoveredImplants}
          initialTab={codexState.tab}
          focusId={codexState.focusId}
          onClose={() => setCodexState((prev) => ({ ...prev, open: false }))}
        />
      )}
    </>
  );
}
