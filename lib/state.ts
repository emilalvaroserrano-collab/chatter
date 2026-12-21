/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
*/
import { create } from 'zustand';
import {
  Agent,
  Melody,
  Crystal,
  Frosty,
  Paul,
  Charlotte,
  Shane,
  Penny,
  Octavius,
  Cadence,
  Rocky,
} from './presets/agents';

/**
 * User
 */
export type User = {
  name?: string;
  info?: string;
};

export const useUser = create<
  {
    setName: (name: string) => void;
    setInfo: (info: string) => void;
  } & User
>(set => ({
  name: '',
  info: '',
  setName: name => set({ name }),
  setInfo: info => set({ info }),
}));

/**
 * Agents
 */
function getAgentById(id: string) {
  const { availablePersonal, availablePresets } = useAgent.getState();
  return (
    availablePersonal.find(agent => agent.id === id) ||
    availablePresets.find(agent => agent.id === id)
  );
}

export const useAgent = create<{
  current: Agent;
  availablePresets: Agent[];
  availablePersonal: Agent[];
  setCurrent: (agent: Agent | string) => void;
  addAgent: (agent: Agent) => void;
  update: (agentId: string, adjustments: Partial<Agent>) => void;
}>(set => ({
  current: Melody,
  availablePresets: [Melody, Crystal, Frosty, Paul, Charlotte, Shane, Penny, Octavius, Cadence, Rocky],
  availablePersonal: [],

  addAgent: (agent: Agent) => {
    set(state => ({
      availablePersonal: [...state.availablePersonal, agent],
      current: agent,
    }));
  },
  setCurrent: (agent: Agent | string) =>
    set({ current: typeof agent === 'string' ? getAgentById(agent) : agent }),
  update: (agentId: string, adjustments: Partial<Agent>) => {
    let agent = getAgentById(agentId);
    if (!agent) return;
    const updatedAgent = { ...agent, ...adjustments };
    set(state => ({
      availablePresets: state.availablePresets.map(a =>
        a.id === agentId ? updatedAgent : a
      ),
      availablePersonal: state.availablePersonal.map(a =>
        a.id === agentId ? updatedAgent : a
      ),
      current: state.current.id === agentId ? updatedAgent : state.current,
    }));
  },
}));

export type SongToneId = 'none' | 'snowman' | 'let-it-go';

/**
 * Singing State
 */
export const useSinging = create<{
  isSinging: boolean;
  setIsSinging: (isSinging: boolean) => void;
  showSingTray: boolean;
  setShowSingTray: (show: boolean) => void;
  lastSongTitle: string;
  setLastSongTitle: (title: string) => void;
  songTheme: 'standard' | 'winter';
  setSongTheme: (theme: 'standard' | 'winter') => void;
  activeTone: SongToneId;
  setActiveTone: (tone: SongToneId) => void;
  toneEnabled: boolean;
  setToneEnabled: (enabled: boolean) => void;
}>(set => ({
  isSinging: false,
  setIsSinging: isSinging => set({ isSinging }),
  showSingTray: false,
  setShowSingTray: show => set({ showSingTray: show }),
  lastSongTitle: '',
  setLastSongTitle: title => set({ lastSongTitle: title }),
  songTheme: 'standard',
  setSongTheme: theme => set({ songTheme: theme }),
  activeTone: 'none',
  setActiveTone: tone => set({ activeTone: tone }),
  toneEnabled: true,
  setToneEnabled: enabled => set({ toneEnabled: enabled }),
}));

/**
 * UI & Background State
 */
export const useUI = create<{
  showUserConfig: boolean;
  setShowUserConfig: (show: boolean) => void;
  showAgentEdit: boolean;
  setShowAgentEdit: (show: boolean) => void;
  backgroundModeActive: boolean;
  setBackgroundModeActive: (active: boolean) => void;
  isPipActive: boolean;
  setIsPipActive: (active: boolean) => void;
}>(set => ({
  showUserConfig: false,
  setShowUserConfig: (show: boolean) => set({ showUserConfig: show }),
  showAgentEdit: false,
  setShowAgentEdit: (show: boolean) => set({ showAgentEdit: show }),
  backgroundModeActive: true,
  setBackgroundModeActive: (active: boolean) => set({ backgroundModeActive: active }),
  isPipActive: false,
  setIsPipActive: (active: boolean) => set({ isPipActive: active }),
}));

