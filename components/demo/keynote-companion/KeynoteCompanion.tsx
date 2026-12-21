import { useEffect, useRef } from 'react';
import { Modality } from "../../../genaiProxy";

import BasicFace from '../basic-face/BasicFace';
import { useLiveAPIContext } from '../../../contexts/LiveAPIContext';
import { createSystemInstructions } from '@/lib/prompts';
import { useAgent, useSinging, useUser } from '@/lib/state';
import { backgroundManager } from '@/lib/background-mode';
import { songToneEngine } from '@/lib/song-tones';

export default function KeynoteCompanion() {
  const { client, connected, setConfig, disconnect, connect, volume } = useLiveAPIContext();
  const faceCanvasRef = useRef<HTMLCanvasElement>(null);
  const wasConnectedRef = useRef(false);
  const user = useUser();
  const { current } = useAgent();
  const {
    isSinging,
    setIsSinging,
    lastSongTitle,
    songTheme,
    activeTone,
    setActiveTone,
    toneEnabled,
    setToneEnabled,
  } = useSinging();

  // Set the configuration for the Live API
  useEffect(() => {
    setConfig({
      responseModalities: [Modality.AUDIO],
      speechConfig: {
        voiceConfig: {
          prebuiltVoiceConfig: { voiceName: current.voice },
        },
      },
      systemInstruction: {
        parts: [
          {
            text: createSystemInstructions(current, user),
          },
        ],
      },
    });
  }, [setConfig, user, current]);

  // Initiate the session when the Live API connection is established
  // Instruct the model to introduce itself with singing and background support
  useEffect(() => {
    const beginSession = async () => {
      if (!connected) return;
      client.send(
        {
          text: `Greet the user warmly, introduce your personality, and let them know you can banter, converse, or sing any song they desire, and that you'll stay right with them even in the background while they multitask!`,
        },
        true
      );
    };
    beginSession();
  }, [client, connected]);

  // Stop backing tone and clear singing state when a live session disconnects
  useEffect(() => {
    if (wasConnectedRef.current && !connected) {
      songToneEngine.stop();
      setActiveTone('none');
      setIsSinging(false);
    }
    wasConnectedRef.current = connected;
  }, [connected, setActiveTone, setIsSinging]);

  // Manage background mode, wake locks, and system media session
  useEffect(() => {
    if (connected) {
      backgroundManager.acquireWakeLock();
      backgroundManager.startAudioKeepAlive();
    } else {
      backgroundManager.releaseWakeLock();
      backgroundManager.stopAudioKeepAlive();
    }

    const state = {
      connected,
      isTalking: volume > 0.05,
      isSinging,
      agentName: current.name,
      agentColor: current.bodyColor,
      onTogglePlay: () => {
        if (connected) disconnect();
        else connect();
      },
    };

    backgroundManager.updateMediaSession(state);
    backgroundManager.updateTitle(state);

    return () => {
      backgroundManager.releaseWakeLock();
      backgroundManager.stopAudioKeepAlive();
    };
  }, [connected, volume, isSinging, current.name, current.bodyColor, disconnect, connect]);

  const handleToggleTone = () => {
    const next = !toneEnabled;
    setToneEnabled(next);
    if (!next) {
      songToneEngine.stop();
    } else if (activeTone !== 'none') {
      songToneEngine.start(activeTone);
    }
  };

  const handleStopSinging = () => {
    songToneEngine.stop();
    setActiveTone('none');
    setIsSinging(false);
  };

  return (
    <div className="keynote-companion">
      {isSinging && (
        <div className={`singing-badge ${songTheme === 'winter' ? 'winter' : ''}`}>
          <span className="icon">{songTheme === 'winter' ? 'ac_unit' : 'music_note'}</span>
          <span className="singing-badge-text">
            Singing {lastSongTitle ? `• ${lastSongTitle}` : ''}
          </span>
          {activeTone !== 'none' && (
            <button
              type="button"
              className="badge-action-btn"
              onClick={handleToggleTone}
              title={toneEnabled ? 'Mute backing tone' : 'Unmute backing tone'}
              aria-label={toneEnabled ? 'Mute backing tone' : 'Unmute backing tone'}
            >
              <span className="icon">{toneEnabled ? 'volume_up' : 'volume_off'}</span>
            </button>
          )}
          <button
            type="button"
            className="badge-action-btn"
            onClick={handleStopSinging}
            title="Stop singing mode and backing tone"
            aria-label="Stop singing mode"
          >
            <span className="icon">close</span>
          </button>
        </div>
      )}
      <BasicFace canvasRef={faceCanvasRef} color={current.bodyColor} />
    </div>
  );
}
