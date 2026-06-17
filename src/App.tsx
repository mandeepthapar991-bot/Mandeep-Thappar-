/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useEffect } from "react";
import { 
  Undo2, 
  RotateCcw, 
  Lightbulb, 
  Volume2, 
  VolumeX, 
  Music, 
  HelpCircle, 
  Sparkles, 
  Play, 
  Shuffle, 
  Grid,
  ChevronRight,
  Info,
  Sliders,
  CheckCircle2,
  Lock
} from "lucide-react";
import { 
  generateLevel, 
  isSolved, 
  applyMove, 
  solvePuzzle, 
  Move, 
  State 
} from "./gameLogic";
import { gameAudio } from "./audio";

// Setup available colors and mapping to gorgeous dark-neon CSS gradients
const COLOR_PALETTE: Record<string, { name: string; hex: string; gradient: string; glow: string; text: string }> = {
  rose: { name: "Rose Ruby", hex: "#EF4444", gradient: "from-red-500 to-rose-600", glow: "shadow-rose-500/60", text: "text-rose-400" },
  emerald: { name: "Emerald Green", hex: "#10B981", gradient: "from-emerald-400 to-teal-600", glow: "shadow-emerald-500/60", text: "text-emerald-400" },
  ocean: { name: "Ocean Blue", hex: "#06B6D4", gradient: "from-cyan-400 to-sky-600", glow: "shadow-cyan-500/60", text: "text-cyan-400" },
  gold: { name: "Sunlight Gold", hex: "#F59E0B", gradient: "from-amber-400 to-orange-500", glow: "shadow-amber-500/60", text: "text-amber-400" },
  lavender: { name: "Grape Lavender", hex: "#8B5CF6", gradient: "from-violet-500 to-purple-700", glow: "shadow-violet-500/60", text: "text-violet-400" },
  pink: { name: "Neon Pink", hex: "#EC4899", gradient: "from-pink-400 to-fuchsia-600", glow: "shadow-pink-500/60", text: "text-pink-400" },
  lime: { name: "Lime Splash", hex: "#84CC16", gradient: "from-lime-400 to-green-600", glow: "shadow-lime-500/60", text: "text-lime-400" },
  sky: { name: "Summer Sky", hex: "#3B82F6", gradient: "from-blue-400 to-indigo-600", glow: "shadow-blue-500/60", text: "text-blue-400" },
  sunset: { name: "Coral Sunset", hex: "#F97316", gradient: "from-orange-400 to-red-600", glow: "shadow-orange-500/60", text: "text-orange-400" },
  plum: { name: "Royal Plum", hex: "#D946EF", gradient: "from-fuchsia-500 to-purple-800", glow: "shadow-fuchsia-500/60", text: "text-fuchsia-400" },
};

const COLOR_IDS = Object.keys(COLOR_PALETTE);

interface LevelConfig {
  number: number;
  name: string;
  colors: number;
  empty: number;
  minMoves: number;
}

// 15 Progressive campaign levels
const LEVELS: LevelConfig[] = [
  { number: 1, name: "Gentle Ripples", colors: 2, empty: 1, minMoves: 3 },
  { number: 2, name: "Elegance Flow", colors: 3, empty: 2, minMoves: 4 },
  { number: 3, name: "Sunset Breeze", colors: 4, empty: 2, minMoves: 6 },
  { number: 4, name: "Lilac Stream", colors: 4, empty: 2, minMoves: 8 },
  { number: 5, name: "Jade Forest", colors: 5, empty: 2, minMoves: 10 },
  { number: 6, name: "Prism Pool", colors: 5, empty: 2, minMoves: 12 },
  { number: 7, name: "Submerged Zen", colors: 6, empty: 2, minMoves: 14 },
  { number: 8, name: "Mineral Well", colors: 6, empty: 2, minMoves: 16 },
  { number: 9, name: "Amber Dunes", colors: 7, empty: 2, minMoves: 18 },
  { number: 10, name: "Sapphire Dream", colors: 7, empty: 2, minMoves: 20 },
  { number: 11, name: "Deep Ocean", colors: 8, empty: 2, minMoves: 21 },
  { number: 12, name: "Vial Symphony", colors: 8, empty: 2, minMoves: 23 },
  { number: 13, name: "Neon Cavern", colors: 9, empty: 2, minMoves: 25 },
  { number: 14, name: "Hydro Fusion", colors: 9, empty: 3, minMoves: 27 },
  { number: 15, name: "Pure Alchemy", colors: 10, empty: 3, minMoves: 30 },
];

export default function App() {
  const [currentLevelIdx, setCurrentLevelIdx] = useState<number>(0); // 0-based campaign index, -1 represents Custom Sandbox
  const [tubes, setTubes] = useState<State>([]);
  const [initialTubes, setInitialTubes] = useState<State>([]);
  const [undoStack, setUndoStack] = useState<State[]>([]);
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null);
  const [movesCount, setMovesCount] = useState<number>(0);
  
  // Audio preferences
  const [musicOn, setMusicOn] = useState<boolean>(false);
  const [sfxOn, setSfxOn] = useState<boolean>(true);
  
  // Game states
  const [isWon, setIsWon] = useState<boolean>(false);
  const [completedLevels, setCompletedLevels] = useState<number[]>([]);
  const [showLevelDrawer, setShowLevelDrawer] = useState<boolean>(false);
  const [showAboutModal, setShowAboutModal] = useState<boolean>(false);
  const [showSandboxModal, setShowSandboxModal] = useState<boolean>(false);

  // Pour Animation States
  const [isPouring, setIsPouring] = useState<boolean>(false);
  const [pourSource, setPourSource] = useState<number | null>(null);
  const [pourTarget, setPourTarget] = useState<number | null>(null);
  const [pourColor, setPourColor] = useState<string | null>(null);

  // Hints States
  const [hintMove, setHintMove] = useState<Move | null>(null);
  const [hintError, setHintError] = useState<string | null>(null);

  // Custom Sandbox Config
  const [sandboxColors, setSandboxColors] = useState<number>(5);
  const [sandboxEmpty, setSandboxEmpty] = useState<number>(2);

  // Load level progress on startup
  useEffect(() => {
    const saved = localStorage.getItem("color_sort_progress");
    if (saved) {
      try {
        setCompletedLevels(JSON.parse(saved));
      } catch (e) {
        // Fallback
      }
    }
  }, []);

  // Save level progress helper
  const markLevelCompleted = (levelNum: number) => {
    if (!completedLevels.includes(levelNum)) {
      const nextCompleted = [...completedLevels, levelNum];
      setCompletedLevels(nextCompleted);
      localStorage.setItem("color_sort_progress", JSON.stringify(nextCompleted));
    }
  };

  // Initialize Audio with user interaction once
  const ensureAudioInit = () => {
    gameAudio.init();
  };

  // Build / load campaign level
  const loadCampaignLevel = (idx: number) => {
    ensureAudioInit();
    const config = LEVELS[idx];
    if (!config) return;

    setIsWon(false);
    setMovesCount(0);
    setUndoStack([]);
    setSelectedIdx(null);
    setHintMove(null);
    setHintError(null);
    setIsPouring(false);
    setPourSource(null);
    setPourTarget(null);
    setPourColor(null);

    const { state } = generateLevel(COLOR_IDS, config.colors, config.empty, config.minMoves);
    setTubes(state);
    setInitialTubes(state.map(t => [...t]));
    setCurrentLevelIdx(idx);
    setShowLevelDrawer(false);
  };

  // Build / load custom sandbox level
  const loadSandboxLevel = (numColors: number, numEmpty: number) => {
    ensureAudioInit();
    setIsWon(false);
    setMovesCount(0);
    setUndoStack([]);
    setSelectedIdx(null);
    setHintMove(null);
    setHintError(null);
    setIsPouring(false);
    setPourSource(null);
    setPourTarget(null);
    setPourColor(null);

    const { state } = generateLevel(COLOR_IDS, numColors, numEmpty, 8);
    setTubes(state);
    setInitialTubes(state.map(t => [...t]));
    setCurrentLevelIdx(-1); // Custom
    setShowSandboxModal(false);
  };

  // Load level 1 automatically on mount
  useEffect(() => {
    loadCampaignLevel(0);
  }, []);

  // Sync music option with audio controller
  const toggleMusic = () => {
    ensureAudioInit();
    const status = gameAudio.toggleMusic();
    setMusicOn(status);
  };

  // Sync SFX option with audio controller
  const toggleSfx = () => {
    ensureAudioInit();
    const status = gameAudio.toggleSfx();
    setSfxOn(status);
  };

  // Restart active level
  const handleRestart = () => {
    ensureAudioInit();
    setIsWon(false);
    setMovesCount(0);
    setUndoStack([]);
    setSelectedIdx(null);
    setHintMove(null);
    setHintError(null);
    setIsPouring(false);
    setPourSource(null);
    setPourTarget(null);
    setPourColor(null);

    setTubes(initialTubes.map(t => [...t]));
  };

  // Trigger undo of last move
  const handleUndo = () => {
    ensureAudioInit();
    if (undoStack.length === 0 || isPouring) return;

    const previousTubes = undoStack[undoStack.length - 1];
    setTubes(previousTubes);
    setUndoStack(undoStack.slice(0, undoStack.length - 1));
    setMovesCount(prev => Math.max(0, prev - 1));
    setSelectedIdx(null);
    setHintMove(null);
    setHintError(null);
  };

  // Get game advice hint
  const handleShowHint = () => {
    ensureAudioInit();
    setHintError(null);

    if (isWon) {
      setHintError("Level is already solved!");
      return;
    }

    const solution = solvePuzzle(tubes);
    if (!solution || solution.length === 0) {
      setHintError("No immediate path found. Try undoing some moves!");
    } else {
      setHintMove(solution[0]); // Highlight the first immediate move
    }
  };

  // Trigger next campaign level
  const handleNextLevel = () => {
    if (currentLevelIdx === -1) {
      // Regenerate custom level
      loadSandboxLevel(sandboxColors, sandboxEmpty);
    } else if (currentLevelIdx < LEVELS.length - 1) {
      loadCampaignLevel(currentLevelIdx + 1);
    } else {
      // Reached end of campaign, redirect to Sandbox
      setShowSandboxModal(true);
    }
  };

  // Execute pouring move logic
  const handleTubeClick = (index: number) => {
    ensureAudioInit();
    if (isWon || isPouring) return;

    setHintMove(null); // Clear hint display on any manual move

    // If no tube is currently selected
    if (selectedIdx === null) {
      // Only select if the tube is not empty
      if (tubes[index].length > 0) {
        setSelectedIdx(index);
      }
    } else {
      // If same tube is clicked, deselect
      if (selectedIdx === index) {
        setSelectedIdx(null);
        return;
      }

      // Check pour eligibility
      const legal = applyMove(tubes, selectedIdx, index);
      if (legal) {
        // Animation lock
        setIsPouring(true);
        setPourSource(selectedIdx);
        setPourTarget(index);
        
        // Find moving color & depth being filled before actual state injection
        const movingColor = tubes[selectedIdx][tubes[selectedIdx].length - 1];
        setPourColor(movingColor);

        // Play splashing bubbles effect
        gameAudio.playPour();

        // 450ms animation delay so the glass vial tilts and fluid transitions visually
        setTimeout(() => {
          // Push state to undo stack before updating
          setUndoStack(prev => [...prev, tubes.map(t => [...t])]);
          
          setTubes(legal);
          setMovesCount(prev => prev + 1);
          setSelectedIdx(null);
          
          // Clear animation variables
          setIsPouring(false);
          setPourSource(null);
          setPourTarget(null);
          setPourColor(null);

          // Check if any tube was completed just now (was not complete before, is complete now)
          const sourceTubeComplete = legal[selectedIdx].length === 0 || (legal[selectedIdx].length === 4 && legal[selectedIdx].every(c => c === legal[selectedIdx][0]));
          const destTubeComplete = legal[index].length === 4 && legal[index].every(c => c === legal[index][0]);
          
          // If the poured-into tube has just completed, trigger a complete chime
          const wasDestCompleteBefore = tubes[index].length === 4 && tubes[index].every(c => c === tubes[index][0]);
          if (destTubeComplete && !wasDestCompleteBefore) {
            gameAudio.playTubeComplete();
          }

          // Evaluate solved state
          if (isSolved(legal)) {
            setIsWon(true);
            gameAudio.playLevelSuccess();
            if (currentLevelIdx !== -1) {
              markLevelCompleted(LEVELS[currentLevelIdx].number);
            }
          }
        }, 450);

      } else {
        // If clicked another non-empty tube that color doesn't match, select that tube instead
        if (tubes[index].length > 0) {
          setSelectedIdx(index);
        } else {
          // Clicked empty tube but it's an illegal pour, or unable to pour
          setSelectedIdx(null);
        }
      }
    }
  };

  // Render fluid colored layers helper
  const renderFluidLayers = (tubeColors: string[]) => {
    const layers: React.ReactNode[] = [];
    
    // Each tube can hold up to 4 layers. We draw them from bottom up (0 to 3)
    for (let i = 0; i < 4; i++) {
      if (i < tubeColors.length) {
        const colorId = tubeColors[i];
        const colorMeta = COLOR_PALETTE[colorId] || { gradient: "from-gray-500 to-gray-600", glow: "" };
        layers.push(
          <div
            key={i}
            id={`fluid-layer-${i}`}
            className={`w-full h-1/4 bg-gradient-to-t ${colorMeta.gradient} border-t border-white/20 transition-all duration-300 relative`}
            style={{
              boxShadow: "inset 0 4px 6px rgba(255,255,255,0.15)"
            }}
          >
            {/* Liquid surface bubble accents */}
            <div className="absolute top-1 left-2 w-1.5 h-1.5 bg-white/30 rounded-full animate-bounce" style={{ animationDelay: `${i * 150}ms` }} />
            <div className="absolute top-2 right-3 w-1 h-1 bg-white/25 rounded-full" />
          </div>
        );
      } else {
        // Empty layer spacer
        layers.push(
          <div key={i} id={`empty-layer-${i}`} className="w-full h-1/4 bg-transparent transition-all duration-300" />
        );
      }
    }

    // Since we flex-col-reverse justify-start, 
    // layers[0] is rendered at the bottom, layers[3] at the top.
    return layers;
  };

  // Determine grid columns based on tubes count
  const tubeCount = tubes.length;
  const isLargeSet = tubeCount > 6;
  const topRowTubesCount = isLargeSet ? Math.ceil(tubeCount / 2) : tubeCount;
  
  // Slice into rows for multi-row layout on higher difficulty levels
  const row1 = tubes.slice(0, topRowTubesCount);
  const row2 = tubes.slice(topRowTubesCount);

  return (
    <div 
      id="game-root"
      className="min-h-screen bg-slate-950 text-slate-100 flex flex-col items-center justify-between p-4 selection:bg-rose-500 selection:text-white"
    >
      {/* Background Ambience Glow */}
      <div className="fixed inset-0 pointer-events-none overflow-hidden max-w-full">
        <div className="absolute -top-40 left-1/4 w-[500px] h-[500px] bg-sky-500/10 rounded-full blur-3xl opacity-60" />
        <div className="absolute -bottom-40 right-1/4 w-[500px] h-[500px] bg-purple-500/10 rounded-full blur-3xl opacity-60" />
      </div>

      {/* HEADER BAR */}
      <header id="header" className="w-full max-w-2xl flex items-center justify-between bg-slate-900/60 backdrop-blur-md px-5 py-3.5 rounded-2xl border border-white/5 shadow-lg z-10">
        <div className="flex items-center gap-3">
          <div className="relative p-2 bg-gradient-to-br from-rose-500/20 to-cyan-500/20 border border-white/10 rounded-xl">
            <Sparkles className="w-5 h-5 text-rose-400 animate-pulse" />
          </div>
          <div>
            <h1 className="text-sm font-bold tracking-wider uppercase text-slate-300">
              Color Sort
            </h1>
            <p className="text-xs text-slate-400">
              {currentLevelIdx === -1 ? "Sandbox Zen" : `Campaign Level ${currentLevelIdx + 1}`}
            </p>
          </div>
        </div>

        {/* Action controls */}
        <div className="flex items-center gap-1.5">
          {/* Level List Toggle */}
          <button
            id="btn-level-list"
            onClick={() => { ensureAudioInit(); setShowLevelDrawer(true); }}
            className="p-2.5 rounded-xl bg-slate-800/60 hover:bg-slate-700/80 border border-white/5 active:scale-95 transition-all text-slate-300 hover:text-cyan-400 focus:outline-none"
            title="Campaign Levels"
          >
            <Grid className="w-4 h-4" />
          </button>

          {/* Sandbox Configurator */}
          <button
            id="btn-sandbox"
            onClick={() => { ensureAudioInit(); setShowSandboxModal(true); }}
            className="p-2.5 rounded-xl bg-slate-800/60 hover:bg-slate-700/80 border border-white/5 active:scale-95 transition-all text-slate-300 hover:text-purple-400 focus:outline-none"
            title="Sandbox Mode"
          >
            <Sliders className="w-4 h-4" />
          </button>

          {/* Audio controls */}
          <button
            id="btn-toggle-music"
            onClick={toggleMusic}
            className={`p-2.5 rounded-xl border border-white/5 active:scale-95 transition-all focus:outline-none ${musicOn ? "bg-cyan-500/10 text-cyan-400" : "bg-slate-800/60 hover:bg-slate-700/80 text-slate-400"}`}
            title="Toggle Ambient Music"
          >
            <Music className="w-4 h-4" />
          </button>

          <button
            id="btn-toggle-sfx"
            onClick={toggleSfx}
            className={`p-2.5 rounded-xl border border-white/5 active:scale-95 transition-all focus:outline-none ${sfxOn ? "bg-rose-500/10 text-rose-400" : "bg-slate-800/60 hover:bg-slate-700/80 text-slate-400"}`}
            title="Toggle Sound Effects"
          >
            {sfxOn ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
          </button>

          {/* Help Instructions */}
          <button
            id="btn-help"
            onClick={() => { ensureAudioInit(); setShowAboutModal(true); }}
            className="p-2.5 rounded-xl bg-slate-800/60 hover:bg-slate-700/80 border border-white/5 active:scale-95 transition-all text-slate-300 focus:outline-none"
            title="How to Play"
          >
            <HelpCircle className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* GAME AREA */}
      <main id="game-arena" className="flex-1 flex flex-col justify-center items-center w-full max-w-2xl px-2 py-6 relative">
        
        {/* Campaign Label Card */}
        <div id="level-title-card" className="mb-6 text-center">
          <h2 className="text-2xl font-black text-transparent bg-clip-text bg-gradient-to-r from-cyan-400 via-rose-400 to-purple-400 tracking-wide">
            {currentLevelIdx === -1 ? "Infinite Sandbox" : LEVELS[currentLevelIdx].name}
          </h2>
          <div className="flex gap-4 justify-center items-center mt-2 text-xs font-semibold text-slate-400 uppercase tracking-widest">
            <span>Moves: <strong className="text-slate-200 text-sm font-mono">{movesCount}</strong></span>
            <div className="w-1.5 h-1.5 bg-slate-700 rounded-full" />
            <span>Target: <strong className="text-slate-200 text-sm font-mono">{currentLevelIdx === -1 ? "None" : LEVELS[currentLevelIdx].minMoves}</strong></span>
          </div>
        </div>

        {/* Hint banner */}
        {hintMove && (
          <div id="hint-alert-box" className="mb-5 py-2.5 px-4 bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-sm rounded-xl flex items-center justify-between gap-3 shadow-md shadow-emerald-500/5 animate-bounce">
            <span className="font-medium">
              💡 Recommended pour: <strong className="text-slate-100">Tube {hintMove.from + 1}</strong> into <strong className="text-slate-100">Tube {hintMove.to + 1}</strong>.
            </span>
            <button 
              onClick={() => setHintMove(null)} 
              className="text-xs underline text-emerald-300 hover:text-white"
            >
              Clear
            </button>
          </div>
        )}

        {/* Hint error alert */}
        {hintError && (
          <div id="hint-error-box" className="mb-5 py-2 px-4 bg-rose-500/10 border border-rose-500/20 text-rose-400 text-xs rounded-xl antialiased">
            ⚠️ {hintError}
          </div>
        )}

        {/* Tubes container with neon-glowing row split */}
        <div id="tubes-grid" className="w-full flex flex-col gap-10 items-center justify-center my-auto py-4 select-none">
          
          {/* Row 1 Tubes */}
          <div id="row-1-tubes" className="flex flex-wrap gap-4 sm:gap-6 justify-center items-end">
            {row1.map((tube, idx) => {
              const actualIdx = idx;
              const isSelected = selectedIdx === actualIdx;
              const isHintSrc = hintMove?.from === actualIdx;
              const isHintDst = hintMove?.to === actualIdx;
              const isPouredFrom = pourSource === actualIdx;
              const isPouredTo = pourTarget === actualIdx;
              
              // Completion status check (to render gold particles/ring)
              const tubeComplete = tube.length === 4 && tube.every(c => c === tube[0]);

              return (
                <div
                  key={actualIdx}
                  id={`tube-container-${actualIdx}`}
                  className="relative flex flex-col items-center"
                >
                  {/* Tube Index Bubble Indicator */}
                  <span className="text-slate-500 font-mono text-[10px] sm:text-xs mb-2 block">{actualIdx + 1}</span>

                  {/* Glass Vial cylinder container */}
                  <div
                    id={`vial-${actualIdx}`}
                    onClick={() => handleTubeClick(actualIdx)}
                    className={`
                      w-13 h-44 sm:w-15 sm:h-48 md:w-16 md:h-52 bg-slate-900/50 rounded-b-3xl rounded-t-lg border flex flex-col-reverse justify-start items-center p-1.5 relative overflow-hidden transition-all duration-300 cursor-pointer active:scale-95
                      ${tubeComplete 
                        ? "border-amber-400/70 shadow-[0_0_15px_rgba(245,158,11,0.2),inset_0_4px_12px_rgba(255,255,255,0.05)]" 
                        : isSelected 
                          ? "border-sky-400 shadow-[0_0_20px_rgba(56,189,248,0.4),inset_0_4px_12px_rgba(255,255,255,0.1)] -translate-y-5" 
                          : isHintSrc
                            ? "border-emerald-400 shadow-[0_0_15px_rgba(16,185,129,0.3)] border-dashed animate-pulse"
                            : isHintDst
                              ? "border-cyan-400 shadow-[0_0_15px_rgba(6,182,212,0.3)] border-dashed animate-pulse"
                              : "border-slate-800 hover:border-slate-700 hover:bg-slate-900/70 shadow-[inset_0_4px_12px_rgba(255,255,255,0.03)]"
                      }
                      ${isPouredFrom ? "rotate-[15deg] -translate-y-4 scale-95 duration-500" : ""}
                      ${isPouredTo ? "scale-105 duration-500" : ""}
                    `}
                  >
                    {/* Glass glare tube light simulation */}
                    <div className="absolute top-0 bottom-0 left-2 w-1 bg-white/5 rounded-full pointer-events-none z-10" />

                    {/* Fluid Liquid Columns (flex-col-reverse inside) */}
                    {renderFluidLayers(tube)}

                    {/* Inner glowing core overlay if completed */}
                    {tubeComplete && (
                      <div className="absolute inset-0 bg-yellow-500/5 pointer-events-none z-10 border border-yellow-400/30 rounded-b-3xl rounded-t-lg transition-opacity duration-500 animate-pulse" />
                    )}

                    {/* Dynamic downward pouring stream visual overlay inside destination tube */}
                    {isPouring && isPouredTo && pourColor && (
                      <div 
                        id={`stream-to-${actualIdx}`}
                        className={`absolute top-0 left-1/2 -translate-x-1/2 w-1.5 rounded-full animate-pulse z-20 ${COLOR_PALETTE[pourColor]?.gradient}`}
                        style={{
                          height: `${(4 - tube.length) * 25}%`,
                          boxShadow: `0 0 10px ${COLOR_PALETTE[pourColor]?.hex}`
                        }}
                      />
                    )}
                  </div>

                  {/* Completed visual icon indicator */}
                  {tubeComplete && (
                    <div className="absolute -top-1.5 -right-1.5 bg-amber-500 p-0.5 rounded-full border border-slate-950 shadow-md animate-bounce">
                      <CheckCircle2 className="w-3.5 h-3.5 text-slate-950 stroke-[3px]" />
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Row 2 Tubes (Only rendered for harder levels with >6 tubes) */}
          {isLargeSet && (
            <div id="row-2-tubes" className="flex flex-wrap gap-4 sm:gap-6 justify-center items-end">
              {row2.map((tube, idx) => {
                const actualIdx = topRowTubesCount + idx;
                const isSelected = selectedIdx === actualIdx;
                const isHintSrc = hintMove?.from === actualIdx;
                const isHintDst = hintMove?.to === actualIdx;
                const isPouredFrom = pourSource === actualIdx;
                const isPouredTo = pourTarget === actualIdx;
                
                const tubeComplete = tube.length === 4 && tube.every(c => c === tube[0]);

                return (
                  <div
                    key={actualIdx}
                    id={`tube-container-${actualIdx}`}
                    className="relative flex flex-col items-center"
                  >
                    {/* Tube Index Bubble Indicator */}
                    <span className="text-slate-500 font-mono text-[10px] sm:text-xs mb-2 block">{actualIdx + 1}</span>

                    <div
                      id={`vial-${actualIdx}`}
                      onClick={() => handleTubeClick(actualIdx)}
                      className={`
                        w-13 h-44 sm:w-15 sm:h-48 md:w-16 md:h-52 bg-slate-900/50 rounded-b-3xl rounded-t-lg border flex flex-col-reverse justify-start items-center p-1.5 relative overflow-hidden transition-all duration-300 cursor-pointer active:scale-95
                        ${tubeComplete 
                          ? "border-amber-400/70 shadow-[0_0_15px_rgba(245,158,11,0.2),inset_0_4px_12px_rgba(255,255,255,0.05)]" 
                          : isSelected 
                            ? "border-sky-400 shadow-[0_0_20px_rgba(56,189,248,0.4),inset_0_4px_12px_rgba(255,255,255,0.1)] -translate-y-5" 
                            : isHintSrc
                              ? "border-emerald-400 shadow-[0_0_15px_rgba(16,185,129,0.3)] border-dashed animate-pulse"
                              : isHintDst
                                ? "border-cyan-400 shadow-[0_0_15px_rgba(6,182,212,0.3)] border-dashed animate-pulse"
                                : "border-slate-800 hover:border-slate-700 hover:bg-slate-900/70 shadow-[inset_0_4px_12px_rgba(255,255,255,0.03)]"
                        }
                        ${isPouredFrom ? "rotate-[15deg] -translate-y-4 scale-95 duration-500" : ""}
                        ${isPouredTo ? "scale-105 duration-500" : ""}
                      `}
                    >
                      <div className="absolute top-0 bottom-0 left-2 w-1 bg-white/5 rounded-full pointer-events-none z-10" />

                      {renderFluidLayers(tube)}

                      {tubeComplete && (
                        <div className="absolute inset-0 bg-yellow-500/5 pointer-events-none z-10 border border-yellow-400/30 rounded-b-3xl rounded-t-lg transition-opacity duration-500 animate-pulse" />
                      )}

                      {isPouring && isPouredTo && pourColor && (
                        <div 
                          id={`stream-to-${actualIdx}`}
                          className={`absolute top-0 left-1/2 -translate-x-1/2 w-1.5 rounded-full animate-pulse z-20 ${COLOR_PALETTE[pourColor]?.gradient}`}
                          style={{
                            height: `${(4 - tube.length) * 25}%`,
                            boxShadow: `0 0 10px ${COLOR_PALETTE[pourColor]?.hex}`
                          }}
                        />
                      )}
                    </div>

                    {tubeComplete && (
                      <div className="absolute -top-1.5 -right-1.5 bg-amber-500 p-0.5 rounded-full border border-slate-950 shadow-md animate-bounce">
                        <CheckCircle2 className="w-3.5 h-3.5 text-slate-950 stroke-[3px]" />
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}

        </div>
      </main>

      {/* FOOTER ACTIONS AND NAVIGATION BAR */}
      <footer id="footer" className="w-full max-w-2xl mt-auto z-10">
        
        {/* Play Helper tip overlay */}
        <p className="text-center text-[11px] text-slate-500 tracking-wide mb-4">
          Tap elements to relocate liquids. You can only pour matching tops or fill empty vials.
        </p>

        <div className="flex items-center justify-between gap-3 bg-slate-900/40 backdrop-blur-sm border border-white/5 px-4 py-3 rounded-2xl">
          {/* Restart Active Level */}
          <button
            id="btn-restart"
            onClick={handleRestart}
            className="flex-1 max-w-[120px] flex items-center justify-center gap-2 py-3 px-3.5 rounded-xl bg-slate-800/80 hover:bg-slate-700/80 hover:text-white border border-slate-700/50 text-slate-300 font-medium text-xs active:scale-95 transition-all focus:outline-none"
            title="Restart current level to original mix"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Restart</span>
          </button>

          {/* Undoing Moves history stack */}
          <button
            id="btn-undo"
            onClick={handleUndo}
            disabled={undoStack.length === 0}
            className={`flex-1 py-3 px-3.5 rounded-xl border font-medium text-xs flex items-center justify-center gap-2 active:scale-95 transition-all focus:outline-none ${undoStack.length > 0 ? "bg-slate-800/80 hover:bg-slate-700/80 hover:text-white border-slate-700/50 text-slate-300" : "bg-slate-900/20 text-slate-600 border-transparent cursor-not-allowed"}`}
            title="Undo previous pour"
          >
            <Undo2 className="w-3.5 h-3.5" />
            <span>Undo ({undoStack.length})</span>
          </button>

          {/* Smart solver hints system */}
          <button
            id="btn-hint"
            onClick={handleShowHint}
            className="flex-1 max-w-[120px] flex items-center justify-center gap-2 py-3 px-3.5 rounded-xl bg-emerald-600/90 hover:bg-emerald-500 border border-emerald-500/20 text-slate-950 font-bold text-xs active:scale-95 transition-all focus:outline-none shadow-lg shadow-emerald-500/10"
            title="Obtain mathematical hint"
          >
            <Lightbulb className="w-3.5 h-3.5" />
            <span>Get Hint</span>
          </button>
        </div>
      </footer>

      {/* GAMEOVER VICTORY OVERLAY SCREEN */}
      {isWon && (
        <div id="victory-backdrop" className="fixed inset-0 bg-slate-950/80 backdrop-blur-md z-30 flex items-center justify-center p-4">
          <div id="victory-modal" className="relative w-full max-w-sm bg-slate-900 border border-amber-400/30 rounded-3xl p-6 text-center shadow-2xl shadow-amber-500/10 animate-fade-in-up">
            
            {/* Absolute sparkle stars */}
            <div className="absolute -top-10 left-1/2 -translate-x-1/2 bg-gradient-to-tr from-amber-400 to-yellow-300 p-4 rounded-full border-4 border-slate-950 shadow-lg text-slate-950 animate-bounce">
              <Sparkles className="w-8 h-8 font-black" />
            </div>

            <div className="mt-6 mb-8">
              <h3 className="text-sm font-bold tracking-widest text-amber-500 uppercase">
                Success!
              </h3>
              <p className="text-2xl font-black mt-1 text-slate-100 tracking-wide">
                Colors Sorted Perfectly
              </p>
              <p className="text-xs text-slate-400 mt-2">
                You successfully organized all fluids in <strong className="text-slate-200">{movesCount}</strong> pours!
              </p>
            </div>

            {/* Campaign Metrics details */}
            {currentLevelIdx !== -1 && (
              <div className="mb-6 bg-slate-950/50 py-3.5 px-4 rounded-xl border border-white/5 text-xs text-left space-y-2">
                <div className="flex justify-between">
                  <span className="text-slate-400">Campaign Target:</span>
                  <span className="font-mono font-bold text-slate-200">{LEVELS[currentLevelIdx].minMoves} moves</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Score Rating:</span>
                  <span className="font-bold text-amber-400">
                    {movesCount <= LEVELS[currentLevelIdx].minMoves 
                      ? "✨ Perfect Star" 
                      : movesCount <= LEVELS[currentLevelIdx].minMoves + 3 
                        ? "Great Job" 
                        : "Level Clear"}
                  </span>
                </div>
              </div>
            )}

            <div className="flex flex-col gap-2.5">
              <button
                id="btn-victory-next"
                onClick={handleNextLevel}
                className="w-full py-3.5 px-4 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-slate-950 font-black text-xs uppercase tracking-wider shadow-lg active:scale-95 transition-all focus:outline-none"
              >
                {currentLevelIdx === -1 || currentLevelIdx === LEVELS.length - 1 ? "Generate Sandbox Match" : "Next Campaign Level"}
              </button>

              <button
                id="btn-victory-replay"
                onClick={handleRestart}
                className="w-full py-3 px-4 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-xs active:scale-95 transition-all focus:outline-none border border-slate-700/50"
              >
                Replay Level
              </button>
            </div>
          </div>
        </div>
      )}

      {/* CAMPAIGN LEVEL SELECTION DRAWER */}
      {showLevelDrawer && (
        <div id="drawer-backdrop" className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm z-20 flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div id="drawer-modal" className="w-full max-w-lg bg-slate-900 sm:rounded-3xl rounded-t-3xl border-t sm:border border-white/10 p-6 shadow-2xl relative animate-slide-up sm:animate-fade-in">
            <div className="flex items-center justify-between mb-5 border-b border-white/5 pb-4">
              <div>
                <h3 className="text-base font-bold text-slate-100 flex items-center gap-2">
                  <Grid className="w-4 h-4 text-cyan-400" />
                  <span>Campaign Progress</span>
                </h3>
                <p className="text-xs text-slate-300">Choose a level from our customized sequence</p>
              </div>
              <button
                onClick={() => setShowLevelDrawer(false)}
                className="text-slate-400 hover:text-white px-2.5 py-1.5 rounded-lg bg-slate-850 text-xs border border-white/5"
              >
                Close
              </button>
            </div>

            {/* Grid of campaign button selector slots */}
            <div className="grid grid-cols-3 sm:grid-cols-4 gap-3 max-h-[340px] overflow-y-auto pr-1.5 scrollbar-thin">
              {LEVELS.map((lvl, index) => {
                const isCurrent = currentLevelIdx === index;
                // A level is unlocked if it is level 1, OR the previous level is in completedLevels
                const isUnlocked = index === 0 || completedLevels.includes(LEVELS[index - 1].number);
                const isLvlDone = completedLevels.includes(lvl.number);

                return (
                  <button
                    key={lvl.number}
                    id={`btn-campaign-selection-${lvl.number}`}
                    disabled={!isUnlocked}
                    onClick={() => {
                      if (isUnlocked) {
                        loadCampaignLevel(index);
                      }
                    }}
                    className={`
                      relative p-3.5 rounded-xl border flex flex-col justify-between items-center h-22 text-center active:scale-95 transition-all focus:outline-none
                      ${isCurrent 
                        ? "bg-cyan-500/10 border-cyan-500/50 text-cyan-400 font-bold" 
                        : isUnlocked
                          ? isLvlDone
                            ? "bg-slate-800/80 hover:bg-slate-700/80 border-amber-500/30 text-slate-100 font-medium"
                            : "bg-slate-800/80 hover:bg-slate-700/80 border-slate-700/50 text-slate-350"
                          : "bg-slate-950/50 border-slate-900 text-slate-600 cursor-not-allowed"
                      }
                    `}
                  >
                    <span className="text-[10px] text-slate-500 block uppercase tracking-wider">Lvl {lvl.number}</span>
                    <strong className="text-xs line-clamp-1 py-1 px-0.5">{lvl.name}</strong>

                    {/* Lock overlay if locked */}
                    {!isUnlocked ? (
                      <Lock className="w-3.5 h-3.5 text-slate-700" />
                    ) : isLvlDone ? (
                      <CheckCircle2 className="w-4 h-4 text-amber-500 shadow-sm" />
                    ) : (
                      <span className="text-[9px] text-slate-500 font-semibold">{lvl.colors} Colors</span>
                    )}
                  </button>
                );
              })}
            </div>
            
            <div className="mt-5 text-center p-3 bg-slate-950/40 rounded-xl border border-white/5 text-xs text-slate-400">
              Complete levels cleanly to unlock subsequent tasks!
            </div>
          </div>
        </div>
      )}

      {/* HOW-TO ABOUT GUIDE PANEL MODAL */}
      {showAboutModal && (
        <div id="about-backdrop" className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm z-25 flex items-center justify-center p-4">
          <div id="about-modal" className="w-full max-w-md bg-slate-900 border border-slate-850 rounded-3xl p-6 shadow-2xl relative text-left">
            <h3 className="text-lg font-black text-transparent bg-clip-text bg-gradient-to-r from-cyan-400 to-rose-400 tracking-wide mb-3 flex items-center gap-2">
              <Info className="w-5 h-5 text-cyan-400" />
              <span>How To Play Color Sort</span>
            </h3>

            <div className="space-y-3.5 text-xs text-slate-300 leading-relaxed mb-6">
              <p>
                <strong>The Goal:</strong> Rearrange all mixed fluid blocks in the vials so that every vial contains only a single color or is completely empty.
              </p>
              
              <ul className="list-disc pl-4 space-y-2 text-slate-400">
                <li>
                  <strong className="text-slate-200">Tap to Select:</strong> Tap a tube to pick up its topmost liquid layer. The selected tube will float upward.
                </li>
                <li>
                  <strong className="text-slate-200">Tap to Pour:</strong> Tap another tube to transfer the selected liquid there.
                </li>
                <li>
                  <strong className="text-slate-200">The Rules:</strong> You can only pour a liquid into a tube if:
                  <ul className="list-circle pl-4 mt-1 space-y-1">
                    <li>The target tube has spare capacity (holds maximum 4 layers).</li>
                    <li>The target tube is completely empty, OR the target tube's top layer matches the selected liquid color.</li>
                  </ul>
                </li>
                <li>
                  <strong className="text-slate-200">Undo & Restart:</strong> Made a bad pour? Simply use the <span className="text-rose-400">Undo</span> button. Got totally jammed? Reset the pattern using <span className="text-slate-300">Restart</span>!
                </li>
              </ul>

              <p className="bg-slate-950/40 p-3 rounded-xl border border-white/5 text-slate-400">
                ⭐ <strong className="text-slate-300">Pro Tip:</strong> Click the <span className="text-emerald-400">Get Hint</span> button. Our fast local solver will search the state-space instantly to suggest your optimal next step!
              </p>
            </div>

            <button
              id="btn-close-about"
              onClick={() => setShowAboutModal(false)}
              className="w-full py-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-bold text-xs uppercase tracking-wider transition-all focus:outline-none"
            >
              Start Playing
            </button>
          </div>
        </div>
      )}

      {/* INFINITE SANDBOX CUSTOM CONFIG MODAL */}
      {showSandboxModal && (
        <div id="sandbox-backdrop" className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm z-25 flex items-center justify-center p-4">
          <div id="sandbox-modal" className="w-full max-w-sm bg-slate-900 border border-purple-500/20 rounded-3xl p-6 shadow-2xl relative text-left">
            <h3 className="text-base font-black text-transparent bg-clip-text bg-gradient-to-r from-purple-400 to-pink-400 tracking-wide mb-1 flex items-center gap-2">
              <Sliders className="w-5 h-5 text-purple-400" />
              <span>Infinite Zen Sandbox</span>
            </h3>
            <p className="text-xs text-slate-400 mb-5">Configure and spawn custom sorting mixtures</p>

            <div className="space-y-4 mb-6">
              {/* Slider for Colors amount */}
              <div>
                <label className="flex justify-between items-center text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
                  <span>Number of Colors:</span>
                  <span className="text-purple-400 font-mono font-bold text-sm">{sandboxColors}</span>
                </label>
                <input
                  type="range"
                  min="3"
                  max="10"
                  value={sandboxColors}
                  onChange={(e) => setSandboxColors(parseInt(e.target.value))}
                  className="w-full accent-purple-500 bg-slate-950 h-1.5 rounded-lg appearance-none cursor-pointer"
                />
                <span className="text-[10px] text-slate-500 mt-0.5 block">Determines the number of colored blocks pools in circulation.</span>
              </div>

              {/* Slider for Empty Tubes amount */}
              <div>
                <label className="flex justify-between items-center text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
                  <span>Empty Spares (Vials):</span>
                  <span className="text-purple-400 font-mono font-bold text-sm">{sandboxEmpty}</span>
                </label>
                <input
                  type="range"
                  min="1"
                  max="4"
                  value={sandboxEmpty}
                  onChange={(e) => setSandboxEmpty(parseInt(e.target.value))}
                  className="w-full accent-purple-500 bg-slate-950 h-1.5 rounded-lg appearance-none cursor-pointer"
                />
                <span className="text-[10px] text-slate-500 mt-0.5 block">More empty spares provide comfortable maneuvering headroom.</span>
              </div>
            </div>

            <div className="flex gap-2.5">
              <button
                id="btn-close-sandbox"
                onClick={() => setShowSandboxModal(false)}
                className="flex-1 py-3 px-4 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-medium text-xs active:scale-95 transition-all focus:outline-none"
              >
                Cancel
              </button>

              <button
                id="btn-generate-sandbox"
                onClick={() => loadSandboxLevel(sandboxColors, sandboxEmpty)}
                className="flex-1 py-3 px-4 rounded-xl bg-gradient-to-r from-purple-500 to-pink-500 hover:from-purple-400 hover:to-pink-400 text-slate-950 font-black text-xs uppercase tracking-wider shadow-lg active:scale-95 transition-all focus:outline-none shadow-purple-500/10"
              >
                Generate Level
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
