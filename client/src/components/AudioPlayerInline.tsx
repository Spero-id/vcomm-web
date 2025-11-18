import React, { useState, useRef, useEffect } from 'react';
import { Play, Pause, Volume2, MoreVertical } from 'lucide-react';
import { getApiBaseUrl, apiFetch } from '@/lib/api-client';
import { Capacitor } from '@capacitor/core';
import { CapacitorHttp, HttpResponse } from '@capacitor/core';

// Mengganti tampilan pesan suara dengan sesuatu yang sama persis seperti screenshot
// yang menggunakan warna hijau militer dan label UNCLASSIFIED
interface AudioPlayerInlineProps {
  src: string;
  filename?: string;
  fileSize?: number;
  timestamp?: string;
}

const AudioPlayerInline: React.FC<AudioPlayerInlineProps> = ({ 
  src, 
  filename, 
  fileSize,
  timestamp
}) => {
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [audioBlobUrl, setAudioBlobUrl] = useState<string>('');
  const audioRef = useRef<HTMLAudioElement>(null);

  // Helper function to convert relative URL to absolute URL for mobile
  const getAbsoluteUrl = (url: string): string => {
    if (url.startsWith('http://') || url.startsWith('https://')) {
      return url; // Already absolute
    }
    // For relative URLs, prepend server base URL
    const baseUrl = getApiBaseUrl();
    return `${baseUrl}${url.startsWith('/') ? url : '/' + url}`;
  };

  // Fetch audio file with authentication and convert to blob URL
  useEffect(() => {
    const fetchAudioBlob = async () => {
      try {
        const absoluteUrl = getAbsoluteUrl(src);
        console.log('[AudioPlayerInline] 🔄 Loading audio:', absoluteUrl);
        console.log('[AudioPlayerInline] Platform:', Capacitor.getPlatform());
        
        // On mobile (Capacitor), use native HTTP
        if (Capacitor.isNativePlatform()) {
          console.log('[AudioPlayerInline] Using Capacitor HTTP (native)');
          
          const sessionToken = localStorage.getItem('sessionToken');
          const options: any = {
            url: absoluteUrl,
            method: 'GET',
            headers: sessionToken ? {
              'X-Session-Token': sessionToken
            } : undefined
          };
          
          const response: HttpResponse = await CapacitorHttp.get(options);
          console.log('[AudioPlayerInline] Native HTTP response status:', response.status);
          
          if (response.status === 200 && response.data) {
            const base64Data = typeof response.data === 'string' ? response.data : btoa(response.data);
            const contentType = response.headers['Content-Type'] || response.headers['content-type'] || 'audio/mpeg';
            const dataUrl = `data:${contentType};base64,${base64Data}`;
            console.log(`[AudioPlayerInline] ✅ Native data URL created, length:`, dataUrl.length);
            setAudioBlobUrl(dataUrl);
          } else {
            console.error('[AudioPlayerInline] ❌ Native HTTP failed:', response.status);
            setAudioBlobUrl(absoluteUrl);
          }
        } else {
          // On web, use direct URL
          console.log('[AudioPlayerInline] Using direct URL (web)');
          setAudioBlobUrl(absoluteUrl);
        }
      } catch (error) {
        console.error('[AudioPlayerInline] ❌ Error loading audio:', error);
        setAudioBlobUrl(getAbsoluteUrl(src));
      }
    };
    
    fetchAudioBlob();
    
    return () => {};
  }, [src]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    const updateTime = () => setCurrentTime(audio.currentTime);
    const updateDuration = () => setDuration(audio.duration);
    const handleEnded = () => setIsPlaying(false);

    audio.addEventListener('timeupdate', updateTime);
    audio.addEventListener('loadedmetadata', updateDuration);
    audio.addEventListener('ended', handleEnded);

    // Log untuk debugging
    console.log('[AudioPlayerInline] Audio blob source:', audioBlobUrl);
    audio.addEventListener('error', (e) => {
      console.error('[AudioPlayerInline] ❌ Audio load error:', e);
      console.error('[AudioPlayerInline] Audio blob src:', audioBlobUrl);
    });
    audio.addEventListener('loadeddata', () => {
      console.log('[AudioPlayerInline] ✅ Audio loaded successfully');
    });

    return () => {
      audio.removeEventListener('timeupdate', updateTime);
      audio.removeEventListener('loadedmetadata', updateDuration);
      audio.removeEventListener('ended', handleEnded);
    };
  }, [audioBlobUrl]);

  const togglePlayPause = async () => {
    const audio = audioRef.current;
    if (!audio) return;

    try {
      if (isPlaying) {
        audio.pause();
        setIsPlaying(false);
      } else {
        await audio.play();
        setIsPlaying(true);
      }
    } catch (error) {
      console.error('[AudioPlayerInline] Play error:', error);
    }
  };

  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    const audio = audioRef.current;
    if (!audio) return;
    
    const newTime = parseFloat(e.target.value);
    audio.currentTime = newTime;
    setCurrentTime(newTime);
  };

  const formatTime = (time: number): string => {
    if (!isFinite(time)) return '0:00';
    const minutes = Math.floor(time / 60);
    const seconds = Math.floor(time % 60);
    return `${minutes}:${seconds.toString().padStart(2, '0')}`;
  };

  return (
    <div className="w-full max-w-[90%]">
      {/* Hidden audio element */}
      <audio ref={audioRef} src={audioBlobUrl} preload="metadata" />
      
      {/* Header Pesan Suara - dengan warna hijau militer */}
      <div className="flex items-center justify-between bg-[#47573a] rounded-t-md px-3 py-2">
        <div className="flex items-center space-x-2">
          <Volume2 className="h-4 w-4 text-white" />
          <span className="text-white text-sm">Pesan Suara</span>
        </div>
        {filename && (
          <span className="text-white/70 text-xs truncate max-w-[120px]" title={filename}>
            {filename}
          </span>
        )}
      </div>
      
      {/* Player Controls */}
      <div className="bg-[#394733] px-3 py-2">
        <div className="flex items-center space-x-3">
          {/* Play/Pause Button */}
          <button
            onClick={togglePlayPause}
            className="flex-shrink-0 w-8 h-8 rounded-full bg-green-600 hover:bg-green-700 flex items-center justify-center transition-colors"
          >
            {isPlaying ? (
              <Pause className="h-4 w-4 text-white" />
            ) : (
              <Play className="h-4 w-4 text-white ml-0.5" />
            )}
          </button>

          {/* Progress Bar */}
          <div className="flex-1">
            <input
              type="range"
              min="0"
              max={duration || 0}
              value={currentTime}
              onChange={handleSeek}
              className="w-full h-1 bg-gray-600 rounded-lg appearance-none cursor-pointer"
              style={{
                background: `linear-gradient(to right, #8ba742 0%, #8ba742 ${(currentTime / (duration || 1)) * 100}%, #4a5568 ${(currentTime / (duration || 1)) * 100}%, #4a5568 100%)`
              }}
            />
            <div className="flex justify-between text-xs text-gray-300 mt-1">
              <span>{formatTime(currentTime)}</span>
              <span>{formatTime(duration)}</span>
            </div>
          </div>
        </div>
      </div>
      
      {/* UNCLASSIFIED status dan durasi */}
      <div className="flex items-center justify-between bg-[#394733] rounded-b-md px-3 py-1">
        <div className="flex items-center space-x-1">
          <div className="h-2 w-2 bg-green-400 rounded-full"></div>
          <span className="text-xs text-green-300 uppercase">UNCLASSIFIED</span>
        </div>
        <span className="text-xs text-gray-300">
          {timestamp || formatTime(duration)}
        </span>
      </div>
    </div>
  );
};

export default AudioPlayerInline;