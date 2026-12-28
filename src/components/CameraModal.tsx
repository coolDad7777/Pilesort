import React, { useEffect, useRef, useState } from 'react';
import { Camera, RefreshCw, X } from 'lucide-react';

interface CameraModalProps {
  open: boolean;
  onClose: () => void;
  onCapture: (blob: Blob) => void;
}

export const CameraModal: React.FC<CameraModalProps> = ({ open, onClose, onCapture }) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment');
  const [error, setError] = useState<string | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (!open) return;

    let cancelled = false;
    setError(null);
    setReady(false);

    async function startCamera() {
      if (!navigator.mediaDevices?.getUserMedia) {
        setError('Camera preview is unavailable in this browser. Please upload a photo instead.');
        return;
      }

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: facingMode }, width: { ideal: 1280 }, height: { ideal: 960 } },
          audio: false,
        });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => {});
          setReady(true);
        }
      } catch {
        setError(
          'Could not access the camera. Allow camera permission in your browser, or upload a photo from your device.',
        );
      }
    }

    startCamera();

    return () => {
      cancelled = true;
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
      }
    };
  }, [open, facingMode]);

  if (!open) return null;

  const handleShutter = () => {
    const video = videoRef.current;
    if (!video || !ready) return;
    const width = video.videoWidth || 1280;
    const height = video.videoHeight || 960;
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, width, height);
    canvas.toBlob(
      (blob) => {
        if (blob) {
          onCapture(blob);
          onClose();
        }
      },
      'image/jpeg',
      0.86,
    );
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#18201C]/70 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Take a photo of your pile"
    >
      <div className="w-full max-w-xl bg-white rounded-2xl border border-[#DDE2DE] overflow-hidden animate-gentle-in">
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#DDE2DE]">
          <div>
            <h2 className="font-display text-lg font-semibold text-[#18201C]">Take a Photo</h2>
            <p className="text-xs text-[#65716B] mt-0.5">
              Stand back slightly so the whole pile fits in the frame.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close camera"
            className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg text-[#4D5953] hover:bg-[#EFF2F0] hover:text-[#18201C] transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="relative bg-[#18201C] aspect-[4/3] w-full flex items-center justify-center overflow-hidden">
          {error ? (
            <div className="px-6 py-8 text-center max-w-sm">
              <p className="text-sm text-white/90 leading-relaxed">{error}</p>
              <button
                type="button"
                onClick={onClose}
                className="mt-5 min-h-[40px] px-4 py-2 text-sm font-medium bg-white text-[#18201C] rounded-lg hover:bg-[#EFF2F0] transition-colors cursor-pointer"
              >
                Use File Upload
              </button>
            </div>
          ) : (
            <video
              ref={videoRef}
              playsInline
              muted
              autoPlay
              className="w-full h-full object-cover"
            />
          )}
        </div>

        <div className="flex items-center justify-between px-5 py-4 bg-white">
          <button
            type="button"
            onClick={() => setFacingMode((prev) => (prev === 'environment' ? 'user' : 'environment'))}
            className="min-h-[44px] px-3 py-2 text-sm font-medium text-[#4D5953] hover:text-[#18201C] hover:bg-[#EFF2F0] rounded-lg flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RefreshCw className="w-4 h-4" />
            <span>Flip Camera</span>
          </button>

          <button
            type="button"
            disabled={!ready || Boolean(error)}
            onClick={handleShutter}
            className="min-h-[44px] px-6 py-2 text-sm font-medium text-white bg-[#1E5C4F] hover:bg-[#16473D] disabled:opacity-45 disabled:cursor-not-allowed rounded-lg flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Camera className="w-4 h-4" />
            <span>Capture Photo</span>
          </button>
        </div>
      </div>
    </div>
  );
};
