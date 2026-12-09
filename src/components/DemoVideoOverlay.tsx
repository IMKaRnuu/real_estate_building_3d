import React from 'react';
import { DemoProgressState, RecordedDemoResult } from '../three/demoDirector';

interface DemoVideoOverlayProps {
  progress: DemoProgressState | null;
  recordedVideo: RecordedDemoResult | null;
  onTogglePause: () => void;
  onStopAndSave: () => void;
  onCancel: () => void;
  onRecordAgain: () => void;
  onClosePreview: () => void;
}

function formatTime(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}:${String(rem).padStart(2, '0')}`;
}

export const DemoVideoOverlay: React.FC<DemoVideoOverlayProps> = React.memo(({
  progress,
  recordedVideo,
  onTogglePause,
  onStopAndSave,
  onCancel,
  onRecordAgain,
  onClosePreview,
}) => {
  return (
    <>
      {/* Compact Top-Center Demo Director Bar during active recording/playback */}
      {progress && progress.running && (
        <div
          id="demo-director-bar"
          role="region"
          aria-label="Demonstration Tour and Video Recording Controls"
          onPointerDown={(e) => e.stopPropagation()}
        >
          <div className="demo-bar-top">
            <div className="demo-bar-meta">
              <span className="demo-bar-step hud-mono">
                {progress.recording ? 'REC' : 'DEMO'} &middot; {progress.chapterIndex}/{progress.chapterCount}
              </span>
              <span className="demo-bar-title">{progress.chapterTitle}</span>
              <span className="demo-bar-time hud-mono">
                {formatTime(progress.elapsedSec)} / {formatTime(progress.totalSec)}
              </span>
            </div>

            <div className="demo-bar-actions">
              <button
                type="button"
                className="demo-bar-btn"
                onClick={onTogglePause}
              >
                {progress.paused ? 'Resume' : 'Pause'}
              </button>
              {progress.recording && (
                <button
                  type="button"
                  className="demo-bar-btn primary"
                  onClick={onStopAndSave}
                  title="Stop now and export captured demo video"
                >
                  Save Video
                </button>
              )}
              <button
                type="button"
                className="demo-bar-btn"
                onClick={onCancel}
                aria-label="Stop demo tour"
              >
                Stop
              </button>
            </div>
          </div>

          <div className="demo-bar-track" aria-hidden="true">
            <div
              className="demo-bar-fill"
              style={{
                transform: `scaleX(${Math.max(0, Math.min(1, progress.elapsedSec / Math.max(1, progress.totalSec)))})`,
              }}
            />
          </div>
        </div>
      )}

      {/* Sample Video Ready Modal (Watch immediately + Direct Download) */}
      {recordedVideo && (
        <div
          className="demo-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Gajvakra Heights Demonstration Video Ready"
          onPointerDown={(e) => {
            if (e.target === e.currentTarget) onClosePreview();
          }}
        >
          <div id="demo-video-modal">
            <div className="demo-modal-header">
              <div>
                <div className="demo-modal-title">Gajvakra Heights · Sample Demo Video</div>
                <div className="demo-modal-sub">
                  {recordedVideo.durationSec}s HD 16:9 architectural showcase &middot;{' '}
                  {(recordedVideo.blob.size / (1024 * 1024)).toFixed(1)} MB
                </div>
              </div>
              <button
                type="button"
                className="popover-close"
                onClick={onClosePreview}
                aria-label="Close video preview"
              >
                &times;
              </button>
            </div>

            <div className="demo-video-frame">
              <video
                className="demo-video-player"
                src={recordedVideo.url}
                controls
                autoPlay
                loop
                playsInline
              />
            </div>

            <div className="demo-modal-footer">
              <span className="demo-modal-note">
                Includes exterior orbit, G–12 floor cutaways, Flat 1001 isometric measurements &amp; 5&apos;6&quot; walkthrough with mini-map.
              </span>
              <div className="demo-modal-btns">
                <button
                  type="button"
                  className="demo-bar-btn"
                  onClick={onRecordAgain}
                >
                  Record Again
                </button>
                <a
                  className="demo-download-btn"
                  href={recordedVideo.url}
                  download={recordedVideo.filename}
                >
                  Download Video
                </a>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
});
