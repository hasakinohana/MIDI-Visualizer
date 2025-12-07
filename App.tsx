import React, { useState, useEffect, useRef } from 'react';
import * as Tone from 'tone';
import { Midi } from '@tonejs/midi';
import { Upload, Play, Pause, Square, Terminal, Cpu, Activity, Music } from 'lucide-react';
import MidiCanvas from './components/MidiCanvas';
import ProgressBar from './components/ProgressBar';
import { analyzeMidiStructure } from './services/geminiService';
import { MidiData, PlayState, AnalysisResult } from './types';

// Default "Matrix/Assembly" Palette
const DEFAULT_PALETTE = ['#00FF41', '#008F11', '#3B3B3B'];

const App: React.FC = () => {
  const [midiData, setMidiData] = useState<MidiData | null>(null);
  const [playState, setPlayState] = useState<PlayState>(PlayState.STOPPED);
  const [analysis, setAnalysis] = useState<AnalysisResult | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [logs, setLogs] = useState<string[]>([
    "Wait for user input...",
    "System ready. Awaiting MIDI interruption..."
  ]);
  const [synths, setSynths] = useState<Tone.PolySynth[]>([]);
  const [seekTrigger, setSeekTrigger] = useState(0);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const addLog = (msg: string) => {
    setLogs(prev => [`[${new Date().toLocaleTimeString()}] ${msg}`, ...prev].slice(0, 10));
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    addLog(`Loading file: ${file.name}`);
    
    // Stop previous playback
    Tone.Transport.stop();
    Tone.Transport.cancel();
    synths.forEach(s => s.dispose());
    setSynths([]);

    try {
      const arrayBuffer = await file.arrayBuffer();
      const midi = new Midi(arrayBuffer);
      
      // Convert to our MidiData type
      const data: MidiData = {
        header: {
            name: midi.name,
            tempos: midi.header.tempos.map(t => ({ bpm: t.bpm })),
            timeSignatures: midi.header.timeSignatures.map(t => ({ timeSignature: t.timeSignature }))
        },
        duration: midi.duration,
        tracks: midi.tracks.map(t => ({
          name: t.name,
          instrument: {
            family: t.instrument.family,
            name: t.instrument.name,
            number: t.instrument.number
          },
          notes: t.notes.map(n => ({
            midi: n.midi,
            time: n.time,
            duration: n.duration,
            velocity: n.velocity,
            name: n.name
          }))
        }))
      };

      setMidiData(data);
      addLog(`Parsed MIDI: ${data.tracks.length} tracks, ${data.duration.toFixed(2)}s`);
      
      // Schedule Tone.js
      await setupSynths(midi);
      
      // Trigger Gemini Analysis
      addLog("Initiating Gemini Neural Analysis...");
      setIsAnalyzing(true);
      const result = await analyzeMidiStructure(data);
      setAnalysis(result);
      addLog(`Analysis Complete: ${result.mood}`);
      setIsAnalyzing(false);

    } catch (err) {
      console.error(err);
      addLog(`Error parsing MIDI: ${err}`);
      setIsAnalyzing(false);
    }
  };

  const setupSynths = async (midi: Midi) => {
    // Clean up old
    synths.forEach(s => s.dispose());
    
    const newSynths: Tone.PolySynth[] = [];

    // Create a synth for each track
    midi.tracks.forEach((track) => {
      const synth = new Tone.PolySynth(Tone.Synth, {
        envelope: {
            attack: 0.02,
            decay: 0.1,
            sustain: 0.3,
            release: 1
        }
      }).toDestination();
      
      // Reduce volume to avoid clipping with multiple tracks
      synth.volume.value = -10;

      newSynths.push(synth);

      track.notes.forEach((note) => {
        Tone.Transport.schedule((time) => {
          synth.triggerAttackRelease(note.name, note.duration, time, note.velocity);
        }, note.time);
      });
    });

    setSynths(newSynths);
  };

  const togglePlay = async () => {
    if (Tone.context.state !== 'running') {
      await Tone.start();
    }

    if (playState === PlayState.PLAYING) {
      Tone.Transport.pause();
      setPlayState(PlayState.PAUSED);
      addLog("Execution Paused (INT 3)");
    } else {
      Tone.Transport.start();
      setPlayState(PlayState.PLAYING);
      addLog("Execution Started (JMP start)");
    }
  };

  const stop = () => {
    Tone.Transport.stop();
    setPlayState(PlayState.STOPPED);
    addLog("Execution Halted (HLT)");
  };

  const handleSeek = (time: number) => {
    Tone.Transport.seconds = time;
    setSeekTrigger(prev => prev + 1); // Force redraw of canvas even if paused
  };

  return (
    <div className="min-h-screen bg-neutral-950 text-green-500 font-mono p-4 md:p-8 flex flex-col gap-6">
      {/* Header Area */}
      <header className="flex flex-col md:flex-row justify-between items-start md:items-end border-b border-green-800 pb-4">
        <div>
            <h1 className="text-3xl md:text-4xl font-bold tracking-tighter flex items-center gap-3">
                <Terminal className="w-8 h-8 md:w-10 md:h-10 text-green-400" />
                ASM_VIBE.EXE
            </h1>
            <p className="text-green-700 text-sm mt-1">MASM-Style Audio Visualization Interface</p>
        </div>
        <div className="mt-4 md:mt-0 flex items-center gap-4">
            <div className={`flex items-center gap-2 text-xs border px-2 py-1 rounded ${Tone.context.state === 'running' ? 'border-green-500 text-green-500' : 'border-red-900 text-red-900'}`}>
                <Cpu size={14} />
                AUDIO_CTX: {Tone.context.state.toUpperCase()}
            </div>
        </div>
      </header>

      {/* Main Control Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Left Col: Controls & Stats */}
        <div className="lg:col-span-1 space-y-6">
            
            {/* File Loader */}
            <div className="border border-green-900 bg-black/50 p-6 rounded-lg relative overflow-hidden group">
                <input 
                    type="file" 
                    ref={fileInputRef}
                    accept=".mid,.midi"
                    onChange={handleFileUpload}
                    className="absolute inset-0 opacity-0 cursor-pointer z-10"
                />
                <div className="flex flex-col items-center justify-center space-y-3 group-hover:text-green-400 transition-colors">
                    <Upload size={32} />
                    <span className="text-sm">LOAD .MID BINARY</span>
                </div>
            </div>

            {/* Transport Controls */}
            <div className="flex gap-2">
                <button 
                    onClick={togglePlay}
                    disabled={!midiData}
                    className="flex-1 bg-green-900/20 border border-green-600 hover:bg-green-900/40 disabled:opacity-30 disabled:cursor-not-allowed p-4 flex justify-center items-center rounded transition-all active:scale-95"
                >
                    {playState === PlayState.PLAYING ? <Pause /> : <Play />}
                </button>
                <button 
                    onClick={stop}
                    disabled={!midiData}
                    className="flex-1 bg-red-900/10 border border-red-900/50 text-red-500 hover:bg-red-900/20 disabled:opacity-30 p-4 flex justify-center items-center rounded transition-all active:scale-95"
                >
                    <Square fill="currentColor" size={16} />
                </button>
            </div>

            {/* Analysis Output (Gemini) */}
            <div className="border border-green-900 bg-black/80 rounded-lg p-4 min-h-[200px]">
                <div className="flex items-center gap-2 mb-2 border-b border-green-900 pb-2">
                    <Activity size={16} />
                    <span className="text-xs font-bold">NEURAL_ANALYSIS_BUFFER</span>
                </div>
                {isAnalyzing ? (
                     <div className="animate-pulse text-xs space-y-1">
                        <p>{'>'} CONNECTING TO NEURAL NET...</p>
                        <p>{'>'} UPLOADING METADATA...</p>
                        <p>{'>'} PROCESSING TENSORS...</p>
                     </div>
                ) : analysis ? (
                    <div className="space-y-4">
                        <div>
                            <span className="text-xs text-green-700 block mb-1">DETECTED_MOOD</span>
                            <p className="text-sm text-green-300 leading-relaxed">"{analysis.mood}"</p>
                        </div>
                        <div>
                            <span className="text-xs text-green-700 block mb-1">TECHNICAL_DUMP</span>
                            <p className="text-xs text-green-500 font-light">{analysis.technicalSummary}</p>
                        </div>
                        <div>
                            <span className="text-xs text-green-700 block mb-2">COLOR_REGISTERS</span>
                            <div className="flex gap-2">
                                {analysis.palette.map((c, i) => (
                                    <div key={i} className="h-6 w-12 rounded border border-white/20" style={{ backgroundColor: c }} title={c}></div>
                                ))}
                            </div>
                        </div>
                    </div>
                ) : (
                    <div className="text-xs text-green-800 italic">
                        {'>'} NO DATA. LOAD MIDI TO INITIALIZE ANALYSIS.
                    </div>
                )}
            </div>
        </div>

        {/* Right Col: Visualizer */}
        <div className="lg:col-span-2 flex flex-col gap-4">
            <div className="flex-1 bg-neutral-900 rounded-lg border border-green-900/50 p-1 relative min-h-[400px]">
                {/* Overlay Text if no MIDI */}
                {!midiData && (
                    <div className="absolute inset-0 flex flex-col items-center justify-center text-green-900 pointer-events-none z-10">
                        <Music size={64} className="mb-4 opacity-20" />
                        <p className="text-xl font-bold opacity-40">AWAITING INPUT STREAM</p>
                    </div>
                )}
                
                {/* Canvas Container */}
                <div className="w-full h-full relative overflow-hidden rounded">
                    <MidiCanvas 
                        midiData={midiData}
                        playState={playState}
                        palette={analysis ? analysis.palette : DEFAULT_PALETTE}
                        width={800} // Logical width, responsive via CSS
                        height={400}
                        seekTrigger={seekTrigger}
                    />
                </div>
            </div>

            {/* Progress Bar */}
            <div className="bg-neutral-900 rounded-lg border border-green-900/50 p-4">
              <ProgressBar 
                duration={midiData?.duration || 0}
                playState={playState}
                onSeek={handleSeek}
                palette={analysis ? analysis.palette : DEFAULT_PALETTE}
              />
            </div>

            {/* Terminal Log */}
            <div className="h-32 border border-green-900 bg-black font-mono text-xs p-4 overflow-y-auto rounded shadow-inner">
                {logs.map((log, i) => (
                    <div key={i} className="mb-1 opacity-80 hover:opacity-100 transition-opacity">
                        <span className="text-green-700 mr-2">{'>'}</span>
                        {log}
                    </div>
                ))}
            </div>
        </div>

      </div>
    </div>
  );
};

export default App;