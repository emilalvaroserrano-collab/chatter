/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
import { useState } from 'react';
import { useLiveAPIContext } from '@/contexts/LiveAPIContext';
import { useAgent, useSinging } from '@/lib/state';
import { songToneEngine, SongToneId } from '@/lib/song-tones';

const FEATURED_SONGS: Array<{
  icon: string;
  badge: string;
  label: string;
  subtitle: string;
  toneId: SongToneId;
  toneLabel: string;
  prompt: string;
}> = [
  {
    icon: 'ac_unit',
    badge: '☃️ Fan Favorite',
    label: 'Do You Want to Build a Snowman?',
    subtitle: 'Music-box waltz tone • playful knocks & sweet innocence',
    toneId: 'snowman',
    toneLabel: 'Music-box waltz (E♭ major)',
    prompt:
      'Sing "Do You Want to Build a Snowman?" in a bright, youthful, sweet light Broadway head-voice with music-box innocence! Use a bouncy 3/4 waltz lilt (Eb major feel, ~110 BPM): start playful and eager with crisp rhythmic knocks ("Knock, knock, knock... Do you want to build a snowmaaaan? Come on, let\'s go and playyyy! I never see you anymore, come out the door, it\'s like you\'ve gone awayyyy!"), soften to wistful and tender ("We used to be best buddies, and now we\'re not... I wish you would tell me whyyyy!"), and end delicate and hushed ("Do you want to build a snowman? It doesn\'t have to be a snowman... Okay, bye~")!',
  },
  {
    icon: 'auto_awesome',
    badge: '❄️ Epic Power Ballad',
    label: 'Let It Go',
    subtitle: 'Icy piano ballad tone • hushed verse to soaring belt',
    toneId: 'let-it-go',
    toneLabel: 'Icy piano ballad (F min → A♭ maj)',
    prompt:
      'Perform "Let It Go" as a theatrical Broadway power ballad (F minor verse opening into a soaring Ab major chorus, ~136 BPM)! Start hushed, intimate, and slightly breathy in a lower chest tone ("The snow glows white on the mountain tonight, not a footprint to be seen... A kingdom of isolation, and it looks like I\'m the queen..."), build dramatic tension and chest resonance ("The wind is howling like this swirling storm inside... Couldn\'t keep it in, heaven knows I tried!"), then explode into a towering, resonant, full-throated belt with bright vibrato and soaring sustained notes ("Let it goooo, let it goooo! Can\'t hold it back anymooore! Let it goooo, let it goooo! Turn away and slam the doooor! Here I stand, and here I\'ll stayyyy! Let the storm rage onnnn~"), finishing with cool, defiant confidence ("The cold never bothered me anyway!")!',
  },
];

const SONG_PRESETS = [
  {
    icon: 'music_note',
    label: 'Original Song',
    prompt: 'Burst into an original, melodious song with catchy rhyming verses, soaring chorus hooks, and lively rhythm!',
  },
  {
    icon: 'cake',
    label: 'Happy Birthday',
    prompt: 'Sing a joyful, personalized Happy Birthday song with big melodic vibrato, celebratory energy, and vocal flair!',
  },
  {
    icon: 'nightlight',
    label: 'Gentle Lullaby',
    prompt: 'Sing a warm, gentle, and soothing lullaby with soft, calming melodies to help relax and unwind.',
  },
  {
    icon: 'queue_music',
    label: 'Jazz & Scat',
    prompt: 'Improvise a swinging jazz melody with scatting vocalizations (shoo-bee-doo-wop!), bluesy riffs, and rhythmic soul!',
  },
  {
    icon: 'theater_comedy',
    label: 'Grand Opera',
    prompt: 'Belt out a dramatic, operatic aria with soaring high notes, grand theatrical vibrato, and Italian bravura!',
  },
  {
    icon: 'electric_bolt',
    label: 'Rock & Roll',
    prompt: 'Sing an electrifying rock anthem with driving rhythm, vocal guitar solos, and raw stadium rock energy!',
  },
];

export default function SingTray({ onClose }: { onClose: () => void }) {
  const { client, connected, connect } = useLiveAPIContext();
  const { current } = useAgent();
  const {
    isSinging,
    setIsSinging,
    setLastSongTitle,
    setSongTheme,
    activeTone,
    setActiveTone,
    toneEnabled,
    setToneEnabled,
  } = useSinging();
  const [customTopic, setCustomTopic] = useState('');

  const handleClose = () => {
    if (!isSinging && songToneEngine.getActiveTone() !== 'none') {
      songToneEngine.stop();
      setActiveTone('none');
    }
    onClose();
  };

  const triggerSong = async (
    prompt: string,
    title: string,
    theme: 'standard' | 'winter' = 'standard',
    tone: SongToneId = 'none'
  ) => {
    setIsSinging(true);
    setLastSongTitle(title);
    setSongTheme(theme);
    setActiveTone(tone);

    if (tone !== 'none' && toneEnabled) {
      songToneEngine.start(tone);
    } else {
      songToneEngine.stop();
    }

    onClose();

    if (!connected) {
      await connect();
    }

    client.send(
      {
        text: `[SINGING PERFORMANCE]: As ${current.name}, ${prompt} Sing out loud with real melodic cadence, rhythm, vocal tone, and musical phrasing!`,
      },
      true
    );
  };

  const toggleTonePreview = (e: React.MouseEvent, toneId: SongToneId) => {
    e.stopPropagation();
    if (activeTone === toneId && songToneEngine.getActiveTone() === toneId) {
      songToneEngine.stop();
      setActiveTone('none');
    } else {
      setToneEnabled(true);
      setActiveTone(toneId);
      songToneEngine.start(toneId);
    }
  };

  const toggleToneEnabled = () => {
    const next = !toneEnabled;
    setToneEnabled(next);
    if (!next) {
      songToneEngine.stop();
    } else if (activeTone !== 'none') {
      songToneEngine.start(activeTone);
    }
  };

  const handleCustomSong = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customTopic.trim()) return;
    const title = customTopic.trim();
    const isLetItGo = /let it go|elsa|ice queen|storm/i.test(title);
    const isSnowman = /snowman|olaf|frosty|build a snow/i.test(title);
    const isWinter = isLetItGo || isSnowman || /snow|winter|frost|cold|ice|frozen/i.test(title);
    const tone: SongToneId = isLetItGo ? 'let-it-go' : isSnowman ? 'snowman' : 'none';
    triggerSong(
      `compose and sing an original, catchy song about "${title}". Make it fun, rhythmic, and memorable with melodic hooks!`,
      `Song about "${title}"`,
      isWinter ? 'winter' : 'standard',
      tone
    );
  };

  return (
    <div className="sing-tray-overlay" onClick={handleClose}>
      <div className="sing-tray-modal" onClick={e => e.stopPropagation()}>
        <div className="sing-tray-header">
          <div className="sing-tray-title">
            <span className="icon">mic</span>
            <h2>Ask {current.name} to Sing!</h2>
          </div>
          <button className="icon-btn close-btn" onClick={handleClose} aria-label="Close singing menu">
            <span className="icon">close</span>
          </button>
        </div>

        <p className="sing-tray-subtitle">
          Choose a showstopper song with its signature backing tone or pick a musical genre — {current.name} will sing out loud!
        </p>

        {/* Featured Winter Hits */}
        <div className="featured-section">
          <div className="featured-section-top">
            <div className="featured-section-header">
              <span className="icon">ac_unit</span>
              <h3>Featured Winter Hits</h3>
            </div>
            <button
              type="button"
              className={`tone-toggle-pill ${toneEnabled ? 'enabled' : ''}`}
              onClick={toggleToneEnabled}
              title="Toggle musical backing tone during winter songs"
            >
              <span className="icon">{toneEnabled ? 'volume_up' : 'volume_off'}</span>
              <span>Tone {toneEnabled ? 'On' : 'Off'}</span>
            </button>
          </div>

          <div className="featured-songs-grid">
            {FEATURED_SONGS.map(song => {
              const isPreviewing = activeTone === song.toneId && songToneEngine.getActiveTone() === song.toneId;
              return (
                <div
                  key={song.label}
                  className="featured-song-card"
                  role="button"
                  tabIndex={0}
                  onClick={() => triggerSong(song.prompt, song.label, 'winter', song.toneId)}
                  onKeyDown={e => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      triggerSong(song.prompt, song.label, 'winter', song.toneId);
                    }
                  }}
                >
                  <div className="featured-card-top">
                    <span className="featured-badge">{song.badge}</span>
                    <span className="icon featured-icon">{song.icon}</span>
                  </div>
                  <div className="featured-card-info">
                    <h4 className="featured-title">{song.label}</h4>
                    <p className="featured-desc">{song.subtitle}</p>
                  </div>
                  <div className="featured-card-footer">
                    <span className="tone-meta">{song.toneLabel}</span>
                    <button
                      type="button"
                      className={`preview-tone-btn ${isPreviewing ? 'playing' : ''}`}
                      onClick={e => toggleTonePreview(e, song.toneId)}
                      title={isPreviewing ? 'Stop tone preview' : 'Preview backing tone'}
                    >
                      <span className="icon">{isPreviewing ? 'stop' : 'play_arrow'}</span>
                      <span>{isPreviewing ? 'Stop' : 'Tone'}</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Other song genres */}
        <div className="presets-section">
          <h4 className="presets-section-title">More Musical Styles</h4>
          <div className="song-presets-grid">
            {SONG_PRESETS.map(preset => (
              <button
                key={preset.label}
                className="song-preset-card"
                onClick={() => triggerSong(preset.prompt, preset.label, 'standard', 'none')}
              >
                <span className="icon preset-icon">{preset.icon}</span>
                <span className="preset-name">{preset.label}</span>
              </button>
            ))}
          </div>
        </div>

        <form onSubmit={handleCustomSong} className="custom-song-form">
          <label htmlFor="custom-song-input">Or sing about anything you choose:</label>
          <div className="custom-song-input-row">
            <input
              id="custom-song-input"
              type="text"
              placeholder="e.g. building a snowman, sunny morning, drinking hot cocoa..."
              value={customTopic}
              onChange={e => setCustomTopic(e.target.value)}
            />
            <button
              type="submit"
              disabled={!customTopic.trim()}
              className="button primary sing-now-btn"
            >
              <span className="icon">music_note</span> Sing It!
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
