import React, { useEffect, useRef } from 'react';
import * as Tone from 'tone';
import { PlayState } from '../types';

interface ProgressBarProps {
  duration: number;
  playState: PlayState;
  onSeek: (time: number) => void;
  palette: string[];
}

const ProgressBar: React.FC<ProgressBarProps> = ({ duration, playState, onSeek, palette }) => {
  const barRef = useRef<HTMLDivElement>(null);
  const fillRef = useRef<HTMLDivElement>(null);
  const timeTextRef = useRef<HTMLSpanElement>(null);
  const requestRef = useRef<number | null>(null);

  const formatTime = (seconds: number) => {
    const m = Math.floor(seconds / 60);
    const s = Math.floor(seconds % 60);
    const ms = Math.floor((seconds % 1) * 100);
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}:${ms.toString().padStart(2, '0')}`;
  };

  const update = () => {
    const currentTime = Tone.Transport.seconds;
    
    // Update visual width
    if (fillRef.current && duration > 0) {
      const pct = Math.min(100, Math.max(0, (currentTime / duration) * 100));
      fillRef.current.style.width = `${pct}%`;
    }

    // Update text
    if (timeTextRef.current) {
      timeTextRef.current.innerText = `${formatTime(currentTime)} / ${formatTime(duration)}`;
    }

    if (playState === PlayState.PLAYING) {
      requestRef.current = requestAnimationFrame(update);
    }
  };

  // Handle Play State changes for Animation Loop
  useEffect(() => {
    if (playState === PlayState.PLAYING) {
      requestRef.current = requestAnimationFrame(update);
    } else {
      // Update once when pausing/stopping to ensure accurate display
      requestAnimationFrame(update);
      if (requestRef.current) cancelAnimationFrame(requestRef.current);
    }
    return () => {
      if (requestRef.current) cancelAnimationFrame(requestRef.current);
    };
  }, [playState, duration]);

  // Initial update
  useEffect(() => {
    requestAnimationFrame(update);
  }, [duration]);

  const handleClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!barRef.current || duration <= 0) return;
    const rect = barRef.current.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const pct = Math.min(1, Math.max(0, x / rect.width));
    const newTime = pct * duration;
    onSeek(newTime);
    
    // Force immediate visual update
    requestAnimationFrame(update); 
  };

  const primaryColor = palette[0] || '#00FF41';
  const secondaryColor = palette[1] || '#008F11';

  return (
    <div className="w-full flex flex-col gap-1 font-mono text-xs select-none">
      <div className="flex justify-between items-end mb-1 text-green-700">
        <span>MEM_ADDR: {duration > 0 ? '0x00' : 'NULL'}</span>
        <span ref={timeTextRef}>00:00:00 / 00:00:00</span>
      </div>
      
      <div 
        ref={barRef}
        onClick={handleClick}
        className="h-6 w-full bg-black border border-green-900 relative cursor-pointer group overflow-hidden"
      >
        {/* Background Grid Pattern */}
        <div className="absolute inset-0 opacity-20 pointer-events-none" 
             style={{ 
               backgroundImage: `linear-gradient(90deg, ${secondaryColor}22 1px, transparent 1px)`, 
               backgroundSize: '20px 100%' 
             }} 
        />
        
        {/* Fill Bar */}
        <div 
          ref={fillRef}
          className="h-full relative transition-all duration-75 ease-linear"
          style={{ 
            width: '0%', 
            backgroundColor: `${primaryColor}44`, // Low opacity fill
            borderRight: `2px solid ${primaryColor}` 
          }}
        >
          {/* Animated Glitch/Scanline effect inside the bar */}
          <div className="absolute inset-0 bg-white/10 animate-pulse"></div>
        </div>

        {/* Hover Highlight */}
        <div className="absolute inset-0 bg-white/5 opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none" />
      </div>
    </div>
  );
};

export default ProgressBar;