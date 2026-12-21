/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
*/
/**
 * Copyright 2024 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *     http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */

import cn from 'classnames';

import { memo, ReactNode, useEffect, useRef, useState } from 'react';
import { AudioRecorder } from '../../../lib/audio-recorder';

import { useLiveAPIContext } from '../../../contexts/LiveAPIContext';
import { useSinging, useUI } from '@/lib/state';
import SingTray from '@/components/SingTray';
import { backgroundManager } from '@/lib/background-mode';

export type ControlTrayProps = {
  children?: ReactNode;
};

function ControlTray({ children }: ControlTrayProps) {
  const [audioRecorder] = useState(() => new AudioRecorder());
  const [muted, setMuted] = useState(false);
  const connectButtonRef = useRef<HTMLButtonElement>(null);

  const { showAgentEdit, showUserConfig, backgroundModeActive, setBackgroundModeActive, isPipActive, setIsPipActive } = useUI();
  const { showSingTray, setShowSingTray, isSinging } = useSinging();
  const { client, connected, connect, disconnect } = useLiveAPIContext();

  // Stop the current agent if the user is editing the agent or user config
  useEffect(() => {
    if (showAgentEdit || showUserConfig) {
      if (connected) disconnect();
    }
  }, [showUserConfig, showAgentEdit, connected, disconnect]);

  useEffect(() => {
    if (!connected && connectButtonRef.current) {
      connectButtonRef.current.focus();
    }
  }, [connected]);

  useEffect(() => {
    const onData = (base64: string) => {
      client.sendRealtimeInput([
        {
          mimeType: 'audio/pcm;rate=16000',
          data: base64,
        },
      ]);
    };
    if (connected && !muted && audioRecorder) {
      audioRecorder.on('data', onData).start();
    } else {
      audioRecorder.stop();
    }
    return () => {
      audioRecorder.off('data', onData);
    };
  }, [connected, client, muted, audioRecorder]);

  const togglePip = async () => {
    const canvas = document.querySelector('canvas.basic-face') as HTMLCanvasElement;
    const success = await backgroundManager.requestPictureInPicture(canvas);
    setIsPipActive(success);
  };

  return (
    <>
      {showSingTray && <SingTray onClose={() => setShowSingTray(false)} />}

      <section className="control-tray">
        <div className="background-status-indicator" title="Audio continues playing and listening when switching tabs or minimizing the window">
          <span className="bg-dot"></span>
          <span className="bg-text">Background Mode Active</span>
        </div>

        <nav className={cn('actions-nav', { disabled: !connected })}>
          <button
            className={cn('action-button mic-button')}
            onClick={() => setMuted(!muted)}
            title={muted ? 'Unmute microphone' : 'Mute microphone'}
          >
            {!muted ? (
              <span className="material-symbols-outlined filled">mic</span>
            ) : (
              <span className="material-symbols-outlined filled">mic_off</span>
            )}
          </button>

          <button
            className={cn('action-button sing-button', { active: isSinging || showSingTray })}
            onClick={() => setShowSingTray(!showSingTray)}
            title="Make agent sing a song!"
          >
            <span className="material-symbols-outlined filled">music_note</span>
            <span className="btn-label">Sing!</span>
          </button>

          {backgroundManager.isPipSupported() && (
            <button
              className={cn('action-button pip-button', { active: isPipActive })}
              onClick={togglePip}
              title="Pop out in Picture-in-Picture window for background multitasking"
            >
              <span className="material-symbols-outlined filled">picture_in_picture_alt</span>
            </button>
          )}

          {children}
        </nav>

        <div className={cn('connection-container', { connected })}>
          <div className="connection-button-container">
            <button
              ref={connectButtonRef}
              className={cn('action-button connect-toggle', { connected })}
              onClick={connected ? disconnect : connect}
              title={connected ? 'Pause session' : 'Start live session'}
            >
              <span className="material-symbols-outlined filled">
                {connected ? 'pause' : 'play_arrow'}
              </span>
            </button>
          </div>
          <span className="text-indicator">
            {connected ? (isSinging ? 'Singing' : 'Streaming') : 'Connect'}
          </span>
        </div>
      </section>
    </>
  );
}

export default memo(ControlTray);

