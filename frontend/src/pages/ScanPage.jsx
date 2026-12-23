import React, { useEffect, useRef, useState } from 'react';
import { Camera, FileImage, ScanLine, Sparkles, Upload, X } from 'lucide-react';
import PublicHeader from '../components/PublicHeader';
import PublicFooter from '../components/PublicFooter';
import SeoHead from '../components/SeoHead';

const DEMO_SAMPLES = [
  { name: 'Honeycrisp Apple', grade: 'Grade A', freshness: 94, shelfLife: 8, brix: '14.2°', defect: 'Minor stem blemish', color: 'from-red-400 to-orange-200', emoji: '🍎' },
  { name: 'Cavendish Banana', grade: 'Grade A-', freshness: 78, shelfLife: 5, brix: '18.6°', defect: 'Early surface spotting', color: 'from-yellow-300 to-amber-500', emoji: '🍌' },
  { name: 'California Strawberries', grade: 'Grade A', freshness: 96, shelfLife: 6, brix: '9.8°', defect: 'No visible defects', color: 'from-red-500 to-pink-300', emoji: '🍓' },
  { name: 'Hass Avocado', grade: 'Grade B+', freshness: 88, shelfLife: 4, brix: '1.4°', defect: 'Ripeness variation', color: 'from-emerald-800 to-lime-400', emoji: '🥑' },
  { name: 'Heirloom Tomato', grade: 'Grade B', freshness: 68, shelfLife: 2, brix: '5.6°', defect: 'Soft spot detected', color: 'from-red-600 to-yellow-300', emoji: '🍅' },
];

export default function ScanPage() {
  const inputRef = useRef(null);
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const [preview, setPreview] = useState('');
  const [fileName, setFileName] = useState('');
  const [selected, setSelected] = useState(DEMO_SAMPLES[0]);
  const [scanning, setScanning] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [cameraError, setCameraError] = useState('');

  useEffect(() => () => {
    if (preview) URL.revokeObjectURL(preview);
    streamRef.current?.getTracks().forEach((track) => track.stop());
  }, [preview]);

  const openCamera = async () => {
    setCameraError('');
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError('Live camera is not supported in this browser. Please upload an image instead.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false });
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
    canvas.toBlob((blob) => {
      if (!blob) return;
      const nextPreview = URL.createObjectURL(blob);
      if (preview) URL.revokeObjectURL(preview);
      setFileName('Live camera capture');
      runScan({ ...selected, name: 'Live camera produce capture', grade: 'AI review ready' }, nextPreview);
      closeCamera();
    }, 'image/jpeg', .92);
  };

  const runScan = (sample, nextPreview = '') => {
    setSelected(sample);
    setPreview(nextPreview);
    setScanning(true);
    window.setTimeout(() => setScanning(false), 900);
  };

  const handleFile = (file) => {
    if (!file || !file.type.startsWith('image/')) return;
    const nextPreview = URL.createObjectURL(file);
    if (preview) URL.revokeObjectURL(preview);
    setFileName(file.name);
    runScan({ ...DEMO_SAMPLES[0], name: file.name.replace(/\.[^/.]+$/, ''), grade: 'AI review ready' }, nextPreview);
  };

  const handleDrop = (event) => {
    event.preventDefault();
    setDragging(false);
    handleFile(event.dataTransfer.files?.[0]);
  };

  return (
    <div className="min-h-screen bg-slate-950 text-white">
      <SeoHead title="AI Produce Scanner" description="Upload a produce image to estimate freshness, shelf life, defects, and rescue value with FreshFlow AI quality assessment." />
      <PublicHeader />

      <main className="scan-page-bg px-4 pb-20 pt-28 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-7xl">
          <div className="mb-10 flex flex-wrap items-end justify-between gap-5">
            <div>
              <p className="scan-kicker"><Sparkles className="h-4 w-4" /> MODULE 02 · COMPUTER VISION DIAGNOSTIC</p>
              <h1 className="mt-3 text-4xl font-extrabold tracking-tight text-white sm:text-5xl">AI Camera Scanner &amp; Quality Assessment</h1>
              <p className="mt-4 max-w-2xl text-base leading-relaxed text-slate-300">Turn a produce photo into an actionable freshness report—so good food moves faster and less food goes to waste.</p>
            </div>
            <a href="#scan-upload" className="scan-outline-button">Start a scan <ScanLine className="h-4 w-4" /></a>
          </div>

          <div className="grid gap-6 lg:grid-cols-[1.05fr_.95fr]">
            <section id="scan-upload" className="scan-glass-card p-5 sm:p-7">
              <div
                className={`scan-dropzone ${dragging ? 'scan-dropzone-active' : ''}`}
                onDragOver={(event) => { event.preventDefault(); setDragging(true); }}
                onDragLeave={() => setDragging(false)}
                onDrop={handleDrop}
                onClick={() => inputRef.current?.click()}
              >
                {preview ? (
                  <div className="relative overflow-hidden rounded-2xl">
                    <img src={preview} alt="Selected produce" className="h-64 w-full object-cover" />
                    <button type="button" onClick={(event) => { event.stopPropagation(); setPreview(''); setFileName(''); }} className="absolute right-3 top-3 rounded-full bg-slate-950/70 p-2 text-white hover:bg-red-500" aria-label="Remove image"><X className="h-4 w-4" /></button>
                    <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-slate-950/90 to-transparent p-4 pt-12 text-left text-sm text-white">{fileName || 'Produce sample'}</div>
                  </div>
                ) : (
                  <>
                    <div className="scan-upload-icon"><Upload className="h-7 w-7" /></div>
                    <h2 className="mt-4 text-xl font-bold text-white">Drag &amp; Drop Produce Image</h2>
                    <p className="mt-2 text-sm text-slate-400">Supports PNG, JPG, WEBP up to 25MB · High-resolution macro photos recommended</p>
                    <button type="button" className="mt-5 scan-primary-button"><FileImage className="h-4 w-4" /> Browse Local Files</button>
                    <p className="mt-4 text-xs uppercase tracking-[.25em] text-slate-500">or</p>
                    <button type="button" onClick={(event) => { event.stopPropagation(); openCamera(); }} className="mt-3 scan-camera-button"><Camera className="h-4 w-4" /> Launch Live Camera</button>
                    {cameraError && <p className="mt-3 text-xs text-rose-300">{cameraError}</p>}
                  </>
                )}
                <input ref={inputRef} type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={(event) => handleFile(event.target.files?.[0])} />
              </div>

              <div className="mt-7">
                <div className="flex items-center justify-between gap-3">
                  <div><p className="scan-kicker">QUICK DEMO SAMPLES</p><h3 className="mt-1 text-lg font-bold text-white">Click to instant scan</h3></div>
                  <span className="rounded-full bg-emerald-400/10 px-3 py-1 text-xs font-semibold text-emerald-300">5 high-res presets</span>
                </div>
                <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-5">
                  {DEMO_SAMPLES.map((sample) => (
                    <button key={sample.name} type="button" onClick={() => runScan(sample)} className={`scan-sample-card ${selected.name === sample.name ? 'scan-sample-selected' : ''}`}>
                      <span className={`scan-sample-art bg-gradient-to-br ${sample.color}`}>{sample.emoji}</span>
                      <span className="mt-2 line-clamp-2 text-left text-xs font-semibold text-slate-200">{sample.name}</span>
                      <span className="mt-1 text-left text-[11px] text-emerald-300">{sample.freshness}% fresh</span>
                    </button>
                  ))}
                </div>
              </div>
            </section>

            <section className="scan-glass-card p-5 sm:p-7">
              <div className="flex items-center justify-between border-b border-white/10 pb-4">
                <div><p className="scan-kicker"><Sparkles className="h-4 w-4" /> VISION TRANSFORMER ACTIVE</p><p className="mt-1 text-sm text-slate-400">FreshFlow ML Engine v4.2</p></div>
                <span className="scan-live-dot">LIVE</span>
              </div>
              <div className="scan-preview-panel mt-5">
                {scanning && <div className="scan-line-animation" />}
                <div className="scan-crosshair"><ScanLine className="h-12 w-12" /></div>
                <p className="text-xs uppercase tracking-[.25em] text-cyan-300">{scanning ? 'Analysing produce...' : 'Analysis complete'}</p>
                <p className="mt-2 text-lg font-bold text-white">{selected.name}</p>
                <div className="mt-5 grid grid-cols-2 gap-3 text-left">
                  <div className="scan-metric"><span>Spectral Density</span><strong>98.4%</strong></div>
                  <div className="scan-metric"><span>Stem Attachment</span><strong>94.1%</strong></div>
                </div>
              </div>

              <div className="mt-6 rounded-2xl border border-emerald-300/20 bg-emerald-400/5 p-5">
                <p className="scan-kicker">AI QUALITY VERIFICATION REPORT</p>
                <div className="mt-3 flex items-center justify-between gap-4"><div><h2 className="text-2xl font-extrabold text-white">{selected.grade}</h2><p className="text-sm text-slate-400">{selected.name}</p></div><div className="scan-score"><span>{selected.freshness}</span><small>%</small></div></div>
                <p className="mt-1 text-xs font-semibold uppercase tracking-wider text-emerald-300">Freshness Index</p>
                <div className="mt-5 grid grid-cols-2 gap-4 text-sm"><div><span className="text-slate-400">AI confidence</span><strong className="mt-1 block text-white">99.4%</strong></div><div><span className="text-slate-400">Shelf life remaining</span><strong className="mt-1 block text-white">{selected.shelfLife} days</strong></div><div><span className="text-slate-400">Brix index</span><strong className="mt-1 block text-white">{selected.brix}</strong></div><div><span className="text-slate-400">Carbon offset</span><strong className="mt-1 block text-emerald-300">1,125 kg CO₂</strong></div></div>
                <div className="mt-5 border-t border-white/10 pt-4 text-sm"><p className="text-slate-400">Surface defect classification:</p><p className="mt-1 font-semibold text-white">{selected.defect}</p><p className="mt-3 text-slate-400">Recommended discount:</p><p className="mt-1 font-semibold text-emerald-300">0% off MSRP</p></div>
              </div>
            </section>
          </div>
        </div>
      </main>
      <PublicFooter />

      {cameraOpen && (
        <div className="scan-camera-modal" role="dialog" aria-modal="true" aria-label="Live produce camera">
          <div className="scan-camera-dialog">
            <div className="flex items-center justify-between gap-4">
              <div><p className="scan-kicker"><Camera className="h-4 w-4" /> LIVE CAMERA</p><h2 className="mt-1 text-xl font-bold text-white">Capture produce photo</h2></div>
              <button type="button" onClick={closeCamera} className="rounded-full p-2 text-slate-300 hover:bg-white/10 hover:text-white" aria-label="Close camera"><X className="h-5 w-5" /></button>
            </div>
            <div className="scan-video-frame mt-5"><video ref={videoRef} autoPlay playsInline muted /></div>
            <div className="mt-5 flex justify-center gap-3"><button type="button" onClick={closeCamera} className="scan-camera-button">Cancel</button><button type="button" onClick={capturePhoto} className="scan-primary-button"><Camera className="h-4 w-4" /> Capture Photo</button></div>
          </div>
        </div>
      )}
    </div>
  );
}
