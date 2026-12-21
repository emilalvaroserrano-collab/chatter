/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface BackgroundSessionState {
  connected: boolean;
  isTalking: boolean;
  isSinging: boolean;
  agentName: string;
  agentColor: string;
  onTogglePlay?: () => void;
  onToggleMute?: () => void;
}

class BackgroundManager {
  private wakeLockSentinel: any = null;
  private originalTitle: string = 'Remix ChatterBots';
  private keepAliveElement: HTMLAudioElement | null = null;
  private pipWindow: any = null;

  constructor() {
    if (typeof document !== 'undefined') {
      this.originalTitle = document.title || 'Remix ChatterBots';
    }
  }

  /**
   * Request screen/CPU wake lock while actively streaming
   */
  async acquireWakeLock() {
    if (typeof navigator !== 'undefined' && 'wakeLock' in navigator) {
      try {
        if (!this.wakeLockSentinel) {
          this.wakeLockSentinel = await (navigator as any).wakeLock.request('screen');
          this.wakeLockSentinel.addEventListener('release', () => {
            this.wakeLockSentinel = null;
          });
        }
      } catch (err) {
        // Silently continue if wakeLock is denied or not supported
      }
    }
  }

  /**
   * Release wake lock when session finishes
   */
  releaseWakeLock() {
    if (this.wakeLockSentinel) {
      this.wakeLockSentinel.release().catch(() => {});
      this.wakeLockSentinel = null;
    }
  }

  /**
   * Start silent audio playback to register as an active background media session
   */
  startAudioKeepAlive() {
    if (typeof window === 'undefined') return;
    try {
      if (!this.keepAliveElement) {
        const audio = new Audio();
        // 1-second tiny silent WAV data URI
        audio.src =
          'data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA';
        audio.loop = true;
        audio.autoplay = true;
        (audio as any).playsInline = true;
        audio.volume = 0.001;
        this.keepAliveElement = audio;
      }
      this.keepAliveElement.play().catch(() => {});
    } catch (e) {
      // Ignore
    }
  }

  stopAudioKeepAlive() {
    if (this.keepAliveElement) {
      this.keepAliveElement.pause();
    }
  }

  /**
   * Sync MediaSession with operating system lockscreen, taskbar, and notification shade
   */
  updateMediaSession(state: BackgroundSessionState) {
    if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;

    if (state.connected) {
      const modeText = state.isSinging
        ? '🎵 Singing a song'
        : state.isTalking
        ? '🎙️ Speaking'
        : '🟢 Listening in Background';

      navigator.mediaSession.metadata = new (window as any).MediaMetadata({
        title: `${state.agentName || 'ChatterBot'} (${modeText})`,
        artist: 'Remix ChatterBots Live API',
        album: 'Gemini Voice & Singing Companion',
        artwork: [
          {
            src: 'https://fonts.gstatic.com/s/i/short-term/release/googlesymbols/music_note/default/48px.png',
            sizes: '48x48',
            type: 'image/png',
          },
          {
            src: 'https://fonts.gstatic.com/s/i/short-term/release/googlesymbols/smart_toy/default/96px.png',
            sizes: '96x96',
            type: 'image/png',
          },
        ],
      });

      navigator.mediaSession.playbackState = state.connected ? 'playing' : 'paused';

      try {
        navigator.mediaSession.setActionHandler('play', () => {
          if (state.onTogglePlay) state.onTogglePlay();
        });
        navigator.mediaSession.setActionHandler('pause', () => {
          if (state.onTogglePlay) state.onTogglePlay();
        });
        navigator.mediaSession.setActionHandler('stop', () => {
          if (state.onTogglePlay) state.onTogglePlay();
        });
      } catch (e) {
        // Not all browsers support all action handlers
      }
    } else {
      navigator.mediaSession.playbackState = 'none';
    }
  }

  /**
   * Update document title to reflect background state
   */
  updateTitle(state: BackgroundSessionState) {
    if (typeof document === 'undefined') return;

    if (!state.connected) {
      document.title = this.originalTitle;
      return;
    }

    if (state.isSinging) {
      document.title = `🎵 [Singing] ${state.agentName} | ChatterBots`;
    } else if (state.isTalking) {
      document.title = `🎙️ [Talking] ${state.agentName} | ChatterBots`;
    } else {
      document.title = `🟢 [Background Active] ${state.agentName} | ChatterBots`;
    }
  }

  /**
   * Check if Picture-in-Picture is supported
   */
  isPipSupported(): boolean {
    if (typeof window === 'undefined') return false;
    return Boolean(
      (window as any).documentPictureInPicture ||
      document.pictureInPictureEnabled ||
      HTMLVideoElement.prototype.requestPictureInPicture
    );
  }

  /**
   * Launch Picture-in-Picture for floating background use
   */
  async requestPictureInPicture(canvas: HTMLCanvasElement | null): Promise<boolean> {
    if (typeof window === 'undefined') return false;

    // 1. Try Document Picture-in-Picture (Standard modern Chrome / Edge)
    const docPip = (window as any).documentPictureInPicture;
    if (docPip && typeof docPip.requestWindow === 'function') {
      try {
        if (this.pipWindow) {
          this.pipWindow.close();
          this.pipWindow = null;
          return false;
        }

        const pipWin = await docPip.requestWindow({
          width: 320,
          height: 380,
        });
        this.pipWindow = pipWin;

        // Copy styles
        [...document.styleSheets].forEach(styleSheet => {
          try {
            const cssRules = [...styleSheet.cssRules]
              .map(rule => rule.cssText)
              .join('');
            const style = pipWin.document.createElement('style');
            style.textContent = cssRules;
            pipWin.document.head.appendChild(style);
          } catch (e) {
            const link = pipWin.document.createElement('link');
            if (styleSheet.href) {
              link.rel = 'stylesheet';
              link.href = styleSheet.href;
              pipWin.document.head.appendChild(link);
            }
          }
        });

        // Set PiP container
        pipWin.document.body.style.margin = '0';
        pipWin.document.body.style.backgroundColor = '#101214';
        pipWin.document.body.style.display = 'flex';
        pipWin.document.body.style.flexDirection = 'column';
        pipWin.document.body.style.alignItems = 'center';
        pipWin.document.body.style.justifyContent = 'center';
        pipWin.document.body.style.height = '100vh';
        pipWin.document.body.style.overflow = 'hidden';

        const pipContent = document.createElement('div');
        pipContent.id = 'pip-portal-target';
        pipContent.style.display = 'flex';
        pipContent.style.flexDirection = 'column';
        pipContent.style.alignItems = 'center';
        pipContent.style.justifyContent = 'center';
        pipWin.document.body.appendChild(pipContent);

        pipWin.addEventListener('pagehide', () => {
          this.pipWindow = null;
        });

        return true;
      } catch (err) {
        console.warn('Document Picture-in-Picture failed, trying canvas PiP:', err);
      }
    }

    // 2. Fallback: Canvas stream Picture-in-Picture
    if (canvas && typeof (canvas as any).captureStream === 'function') {
      try {
        const stream = (canvas as any).captureStream(30);
        const video = document.createElement('video');
        video.muted = true;
        video.srcObject = stream;
        video.playsInline = true;
        await video.play();
        if (document.pictureInPictureElement) {
          await document.exitPictureInPicture();
          return false;
        } else if (video.requestPictureInPicture) {
          await video.requestPictureInPicture();
          return true;
        }
      } catch (e) {
        console.error('Canvas PiP error:', e);
      }
    }

    return false;
  }

  getPipWindow() {
    return this.pipWindow;
  }
}

export const backgroundManager = new BackgroundManager();
