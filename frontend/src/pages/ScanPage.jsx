import React, { useEffect, useRef, useState, useCallback } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  FileImage,
  History,
  Link2,
  QrCode,
  ScanLine,
  Sparkles,
  Upload,
  X,
} from 'lucide-react';
import * as mobilenet from '@tensorflow-models/mobilenet';
import api, { extractErrorMessage } from '../api/client';
import { useAuth } from '../context/AuthContext';
import PublicHeader from '../components/PublicHeader';
import PublicFooter from '../components/PublicFooter';
import SeoHead from '../components/SeoHead';

const PRIORITY_STYLES = {
  critical: 'border-red-400/40 bg-red-500/10 text-red-200',
  high: 'border-amber-400/40 bg-amber-500/10 text-amber-200',
  medium: 'border-cyan-400/40 bg-cyan-500/10 text-cyan-200',
  low: 'border-emerald-400/40 bg-emerald-500/10 text-emerald-200',
};

const QUICK_PRESETS = [
  {
    produce_name: 'Honeycrisp Apple',
    grade: 'Grade A',
    freshness_score: 92,
    defect_score: 8,
    browning_percent: 2.1,
    fresh_color_percent: 78.4,
    surface_uniformity: 90.2,
    estimated_shelf_life_days: 10,
    confidence_percent: 84,
    defect_classification: 'Healthy surface appearance',
    detected_issues: ['No major visible surface defects detected'],
    ai_engine: 'sample_preset',
    recommendations: [
      {
        code: 'normal_sale',
        title: 'Send to retailer',
        gujarati_hint: 'આ batch retailerને મોકલવા માટે યોગ્ય છે',
        detail: 'Preset preview — upload or capture a real photo to run backend AI analysis.',
        priority: 'low',
      },
    ],
    color: 'from-red-400 to-orange-200',
    emoji: '🍎',
  },
  {
    produce_name: 'Cavendish Banana',
    grade: 'Grade B+',
    freshness_score: 74,
    defect_score: 26,
    browning_percent: 11.4,
    fresh_color_percent: 58.0,
    surface_uniformity: 73.5,
    estimated_shelf_life_days: 4,
    confidence_percent: 81,
    defect_classification: 'Early surface spotting / minor blemish',
    detected_issues: ['Early browning or ripening patches (11.4% area)'],
    ai_engine: 'sample_preset',
    recommendations: [
      {
        code: 'discount_sale',
        title: 'Apply 20% discount',
        gujarati_hint: '20% discount આપીને ઝડપથી sale કરો',
        detail: 'Preset preview — upload a real photo for pixel-level browning and defect scoring.',
        priority: 'medium',
      },
    ],
    color: 'from-yellow-300 to-amber-500',
    emoji: '🍌',
  },
  {
    produce_name: 'Heirloom Tomato',
    grade: 'Grade B',
    freshness_score: 60,
    defect_score: 38,
    browning_percent: 15.8,
    fresh_color_percent: 42.1,
    surface_uniformity: 61.3,
    estimated_shelf_life_days: 2,
    confidence_percent: 79,
    defect_classification: 'Moderate surface ripening / soft spot risk',
    detected_issues: ['Early browning or ripening patches (15.8% area)'],
    ai_engine: 'sample_preset',
    recommendations: [
      {
        code: 'ngo_donation',
        title: 'Suitable for NGO donation',
        gujarati_hint: 'આ batch NGO donation માટે યોગ્ય છે',
        detail: 'Preset preview — short remaining life makes quick NGO pickup ideal.',
        priority: 'high',
      },
    ],
    color: 'from-red-600 to-yellow-300',
    emoji: '🍅',
  },
];

export default function ScanPage() {
  const { isAuthenticated } = useAuth();
  const [searchParams] = useSearchParams();
  const inputRef = useRef(null);
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const previewUrlRef = useRef('');

  const [preview, setPreview] = useState('');
  const [fileName, setFileName] = useState('');
  const [batchCode, setBatchCode] = useState(searchParams.get('batch') || '');
  const [produceHint, setProduceHint] = useState('');
  const [result, setResult] = useState(QUICK_PRESETS[0]);
  const [scanning, setScanning] = useState(false);
  const [scanError, setScanError] = useState('');
  const [dragging, setDragging] = useState(false);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [cameraError, setCameraError] = useState('');
  const [visionModel, setVisionModel] = useState(null);
  const [modelStatus, setModelStatus] = useState('loading');
  const [recentScans, setRecentScans] = useState([]);

  useEffect(() => {
    let active = true;
    mobilenet
      .load({ version: 2, alpha: 1.0 })
      .then((model) => {
        if (active) {
          setVisionModel(model);
          setModelStatus('ready');
        }
      })
      .catch(() => {
        if (active) setModelStatus('offline');
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => () => {
    if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
    streamRef.current?.getTracks().forEach((track) => track.stop());
  }, []);

  const loadHistory = useCallback(async () => {
    if (!isAuthenticated) return;
    try {
      const { data } = await api.get('/scanner/scans?limit=6');
      setRecentScans(data.data || []);
    } catch {
      // Non-blocking
    }
  }, [isAuthenticated]);

  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  const setPreviewObjectUrl = (nextUrl) => {
    if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
    previewUrlRef.current = nextUrl;
    setPreview(nextUrl);
  };

  const classifyWithMobileNet = async (imageUrl) => {
    if (!visionModel || !imageUrl) return { label: '', confidence: null };
    return new Promise((resolve) => {
      const img = new Image();
      img.onload = async () => {
        try {
          const predictions = await visionModel.classify(img, 3);
          const best = predictions?.[0];
          if (!best) return resolve({ label: '', confidence: null });
          resolve({
            label: best.className.split(',')[0].trim(),
            confidence: Math.round(best.probability * 1000) / 10,
          });
        } catch {
          resolve({ label: '', confidence: null });
        }
      };
      img.onerror = () => resolve({ label: '', confidence: null });
      img.src = imageUrl;
    });
  };

  const analyzeFileOnBackend = async (file, displayName, localPreviewUrl) => {
    setScanning(true);
    setScanError('');
    setFileName(displayName);
    setPreviewObjectUrl(localPreviewUrl);

    try {
      // Optional browser TF.js MobileNet classification as auxiliary hint
      const hint = await classifyWithMobileNet(localPreviewUrl);

      const formData = new FormData();
      formData.append('image', file, displayName || 'produce.jpg');
      if (batchCode.trim()) formData.append('batch_code', batchCode.trim());
      if (produceHint.trim()) formData.append('produce_name', produceHint.trim());
      if (hint.label) formData.append('vision_label', hint.label);
      if (hint.confidence !== null) formData.append('vision_confidence', String(hint.confidence));

      const { data } = await api.post('/scanner/analyze', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
        timeout: 30000,
      });

      if (data?.data) {
        setResult(data.data);
        loadHistory();
      }
    } catch (err) {
      setScanError(extractErrorMessage(err, 'Could not analyze image. Please try another photo.'));
    } finally {
      setScanning(false);
    }
  };

  const openCamera = async () => {
    setCameraError('');
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError('Live camera is not supported in this browser. Please upload an image instead.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
        audio: false,
      });
      streamRef.current = stream;
      setCameraOpen(true);
      window.setTimeout(() => {
        if (videoRef.current) videoRef.current.srcObject = stream;
      }, 0);
    } catch {
      setCameraError('Camera permission was denied or the camera is unavailable.');
    }
  };

  const closeCamera = () => {
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    setCameraOpen(false);
  };

  const capturePhoto = () => {
    const video = videoRef.current;
    if (!video || !video.videoWidth) return;
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    canvas.getContext('2d').drawImage(video, 0, 0, canvas.width, canvas.height);
    canvas.toBlob(
      (blob) => {
        if (!blob) return;
        const captureFile = new File([blob], `camera-scan-${Date.now()}.jpg`, { type: 'image/jpeg' });
        const nextPreview = URL.createObjectURL(blob);
        closeCamera();
        analyzeFileOnBackend(captureFile, captureFile.name, nextPreview);
      },
      'image/jpeg',
      0.92
    );
  };

  const handleFile = (file) => {
    if (!file || !file.type.startsWith('image/')) {
      setScanError('Please select a valid image file (PNG, JPG, or WEBP).');
      return;
    }
    const nextPreview = URL.createObjectURL(file);
    analyzeFileOnBackend(file, file.name, nextPreview);
  };

  const handleDrop = (event) => {
    event.preventDefault();
    setDragging(false);
    handleFile(event.dataTransfer.files?.[0]);
  };

  const isSample = result?.ai_engine === 'sample_preset';
  const freshnessColor =
    result.freshness_score >= 80
      ? 'text-emerald-300'
      : result.freshness_score >= 60
        ? 'text-amber-300'
        : 'text-rose-300';

  return (
    <div className="min-h-screen bg-slate-950 text-white">
      <SeoHead
        title="AI Produce Scanner"
        description="Upload or capture a produce photo for real backend AI freshness scoring, defect detection, shelf-life estimation, and redistribution recommendations."
      />
      <PublicHeader />

      <main className="scan-page-bg px-4 pb-20 pt-28 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-7xl">
          <div className="mb-8 flex flex-wrap items-end justify-between gap-5">
            <div>
              <p className="scan-kicker">
                <Sparkles className="h-4 w-4" /> REAL BACKEND AI SCANNER API
              </p>
              <h1 className="mt-2 text-4xl font-extrabold tracking-tight text-white sm:text-5xl">
                AI Produce Scanner &amp; Quality Inspector
              </h1>
              <p className="mt-3 max-w-2xl text-base leading-relaxed text-slate-300">
                Upload or capture a real photo to calculate pixel-level freshness, browning, bruising, shelf life, and instant retailer / discount / NGO recommendations.
              </p>
            </div>
            <div className="flex items-center gap-2 rounded-full border border-emerald-400/25 bg-emerald-500/10 px-3.5 py-1.5 text-xs font-semibold text-emerald-200">
              <span className={`h-2 w-2 rounded-full ${modelStatus === 'ready' ? 'bg-emerald-400' : 'bg-amber-300 animate-pulse'}`} />
              Backend CV v2 Active {modelStatus === 'ready' ? '+ MobileNet TF.js' : ''}
            </div>
          </div>

          {/* Optional Batch Linking Row */}
          <div className="mb-6 grid gap-3 rounded-2xl border border-white/10 bg-slate-900/60 p-4 sm:grid-cols-2 lg:grid-cols-3">
            <div>
              <label className="mb-1 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-emerald-300">
                <Link2 className="h-3.5 w-3.5" /> Link to Batch Code (Optional)
              </label>
              <input
                type="text"
                value={batchCode}
                onChange={(e) => setBatchCode(e.target.value)}
                placeholder="e.g. FF-20260401-1234"
                className="w-full rounded-lg border border-white/15 bg-slate-950/70 px-3 py-2 text-sm text-white placeholder-slate-500 outline-none focus:border-cyan-400"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-slate-300">
                Produce Name Hint (Optional)
              </label>
              <input
                type="text"
                value={produceHint}
                onChange={(e) => setProduceHint(e.target.value)}
                placeholder="e.g. Apple, Tomato, Banana"
                className="w-full rounded-lg border border-white/15 bg-slate-950/70 px-3 py-2 text-sm text-white placeholder-slate-500 outline-none focus:border-cyan-400"
              />
            </div>
            <div className="flex items-end text-xs text-slate-400">
              Linking a batch code blends visual AI results with real cold-chain temperature &amp; expiry records and saves the scan to its QR passport.
            </div>
          </div>

          <div className="grid gap-6 lg:grid-cols-[1.02fr_.98fr]">
            {/* Left Upload & Camera Panel */}
            <section id="scan-upload" className="scan-glass-card p-5 sm:p-7">
              <div
                className={`scan-dropzone ${dragging ? 'scan-dropzone-active' : ''}`}
                onDragOver={(event) => {
                  event.preventDefault();
                  setDragging(true);
                }}
                onDragLeave={() => setDragging(false)}
                onDrop={handleDrop}
                onClick={() => inputRef.current?.click()}
              >
                {preview ? (
                  <div className="relative w-full overflow-hidden rounded-2xl">
                    <img src={preview} alt="Selected produce" className="h-72 w-full object-cover" />
                    <button
                      type="button"
                      onClick={(event) => {
                        event.stopPropagation();
                        setPreviewObjectUrl('');
                        setFileName('');
                        setScanError('');
                      }}
                      className="absolute right-3 top-3 rounded-full bg-slate-950/70 p-2 text-white hover:bg-red-500"
                      aria-label="Remove image"
                    >
                      <X className="h-4 w-4" />
                    </button>
                    <div className="absolute inset-x-0 bottom-0 flex items-center justify-between bg-gradient-to-t from-slate-950/95 to-transparent p-4 pt-12 text-left text-sm text-white">
                      <span className="truncate">{fileName || 'Produce photo'}</span>
                      <span className="rounded-full bg-cyan-500/20 px-2.5 py-0.5 text-[11px] font-bold text-cyan-200">
                        {scanning ? 'Analyzing...' : 'Analyzed'}
                      </span>
                    </div>
                  </div>
                ) : (
                  <>
                    <div className="scan-upload-icon">
                      <Upload className="h-7 w-7" />
                    </div>
                    <h2 className="mt-4 text-xl font-bold text-white">Upload or Capture Produce Photo</h2>
                    <p className="mt-2 text-sm text-slate-400">
                      PNG, JPG, WEBP up to 5MB — sent directly to <code className="text-emerald-300">/api/scanner/analyze</code>
                    </p>
                    <button type="button" className="mt-5 scan-primary-button">
                      <FileImage className="h-4 w-4" /> Browse Local Files
                    </button>
                    <p className="mt-4 text-xs uppercase tracking-[.25em] text-slate-500">or</p>
                    <button
                      type="button"
                      onClick={(event) => {
                        event.stopPropagation();
                        openCamera();
                      }}
                      className="mt-3 scan-camera-button"
                    >
                      <Camera className="h-4 w-4" /> Launch Live Camera
                    </button>
                    {cameraError && <p className="mt-3 text-xs text-rose-300">{cameraError}</p>}
                  </>
                )}
                <input
                  ref={inputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  className="hidden"
                  onChange={(event) => handleFile(event.target.files?.[0])}
                />
              </div>

              {scanError && (
                <div className="mt-4 flex items-center gap-2 rounded-xl border border-rose-400/40 bg-rose-500/10 px-4 py-3 text-sm text-rose-200">
                  <AlertTriangle className="h-4 w-4 shrink-0" />
                  <span>{scanError}</span>
                </div>
              )}

              <div className="mt-7">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="scan-kicker">SAMPLE PRESETS (PREVIEW ONLY)</p>
                    <h3 className="mt-1 text-base font-bold text-white">Preview how scoring &amp; advice work</h3>
                  </div>
                </div>
                <div className="mt-3 grid grid-cols-3 gap-3">
                  {QUICK_PRESETS.map((sample) => (
                    <button
                      key={sample.produce_name}
                      type="button"
                      onClick={() => {
                        setPreviewObjectUrl('');
                        setFileName('');
                        setScanError('');
                        setResult(sample);
                      }}
                      className={`scan-sample-card ${result.produce_name === sample.produce_name && isSample ? 'scan-sample-selected' : ''}`}
                    >
                      <span className={`scan-sample-art bg-gradient-to-br ${sample.color}`}>{sample.emoji}</span>
                      <span className="mt-2 line-clamp-1 text-left text-xs font-semibold text-slate-200">
                        {sample.produce_name}
                      </span>
                      <span className="mt-0.5 text-left text-[11px] text-emerald-300">
                        {sample.freshness_score}% fresh
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            </section>

            {/* Right AI Results Panel */}
            <section className="scan-glass-card p-5 sm:p-7">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-4">
                <div>
                  <p className="scan-kicker">
                    <Sparkles className="h-4 w-4" />{' '}
                    {isSample ? 'SAMPLE PREVIEW' : `LIVE ENGINE: ${String(result.ai_engine || 'freshflow_cv_v2').toUpperCase()}`}
                  </p>
                  <p className="mt-1 text-xs text-slate-400">
                    {scanning
                      ? 'Analyzing pixels, browning, bruises & cold-chain status...'
                      : isSample
                        ? 'Upload or capture a real photo to run server-side AI inspection'
                        : `Confidence ${result.confidence_percent}% • Saved to FreshFlow`}
                  </p>
                </div>
                <span className={`scan-live-dot ${isSample ? '!bg-amber-400/15 !text-amber-200' : ''}`}>
                  {scanning ? 'SCANNING' : isSample ? 'PRESET' : 'REAL AI'}
                </span>
              </div>

              <div className="mt-5 rounded-2xl border border-emerald-300/20 bg-emerald-400/5 p-5">
                {scanning && (
                  <div className="mb-4 flex items-center gap-3 rounded-xl border border-cyan-400/30 bg-cyan-500/10 px-4 py-3 text-sm text-cyan-200">
                    <ScanLine className="h-5 w-5 animate-pulse" />
                    <span>Running server-side image analysis...</span>
                  </div>
                )}

                <div className="flex items-start justify-between gap-4">
                  <div>
                    <h2 className="text-2xl font-extrabold text-white">{result.grade}</h2>
                    <p className="mt-0.5 text-sm text-slate-300">{result.produce_name}</p>
                    {result.batch_code && (
                      <Link
                        to={`/track/${encodeURIComponent(result.batch_code)}`}
                        className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-cyan-500/15 px-2.5 py-1 text-xs font-bold text-cyan-200 hover:bg-cyan-500/25"
                      >
                        <QrCode className="h-3.5 w-3.5" /> Linked: {result.batch_code}
                      </Link>
                    )}
                  </div>
                  <div className={`scan-score ${freshnessColor}`}>
                    <span>{Math.round(result.freshness_score)}</span>
                    <small>%</small>
                  </div>
                </div>
                <p className="mt-1 text-xs font-semibold uppercase tracking-wider text-emerald-300">
                  Freshness Index
                </p>

                {/* Real Calculated Metrics Grid */}
                <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 text-sm">
                  <div className="scan-metric">
                    <span>Estimated Shelf Life</span>
                    <strong>{result.estimated_shelf_life_days} day(s)</strong>
                  </div>
                  <div className="scan-metric">
                    <span>Defect Score</span>
                    <strong>{result.defect_score ?? 0}%</strong>
                  </div>
                  <div className="scan-metric">
                    <span>Browning Area</span>
                    <strong>{result.browning_percent ?? 0}%</strong>
                  </div>
                  <div className="scan-metric">
                    <span>Fresh Pigment</span>
                    <strong>{result.fresh_color_percent ?? 0}%</strong>
                  </div>
                  <div className="scan-metric">
                    <span>Surface Uniformity</span>
                    <strong>{result.surface_uniformity ?? 0}%</strong>
                  </div>
                  <div className="scan-metric">
                    <span>AI Confidence</span>
                    <strong>{result.confidence_percent ?? 0}%</strong>
                  </div>
                </div>

                {/* Detected Issues */}
                <div className="mt-5 border-t border-white/10 pt-4 text-sm">
                  <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
                    Defect Classification
                  </p>
                  <p className="mt-1 font-semibold text-white">{result.defect_classification}</p>
                  {Array.isArray(result.detected_issues) && result.detected_issues.length > 0 && (
                    <ul className="mt-2 space-y-1 text-xs text-slate-300">
                      {result.detected_issues.map((issue) => (
                        <li key={issue} className="flex items-start gap-2">
                          <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-cyan-300" />
                          <span>{issue}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>

              {/* Actionable AI Recommendations */}
              <div className="mt-5">
                <p className="scan-kicker mb-3">
                  <Sparkles className="h-3.5 w-3.5" /> AI ACTION RECOMMENDATIONS
                </p>
                <div className="space-y-2.5">
                  {(result.recommendations || []).map((rec, idx) => (
                    <div
                      key={`${rec.code}-${idx}`}
                      className={`rounded-xl border p-3.5 ${PRIORITY_STYLES[rec.priority] || PRIORITY_STYLES.low}`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-bold text-sm">{rec.title}</span>
                        <span className="rounded-full bg-white/10 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider">
                          {rec.priority}
                        </span>
                      </div>
                      {rec.gujarati_hint && (
                        <p className="mt-1 text-xs font-medium opacity-95">{rec.gujarati_hint}</p>
                      )}
                      <p className="mt-1 text-xs opacity-80">{rec.detail}</p>
                    </div>
                  ))}
                </div>
              </div>
            </section>
          </div>

          {/* Authenticated Scan History */}
          {isAuthenticated && recentScans.length > 0 && (
            <section className="scan-glass-card mt-8 p-5 sm:p-6">
              <div className="mb-4 flex items-center gap-2">
                <History className="h-5 w-5 text-emerald-300" />
                <h2 className="text-lg font-bold text-white">Recent Saved Scans</h2>
              </div>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {recentScans.map((s) => (
                  <div
                    key={s.id}
                    className="flex items-center gap-3 rounded-xl border border-white/10 bg-white/5 p-3"
                  >
                    {s.image_url ? (
                      <img
                        src={s.image_url}
                        alt={s.produce_name}
                        className="h-14 w-14 shrink-0 rounded-lg object-cover border border-white/15"
                      />
                    ) : (
                      <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-lg bg-emerald-500/15 text-emerald-300">
                        <ScanLine className="h-6 w-6" />
                      </div>
                    )}
                    <div className="min-w-0 flex-1 text-xs">
                      <div className="truncate font-bold text-white">{s.produce_name}</div>
                      <div className="mt-0.5 text-emerald-300 font-semibold">
                        {Math.round(s.freshness_score)}% • {s.grade}
                      </div>
                      <div className="mt-0.5 truncate text-slate-400">
                        {s.batch_code ? (
                          <Link
                            to={`/track/${encodeURIComponent(s.batch_code)}`}
                            className="text-cyan-300 hover:underline"
                          >
                            {s.batch_code}
                          </Link>
                        ) : (
                          new Date(s.created_at).toLocaleString()
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      </main>
      <PublicFooter />

      {cameraOpen && (
        <div className="scan-camera-modal" role="dialog" aria-modal="true" aria-label="Live produce camera">
          <div className="scan-camera-dialog">
            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="scan-kicker">
                  <Camera className="h-4 w-4" /> LIVE CAMERA
                </p>
                <h2 className="mt-1 text-xl font-bold text-white">Capture produce photo for AI analysis</h2>
              </div>
              <button
                type="button"
                onClick={closeCamera}
                className="rounded-full p-2 text-slate-300 hover:bg-white/10 hover:text-white"
                aria-label="Close camera"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="scan-video-frame mt-5">
              <video ref={videoRef} autoPlay playsInline muted />
            </div>
            <div className="mt-5 flex justify-center gap-3">
              <button type="button" onClick={closeCamera} className="scan-camera-button">
                Cancel
              </button>
              <button type="button" onClick={capturePhoto} className="scan-primary-button">
                <Camera className="h-4 w-4" /> Capture &amp; Analyze
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
