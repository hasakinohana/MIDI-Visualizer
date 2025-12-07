import React, { useRef, useEffect } from 'react';
import { MidiData, Note, PlayState } from '../types';
import * as Tone from 'tone';

interface MidiCanvasProps {
  midiData: MidiData | null;
  playState: PlayState;
  palette: string[];
  width: number;
  height: number;
  seekTrigger: number; // Incrementing counter to force redraws on seek
}

const NOTE_HEIGHT = 10;
const PIXELS_PER_SECOND = 100;

const MidiCanvas: React.FC<MidiCanvasProps> = ({ midiData, playState, palette, width, height, seekTrigger }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const requestRef = useRef<number | null>(null);

  const draw = () => {
    const canvas = canvasRef.current;
    if (!canvas || !midiData) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Clear
    ctx.fillStyle = '#050505'; // Deep black background
    ctx.fillRect(0, 0, width, height);

    // Draw Grid Lines (Time)
    ctx.strokeStyle = '#1a1a1a';
    ctx.lineWidth = 1;
    const timeOffset = Tone.Transport.seconds * PIXELS_PER_SECOND;
    
    // Calculate visible time range
    const visibleStartTime = Tone.Transport.seconds;
    const visibleEndTime = visibleStartTime + (width / PIXELS_PER_SECOND);

    // Render notes
    midiData.tracks.forEach((track, trackIndex) => {
      // Assign a color from palette based on track index
      const color = palette[trackIndex % palette.length];
      
      track.notes.forEach((note) => {
        // Optimization: Only draw visible notes
        if (note.time + note.duration < visibleStartTime - 2) return; // Passed
        if (note.time > visibleEndTime + 2) return; // Too far ahead

        // x is time, y is pitch
        // Note range roughly 21 (A0) to 108 (C8)
        // Map 0-127 to height
        const y = height - ((note.midi - 21) / (108 - 21)) * height;
        
        // Falling note style:
        // x = (note.time - visibleStartTime) * scale + offset
        // Let's do a scrolling view where right is future, left is past (piano roll style)
        // Or "Waterfall" where Top is future, Bottom is now.
        
        // Let's do horizontal scroll (Right -> Left)
        // 'Now' is at x = 100px
        const nowX = 100;
        const x = nowX + (note.time - Tone.Transport.seconds) * PIXELS_PER_SECOND;
        const w = note.duration * PIXELS_PER_SECOND;

        ctx.fillStyle = color;
        ctx.shadowBlur = 10;
        ctx.shadowColor = color;
        
        // Simple glow effect
        if (note.time <= Tone.Transport.seconds && note.time + note.duration >= Tone.Transport.seconds) {
             ctx.fillStyle = '#FFFFFF'; // Flash white when playing
             ctx.shadowBlur = 20;
        }

        ctx.fillRect(x, y - NOTE_HEIGHT/2, w, NOTE_HEIGHT);
        ctx.shadowBlur = 0; // Reset
      });
    });

    // Draw Playhead
    ctx.strokeStyle = '#FF0000';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(100, 0);
    ctx.lineTo(100, height);
    ctx.stroke();

    if (playState === PlayState.PLAYING) {
      requestRef.current = requestAnimationFrame(draw);
    }
  };

  useEffect(() => {
    if (playState === PlayState.PLAYING) {
      requestRef.current = requestAnimationFrame(draw);
    } else {
      // Draw once to update state (e.g. pause or seek)
      requestAnimationFrame(draw);
      if (requestRef.current) cancelAnimationFrame(requestRef.current);
    }
    return () => {
      if (requestRef.current) cancelAnimationFrame(requestRef.current);
    };
  }, [playState, midiData, palette, seekTrigger]);

  // Initial draw
  useEffect(() => {
    requestAnimationFrame(draw);
  }, [midiData]);

  return (
    <canvas 
      ref={canvasRef} 
      width={width} 
      height={height} 
      className="border border-green-900 bg-black rounded shadow-[0_0_15px_rgba(0,255,65,0.1)]"
    />
  );
};

export default MidiCanvas;