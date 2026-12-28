import React, { useRef, useState } from 'react';
import { Camera, ImagePlus, Loader2, Upload, X } from 'lucide-react';
import type { BreakdownGranularity, DeclutterGoal, EnergyLevel, PilePreferences } from '../types';
import { compressImageToDataUrl } from '../lib/image';
import { CameraModal } from './CameraModal';

const HERO_IMAGE = '/src/assets/images/hero_calm_workspace_1798475037955.jpg';

const EXAMPLE_PILES = [
  {
    id: 'example-desk',
    title: 'Cluttered home desk',
    caption: 'Mugs, tangled cables, unopened mail, pens, hoodie',
    url: '/src/assets/images/example_messy_desk_1798475039087.jpg',
  },
  {
    id: 'example-chair',
    title: 'Bedroom laundry chair',
    caption: 'Sweater, tees, jeans, stray socks, tote bag',
    url: '/src/assets/images/example_laundry_chair_1798475038835.jpg',
  },
];

export type ScanStage = 'idle' | 'analyzing' | 'breaking-down';

interface CaptureViewProps {
  preferences: PilePreferences;
  onChangePreferences: (next: PilePreferences) => void;
  scanStage: ScanStage;
  scanError: string | null;
  onRunScan: (
    imageDataUrl: string,
    mimeType: string,
    mode: 'full' | 'items-first',
    sourceLabel?: string,
  ) => void;
  onClearError: () => void;
  fileInputTriggerRef?: React.MutableRefObject<(() => void) | null>;
}

export const CaptureView: React.FC<CaptureViewProps> = ({
  preferences,
  onChangePreferences,
  scanStage,
  scanError,
  onRunScan,
  onClearError,
  fileInputTriggerRef,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [selectedImage, setSelectedImage] = useState<{
    dataUrl: string;
    mimeType: string;
    label: string;
  } | null>(null);
  const [localError, setLocalError] = useState<string | null>(null);
  const [preparingImage, setPreparingImage] = useState(false);

  if (fileInputTriggerRef) {
    fileInputTriggerRef.current = () => {
      if (selectedImage) {
        setSelectedImage(null);
      }
      window.setTimeout(() => {
        fileInputRef.current?.click();
      }, 20);
    };
  }

  const handleLoadSource = async (source: File | Blob | string, label: string) => {
    setLocalError(null);
    onClearError();
    setPreparingImage(true);
    try {
      const { dataUrl, mimeType } = await compressImageToDataUrl(source, 1280, 0.82);
      setSelectedImage({ dataUrl, mimeType, label });
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : 'Could not load that image.');
    } finally {
      setPreparingImage(false);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      handleLoadSource(file, file.name || 'Uploaded photo');
    }
    e.target.value = '';
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file && file.type.startsWith('image/')) {
      handleLoadSource(file, file.name || 'Dropped photo');
    } else if (file) {
      setLocalError('Please drop an image file (JPG, PNG, or WebP).');
    }
  };

  const isScanning = scanStage !== 'idle';
  const errorMessage = localError || scanError;

  const energyOptions: Array<{ value: EnergyLevel; label: string }> = [
    { value: 'low', label: 'Low' },
    { value: 'medium', label: 'Steady' },
    { value: 'high', label: 'High' },
  ];

  const goalOptions: Array<{ value: DeclutterGoal; label: string }> = [
    { value: 'clear-surface', label: 'Clear surface' },
    { value: 'sort-categories', label: 'Sort into bins' },
    { value: 'full-reset', label: 'Full reset' },
  ];

  const granularityOptions: Array<{ value: BreakdownGranularity; label: string }> = [
    { value: 'single-item', label: 'One item at a time' },
    { value: 'tiny-zone', label: 'Tiny zones' },
  ];

  return (
    <main className="max-w-6xl mx-auto px-5 sm:px-6 lg:px-8 py-10 sm:py-14">
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        onChange={handleFileChange}
        className="hidden"
      />

      {!selectedImage ? (
        <>
          {/* Hero 2-column balanced split */}
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
            <div className="lg:col-span-6 flex flex-col justify-center">
              <h1 className="font-display text-[clamp(2.2rem,4vw,3.4rem)] leading-[1.08] font-semibold tracking-tight text-[#18201C] text-balance">
                Turn an overwhelming pile into one small first step.
              </h1>
              <p className="mt-5 text-[16px] leading-[1.65] text-[#4D5953] max-w-[54ch]">
                Take a photo of whatever pile is stalling you. Clearpile spots what is actually in front of you, groups it into calm categories, and gives you tiny, stop-anywhere steps.
              </p>

              {/* Dropzone + Primary actions */}
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDragging(true);
                }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={handleDrop}
                className={`mt-8 rounded-2xl border border-dashed p-6 sm:p-7 transition-colors ${
                  isDragging
                    ? 'border-[#1E5C4F] bg-[#E8F1EE]'
                    : 'border-[#C5CEC8] bg-white hover:border-[#8D9D94]'
                }`}
              >
                <div className="flex flex-col sm:flex-row gap-3">
                  <button
                    type="button"
                    disabled={preparingImage}
                    onClick={() => setCameraOpen(true)}
                    className="flex-1 min-h-[48px] px-5 py-3 text-sm font-medium text-white bg-[#1E5C4F] hover:bg-[#16473D] disabled:opacity-50 rounded-lg inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Camera className="w-4 h-4" />
                    <span>Take a Photo</span>
                  </button>
                  <button
                    type="button"
                    disabled={preparingImage}
                    onClick={() => fileInputRef.current?.click()}
                    className="flex-1 min-h-[48px] px-5 py-3 text-sm font-medium text-[#18201C] bg-[#EFF2F0] hover:bg-[#E2E7E4] disabled:opacity-50 rounded-lg inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Upload className="w-4 h-4" />
                    <span>Upload Photo</span>
                  </button>
                </div>
                <p className="text-xs text-[#65716B] mt-3.5 text-center sm:text-left">
                  {preparingImage
                    ? 'Preparing photo…'
                    : 'Or drag and drop a JPG, PNG, or WebP right here.'}
                </p>
              </div>

              {errorMessage && (
                <p
                  role="alert"
                  className="mt-4 text-sm text-[#A6362B] bg-[#FBEFEE] border border-[#EBCBC7] rounded-lg px-4 py-3"
                >
                  {errorMessage}
                </p>
              )}
            </div>

            <div className="lg:col-span-6">
              <div className="h-full min-h-[280px] lg:min-h-[420px] rounded-2xl overflow-hidden bg-[#E9EDE9] border border-[#DDE2DE]">
                <img
                  src={HERO_IMAGE}
                  alt="Calm sunlit desk after clearing a pile"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
            </div>
          </section>

          {/* How it works — clean unboxed rhythm */}
          <section className="mt-16 pt-10 border-t border-[#DDE2DE] grid grid-cols-1 md:grid-cols-3 gap-8 lg:gap-12">
            <div>
              <span className="font-mono text-xs text-[#65716B] tabular-nums">01</span>
              <h2 className="font-display text-lg font-semibold text-[#18201C] mt-2">
                Identify every item
              </h2>
              <p className="text-sm leading-relaxed text-[#4D5953] mt-1.5">
                Vision AI scans the actual pile and labels what it sees, including where each cluster sits in the frame.
              </p>
            </div>
            <div>
              <span className="font-mono text-xs text-[#65716B] tabular-nums">02</span>
              <h2 className="font-display text-lg font-semibold text-[#18201C] mt-2">
                Group without overthinking
              </h2>
              <p className="text-sm leading-relaxed text-[#4D5953] mt-1.5">
                Items are sorted into a few logical categories with simple temporary bin spots so you stop wandering mid-task.
              </p>
            </div>
            <div>
              <span className="font-mono text-xs text-[#65716B] tabular-nums">03</span>
              <h2 className="font-display text-lg font-semibold text-[#18201C] mt-2">
                Clear one tiny thing at a time
              </h2>
              <p className="text-sm leading-relaxed text-[#4D5953] mt-1.5">
                Focus mode shows just one step with a built-in timer, a clear stopping rule, and a button to shrink it smaller.
              </p>
            </div>
          </section>

          {/* Try with real example photos */}
          <section className="mt-16 pt-10 border-t border-[#DDE2DE]">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <h2 className="font-display text-2xl font-semibold text-[#18201C] tracking-tight">
                  Try with a sample photo
                </h2>
                <p className="text-sm text-[#65716B] mt-1">
                  Not near your pile right now? Run a live scan on one of these everyday scenes.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mt-6">
              {EXAMPLE_PILES.map((example) => (
                <button
                  key={example.id}
                  type="button"
                  onClick={() => handleLoadSource(example.url, example.title)}
                  className="group text-left bg-white rounded-xl border border-[#DDE2DE] hover:border-[#8D9D94] overflow-hidden transition-colors cursor-pointer flex flex-col sm:flex-row items-stretch"
                >
                  <div className="sm:w-44 aspect-[4/3] sm:aspect-auto shrink-0 bg-[#EFF2F0] overflow-hidden">
                    <img
                      src={example.url}
                      alt={example.title}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover transition-transform duration-300 ease-calm group-hover:scale-[1.03]"
                    />
                  </div>
                  <div className="p-5 flex flex-col justify-center">
                    <h3 className="font-display text-base font-semibold text-[#18201C] group-hover:text-[#1E5C4F] transition-colors">
                      {example.title}
                    </h3>
                    <p className="text-xs text-[#65716B] mt-1 leading-relaxed">
                      {example.caption}
                    </p>
                    <span className="mt-3 text-xs font-medium text-[#1E5C4F] inline-flex items-center gap-1.5">
                      <ImagePlus className="w-3.5 h-3.5" />
                      Load photo
                    </span>
                  </div>
                </button>
              ))}
            </div>
          </section>
        </>
      ) : (
        /* Selected photo preview + quick low-friction preferences */
        <section className="animate-gentle-in">
          <div className="flex items-center justify-between gap-4 pb-6 border-b border-[#DDE2DE]">
            <div>
              <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#18201C] tracking-tight">
                Ready to scan this pile
              </h1>
              <p className="text-sm text-[#65716B] mt-1">
                Adjust anything below if you like, or jump straight in.
              </p>
            </div>
            <button
              type="button"
              disabled={isScanning}
              onClick={() => {
                setSelectedImage(null);
                setLocalError(null);
                onClearError();
              }}
              className="min-h-[40px] px-3.5 py-2 text-sm font-medium text-[#4D5953] hover:text-[#18201C] hover:bg-[#EFF2F0] disabled:opacity-40 rounded-lg inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <X className="w-4 h-4" />
              <span>Change Photo</span>
            </button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 mt-8 items-start">
            {/* Photo preview */}
            <div className="lg:col-span-6">
              <div className="relative rounded-2xl overflow-hidden bg-[#E9EDE9] border border-[#DDE2DE] aspect-[4/3]">
                <img
                  src={selectedImage.dataUrl}
                  alt={selectedImage.label}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
                {isScanning && (
                  <div className="absolute inset-0 bg-[#18201C]/62 backdrop-blur-[2px] flex flex-col items-center justify-center p-6 text-center text-white">
                    <Loader2 className="w-7 h-7 animate-spin mb-3" />
                    <p className="font-display text-lg font-medium">
                      {scanStage === 'analyzing'
                        ? 'Scanning items and sorting categories…'
                        : 'Breaking everything into tiny steps…'}
                    </p>
                    <p className="text-xs text-white/80 mt-1.5 max-w-xs">
                      {scanStage === 'analyzing'
                        ? 'Spotting what is actually visible so nothing feels generic.'
                        : 'Adding clear stopping points and single-item actions.'}
                    </p>
                  </div>
                )}
              </div>
              <p className="text-xs text-[#65716B] mt-2.5 truncate">
                Selected photo · {selectedImage.label}
              </p>
            </div>

            {/* Calm preferences panel */}
            <div className="lg:col-span-6 bg-white rounded-2xl border border-[#DDE2DE] p-6 sm:p-7 space-y-6">
              <div>
                <label className="block text-sm font-medium text-[#18201C] mb-2.5">
                  How is your energy right now?
                </label>
                <div className="grid grid-cols-3 gap-1.5 p-1 bg-[#EFF2F0] rounded-lg">
                  {energyOptions.map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      disabled={isScanning}
                      onClick={() =>
                        onChangePreferences({ ...preferences, energy: opt.value })
                      }
                      className={`min-h-[40px] px-3 py-1.5 text-sm font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        preferences.energy === opt.value
                          ? 'bg-white text-[#18201C] shadow-[0_1px_2px_rgba(24,32,28,0.08)]'
                          : 'text-[#4D5953] hover:text-[#18201C]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-[#18201C] mb-2.5">
                  What would feel like a win today?
                </label>
                <div className="grid grid-cols-3 gap-1.5 p-1 bg-[#EFF2F0] rounded-lg">
                  {goalOptions.map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      disabled={isScanning}
                      onClick={() =>
                        onChangePreferences({ ...preferences, goal: opt.value })
                      }
                      className={`min-h-[40px] px-2.5 py-1.5 text-xs sm:text-sm font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        preferences.goal === opt.value
                          ? 'bg-white text-[#18201C] shadow-[0_1px_2px_rgba(24,32,28,0.08)]'
                          : 'text-[#4D5953] hover:text-[#18201C]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-[#18201C] mb-2.5">
                  How tiny should each step be?
                </label>
                <div className="grid grid-cols-2 gap-1.5 p-1 bg-[#EFF2F0] rounded-lg">
                  {granularityOptions.map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      disabled={isScanning}
                      onClick={() =>
                        onChangePreferences({ ...preferences, granularity: opt.value })
                      }
                      className={`min-h-[40px] px-3 py-1.5 text-sm font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        preferences.granularity === opt.value
                          ? 'bg-white text-[#18201C] shadow-[0_1px_2px_rgba(24,32,28,0.08)]'
                          : 'text-[#4D5953] hover:text-[#18201C]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label
                  htmlFor="pile-note"
                  className="block text-sm font-medium text-[#18201C] mb-2"
                >
                  Anything to keep in mind? <span className="font-normal text-[#65716B]">(optional)</span>
                </label>
                <input
                  id="pile-note"
                  type="text"
                  maxLength={240}
                  disabled={isScanning}
                  value={preferences.userNote}
                  onChange={(e) =>
                    onChangePreferences({ ...preferences, userNote: e.target.value })
                  }
                  placeholder="e.g. Don't tell me to toss receipts · Need desk clear in 15 min"
                  className="w-full min-h-[44px] px-3.5 py-2 text-sm bg-[#F6F7F6] border border-[#DDE2DE] rounded-lg text-[#18201C] placeholder:text-[#7B8680] focus:bg-white transition-colors"
                />
              </div>

              {errorMessage && (
                <p
                  role="alert"
                  className="text-sm text-[#A6362B] bg-[#FBEFEE] border border-[#EBCBC7] rounded-lg px-4 py-3"
                >
                  {errorMessage}
                </p>
              )}

              <div className="pt-2 flex flex-col gap-3">
                <button
                  type="button"
                  disabled={isScanning}
                  onClick={() =>
                    onRunScan(
                      selectedImage.dataUrl,
                      selectedImage.mimeType,
                      'full',
                      selectedImage.label,
                    )
                  }
                  className="w-full min-h-[48px] px-5 py-3 text-sm font-medium text-white bg-[#1E5C4F] hover:bg-[#16473D] disabled:opacity-60 rounded-lg inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  {isScanning && <Loader2 className="w-4 h-4 animate-spin" />}
                  <span>
                    {scanStage === 'analyzing'
                      ? 'Scanning photo…'
                      : scanStage === 'breaking-down'
                        ? 'Building steps…'
                        : 'Scan & Build Step-by-Step Plan'}
                  </span>
                </button>

                <button
                  type="button"
                  disabled={isScanning}
                  onClick={() =>
                    onRunScan(
                      selectedImage.dataUrl,
                      selectedImage.mimeType,
                      'items-first',
                      selectedImage.label,
                    )
                  }
                  className="w-full min-h-[40px] px-4 py-2 text-xs font-medium text-[#4D5953] hover:text-[#18201C] disabled:opacity-50 transition-colors cursor-pointer"
                >
                  Review detected items & categories before generating steps
                </button>
              </div>
            </div>
          </div>
        </section>
      )}

      <CameraModal
        open={cameraOpen}
        onClose={() => setCameraOpen(false)}
        onCapture={(blob) => handleLoadSource(blob, 'Camera photo')}
      />
    </main>
  );
};
