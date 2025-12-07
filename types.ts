export interface Note {
  midi: number;
  time: number;
  duration: number;
  velocity: number;
  name: string;
}

export interface Track {
  name: string;
  instrument: {
    family: string;
    name: string;
    number: number;
  };
  notes: Note[];
}

export interface MidiData {
  header: {
    name: string;
    tempos: { bpm: number }[];
    timeSignatures: { timeSignature: number[] }[];
  };
  duration: number;
  tracks: Track[];
}

export interface AnalysisResult {
  palette: string[];
  mood: string;
  technicalSummary: string;
}

export enum PlayState {
  STOPPED = 'STOPPED',
  PLAYING = 'PLAYING',
  PAUSED = 'PAUSED'
}
