import { useState, useRef, useEffect } from 'react';
import { Play, Pause, Volume2 } from 'lucide-react';
import { getApiBaseUrl, apiFetch } from '@/lib/api-client';
import { Capacitor } from '@capacitor/core';
import { CapacitorHttp, HttpResponse } from '@capacitor/core';

interface SimpleAudioPlayerProps {
  audioUrl: string;
  messageId: number;
  timestamp: string;
}

export default function SimpleAudioPlayer({ audioUrl, messageId, timestamp }: SimpleAudioPlayerProps) {
  const [isPlaying, setIsPlaying] = useState(false);
  const [duration, setDuration] = useState(0);
  const [currentTime, setCurrentTime] = useState(0);
  const [progress, setProgress] = useState(0);
  const audioRef = useRef<HTMLAudioElement>(null);
  const [blobUrl, setBlobUrl] = useState<string>('');

  // Pastikan URL audio lengkap dan benar - FIXED untuk Capacitor
  const getFullUrl = (url: string) => {
    if (!url) return '';
    if (url.startsWith('http') || url.startsWith('blob:')) return url;
    
    // Normalisasi URL
    let normalizedUrl = url;
    
    // Jika URL sudah berisi "uploads/" di tengahnya (seperti /api/uploads/...)
    if (url.includes('/uploads/')) {
      // Ambil hanya bagian filename-nya
      normalizedUrl = '/uploads/' + url.split('/uploads/').pop();
    } 
    // Jika URL tidak dimulai dengan "/"
    else if (!url.startsWith('/')) {
      normalizedUrl = '/' + url;
    }
    
    // FIXED: Gunakan getApiBaseUrl() untuk mendukung Capacitor
    const baseUrl = getApiBaseUrl();
    const fullUrl = baseUrl + normalizedUrl;
    console.log(`[SimpleAudioPlayer] Converting ${url} to ${fullUrl}`);
    return fullUrl;
  };

  // Fetch audio file with authentication and convert to data URL
  useEffect(() => {
    console.log('[SimpleAudioPlayer] useEffect triggered with audioUrl:', audioUrl);
    
    const fetchAudioBlob = async () => {
      try {
        const fullUrl = getFullUrl(audioUrl);
        console.log('[SimpleAudioPlayer] 🔄 Loading audio:', fullUrl);
        console.log('[SimpleAudioPlayer] Platform:', Capacitor.getPlatform());
        
        // On mobile (Capacitor), use native HTTP
        if (Capacitor.isNativePlatform()) {
          console.log('[SimpleAudioPlayer] Using Capacitor HTTP (native)');
          
          const sessionToken = localStorage.getItem('sessionToken');
          const options: any = {
            url: fullUrl,
            method: 'GET',
            headers: sessionToken ? {
              'X-Session-Token': sessionToken
            } : undefined
          };
          
          const response: HttpResponse = await CapacitorHttp.get(options);
          console.log('[SimpleAudioPlayer] Native HTTP response status:', response.status);
          
          if (response.status === 200 && response.data) {
            const base64Data = typeof response.data === 'string' ? response.data : btoa(response.data);
            const contentType = response.headers['Content-Type'] || response.headers['content-type'] || 'audio/mpeg';
            const dataUrl = `data:${contentType};base64,${base64Data}`;
            console.log('[SimpleAudioPlayer] ✅ Native data URL created, length:', dataUrl.length);
            setBlobUrl(dataUrl);
          } else {
            console.error('[SimpleAudioPlayer] ❌ Native HTTP failed:', response.status);
            setBlobUrl(fullUrl);
          }
        } else {
          // On web, use direct URL
          console.log('[SimpleAudioPlayer] Using direct URL (web)');
          setBlobUrl(fullUrl);
        }
      } catch (error) {
        console.error('[SimpleAudioPlayer] ❌ Error loading audio:', error);
        // Fallback to direct URL
        const fullUrl = getFullUrl(audioUrl);
        setBlobUrl(fullUrl);
      }
    };
    
    if (audioUrl) {
      console.log('[SimpleAudioPlayer] Starting fetch for:', audioUrl);
      fetchAudioBlob();
    } else {
      console.warn('[SimpleAudioPlayer] ⚠️ No audioUrl provided');
    }
    
    // No cleanup needed for data URLs
    return () => {};
  }, [audioUrl]);

  // Format time dari seconds ke mm:ss
  const formatTime = (time: number) => {
    const minutes = Math.floor(time / 60);
    const seconds = Math.floor(time % 60);
    return `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
  };

  // Update progress saat audio dimainkan
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    const updateProgress = () => {
      if (audio.duration) {
        setCurrentTime(audio.currentTime);
        setProgress((audio.currentTime / audio.duration) * 100);
      }
    };

    const handleLoadedMetadata = () => {
      if (audio.duration && isFinite(audio.duration)) {
        setDuration(audio.duration);
      }
    };

    const handleEnded = () => {
      setIsPlaying(false);
      setProgress(0);
      setCurrentTime(0);
    };

    // Register event listeners
    audio.addEventListener('timeupdate', updateProgress);
    audio.addEventListener('loadedmetadata', handleLoadedMetadata);
    audio.addEventListener('ended', handleEnded);

    return () => {
      // Cleanup
      audio.removeEventListener('timeupdate', updateProgress);
      audio.removeEventListener('loadedmetadata', handleLoadedMetadata);
      audio.removeEventListener('ended', handleEnded);
    };
  }, []);

  const togglePlayPause = (e: React.MouseEvent) => {
    // Hindari penghentian event propagation untuk memungkinkan klik
    // e.stopPropagation();
    // e.preventDefault();
    
    console.log("Tombol play/pause diklik");
    
    const audio = audioRef.current;
    if (!audio) {
      console.error("Elemen audio tidak ditemukan");
      return;
    }

    if (isPlaying) {
      console.log("Menghentikan pemutaran audio");
      audio.pause();
      setIsPlaying(false);
    } else {
      console.log("Mencoba memutar audio:", audioUrl);
      
      // Log status audio sebelum memainkan
      console.log("Audio status - paused:", audio.paused, "readyState:", audio.readyState);
      
      // Pastikan audio sudah dimuat
      if (audio.readyState === 0) {
        console.log("Audio belum dimuat, mencoba memuat ulang");
        audio.load();
      }
      
      // Coba putar audio
      try {
        const playPromise = audio.play();
        
        if (playPromise !== undefined) {
          playPromise.then(() => {
            console.log('Audio berhasil diputar');
            setIsPlaying(true);
          }).catch(error => {
            console.error("Error playing audio:", error);
            setIsPlaying(false);
            
            // Informasi debugging lebih detail
            console.log("Detail audio yang diputar:");
            console.log("- URL:", audioUrl);
            console.log("- Duration:", audio.duration);
            console.log("- Error name:", error.name);
            console.log("- Error message:", error.message);
            
            if (error.name === 'NotAllowedError') {
              console.log("Browser tidak mengizinkan pemutaran audio otomatis");
            } else if (error.name === 'NotSupportedError') {
              console.log("Format audio tidak didukung oleh browser");
            } else if (error.name === 'AbortError') {
              console.log("Pemutaran audio dibatalkan");
            }
          });
        } else {
          console.log("Browser tidak mendukung Promise untuk audio.play()");
          setIsPlaying(true);
        }
      } catch (e) {
        console.error("Exception saat memutar audio:", e);
      }
    }
  };

  // Jump to position when progress bar is clicked
  const handleProgressBarClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const audio = audioRef.current;
    if (!audio) return;

    const progressBar = e.currentTarget;
    const rect = progressBar.getBoundingClientRect();
    const offsetX = e.clientX - rect.left;
    const percentage = offsetX / rect.width;
    const newTime = percentage * audio.duration;

    audio.currentTime = newTime;
    setCurrentTime(newTime);
    setProgress(percentage * 100);
  };

  // Audio is ready when blob URL is created
  const hasAudio = !!blobUrl;

  return (
    <div className="pt-1 w-full max-w-[90%]">
      {/* Pemutar audio dengan desain militer */}
      <div className="rounded-md overflow-hidden">
        {/* Header Pesan Suara */}
        <div className="flex items-center justify-between bg-[#47573a] px-3 py-2">
          <div className="flex items-center space-x-2">
            <Volume2 className="h-4 w-4 text-white" />
            <span className="text-white text-sm">Pesan Suara</span>
          </div>
          <span className="text-xs text-gray-200">
            {new Date(timestamp).toLocaleTimeString([], {hour: '2-digit', minute: '2-digit'})}
          </span>
        </div>
        
        {/* Audio element - hidden but functional */}
        <audio 
          ref={audioRef}
          preload="metadata"
          style={{ display: 'none' }}
          src={blobUrl}
        >
          Your browser does not support the audio element.
        </audio>
        
        {/* Player control */}
        <div className="bg-[#394733] px-3 py-2">
          <div className="flex items-center justify-between">
            <div 
              className="w-10 h-10 flex items-center justify-center bg-[#2c3627] hover:bg-[#22291e] rounded-full mr-3 cursor-pointer"
              onClick={togglePlayPause}
              style={{pointerEvents: hasAudio ? 'auto' : 'none'}}
            >
              {isPlaying ? (
                <Pause className="h-5 w-5 text-white" />
              ) : (
                <Play className="h-5 w-5 text-white ml-0.5" />
              )}
            </div>
            
            {/* Progress bar */}
            <div className="flex-1">
              <div 
                className="w-full bg-[#2c3627] h-1.5 rounded-full overflow-hidden cursor-pointer"
                onClick={handleProgressBarClick}
              >
                <div
                  className="bg-green-400 h-full transition-all duration-100"
                  style={{ width: `${progress}%` }}
                />
              </div>
            </div>
            
            {/* Duration */}
            <span className="ml-3 text-xs text-white">
              {formatTime(currentTime)} / {formatTime(duration)}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}