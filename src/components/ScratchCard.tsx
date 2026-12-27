import { useState, useRef, useEffect, useCallback } from 'react';
import { Gift, Sparkles, Coins } from 'lucide-react';
import { cn } from '@/lib/utils';

interface ScratchCardProps {
  reward: number;
  onReveal: () => void;
  isScratched: boolean;
  isDisabled?: boolean;
}

const ScratchCard = ({ reward, onReveal, isScratched, isDisabled }: ScratchCardProps) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [isScratching, setIsScratching] = useState(false);
  const [scratchPercent, setScratchPercent] = useState(0);
  const [revealed, setRevealed] = useState(isScratched);

  const initCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas || isScratched || isDisabled) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Set canvas size
    const rect = canvas.getBoundingClientRect();
    canvas.width = rect.width * 2;
    canvas.height = rect.height * 2;
    ctx.scale(2, 2);

    // Create gradient overlay
    const gradient = ctx.createLinearGradient(0, 0, rect.width, rect.height);
    gradient.addColorStop(0, '#FFD700');
    gradient.addColorStop(0.5, '#FFA500');
    gradient.addColorStop(1, '#FF8C00');
    
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, rect.width, rect.height);

    // Add pattern
    ctx.fillStyle = 'rgba(255, 255, 255, 0.1)';
    for (let i = 0; i < rect.width; i += 20) {
      for (let j = 0; j < rect.height; j += 20) {
        if ((i + j) % 40 === 0) {
          ctx.beginPath();
          ctx.arc(i, j, 3, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    // Add text
    ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
    ctx.font = 'bold 16px Inter, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('🎁 SCRATCH HERE 🎁', rect.width / 2, rect.height / 2 - 10);
    ctx.font = '12px Inter, system-ui, sans-serif';
    ctx.fillText('Win ₹10 to ₹99!', rect.width / 2, rect.height / 2 + 15);
  }, [isScratched, isDisabled]);

  useEffect(() => {
    initCanvas();
  }, [initCanvas]);

  useEffect(() => {
    if (isScratched) {
      setRevealed(true);
    }
  }, [isScratched]);

  const scratch = useCallback((x: number, y: number) => {
    const canvas = canvasRef.current;
    if (!canvas || revealed || isDisabled) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;

    ctx.globalCompositeOperation = 'destination-out';
    ctx.beginPath();
    ctx.arc(x * scaleX / 2, y * scaleY / 2, 25, 0, Math.PI * 2);
    ctx.fill();

    // Calculate scratch percentage
    const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const pixels = imageData.data;
    let transparentPixels = 0;
    
    for (let i = 3; i < pixels.length; i += 4) {
      if (pixels[i] === 0) transparentPixels++;
    }
    
    const percent = (transparentPixels / (pixels.length / 4)) * 100;
    setScratchPercent(percent);

    // Auto-reveal at 50%
    if (percent >= 50 && !revealed) {
      setRevealed(true);
      onReveal();
    }
  }, [revealed, onReveal, isDisabled]);

  const handleMouseDown = () => setIsScratching(true);
  const handleMouseUp = () => setIsScratching(false);
  const handleMouseLeave = () => setIsScratching(false);

  const handleMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!isScratching) return;
    const rect = e.currentTarget.getBoundingClientRect();
    scratch(e.clientX - rect.left, e.clientY - rect.top);
  };

  const handleTouchStart = () => setIsScratching(true);
  const handleTouchEnd = () => setIsScratching(false);

  const handleTouchMove = (e: React.TouchEvent<HTMLCanvasElement>) => {
    if (!isScratching) return;
    const touch = e.touches[0];
    const rect = e.currentTarget.getBoundingClientRect();
    scratch(touch.clientX - rect.left, touch.clientY - rect.top);
  };

  return (
    <div className="relative w-full max-w-sm mx-auto">
      {/* Card container */}
      <div 
        className={cn(
          "relative rounded-2xl overflow-hidden shadow-xl",
          "bg-gradient-to-br from-amber-100 via-yellow-50 to-orange-100",
          "border-4 border-amber-400/50",
          isDisabled && "opacity-60"
        )}
        style={{ aspectRatio: '16/10' }}
      >
        {/* Reward content (hidden under scratch layer) */}
        <div className="absolute inset-0 flex flex-col items-center justify-center p-4">
          <div className={cn(
            "transition-all duration-500",
            revealed ? "scale-100 opacity-100" : "scale-90 opacity-0"
          )}>
            <Sparkles className="w-8 h-8 text-amber-500 mx-auto mb-2 animate-pulse" />
            <p className="text-sm text-muted-foreground mb-1">You won</p>
            <div className="flex items-center justify-center gap-1">
              <Coins className="w-8 h-8 text-amber-500" />
              <span className="text-4xl font-bold bg-gradient-to-r from-amber-500 to-orange-500 bg-clip-text text-transparent">
                ₹{reward}
              </span>
            </div>
            <p className="text-xs text-muted-foreground mt-2">Added to your Homingo Coins!</p>
          </div>
          
          {/* Placeholder when not revealed */}
          {!revealed && (
            <div className="absolute inset-0 flex items-center justify-center">
              <Gift className="w-12 h-12 text-amber-300 animate-bounce" />
            </div>
          )}
        </div>

        {/* Scratch canvas overlay */}
        {!isScratched && !isDisabled && (
          <canvas
            ref={canvasRef}
            className={cn(
              "absolute inset-0 w-full h-full cursor-pointer touch-none",
              revealed && "pointer-events-none opacity-0 transition-opacity duration-300"
            )}
            onMouseDown={handleMouseDown}
            onMouseUp={handleMouseUp}
            onMouseLeave={handleMouseLeave}
            onMouseMove={handleMouseMove}
            onTouchStart={handleTouchStart}
            onTouchEnd={handleTouchEnd}
            onTouchMove={handleTouchMove}
          />
        )}

        {/* Disabled overlay */}
        {isDisabled && (
          <div className="absolute inset-0 flex items-center justify-center bg-background/80 backdrop-blur-sm">
            <div className="text-center p-4">
              <Gift className="w-10 h-10 text-muted-foreground mx-auto mb-2" />
              <p className="text-sm text-muted-foreground">Login to scratch!</p>
            </div>
          </div>
        )}
      </div>

      {/* Progress indicator */}
      {!revealed && !isScratched && !isDisabled && scratchPercent > 0 && (
        <div className="mt-2 text-center">
          <p className="text-xs text-muted-foreground">
            Keep scratching... {Math.round(scratchPercent)}%
          </p>
        </div>
      )}
    </div>
  );
};

export default ScratchCard;
