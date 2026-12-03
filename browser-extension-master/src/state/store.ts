import { merge } from 'lodash';
import { create, StateCreator } from 'zustand';
import { immer } from 'zustand/middleware/immer';
import { createJSONStorage, persist } from 'zustand/middleware';
import { createCurrentTaskSlice, CurrentTaskSlice } from './currentTask';
import { createUiSlice, UiSlice } from './ui';
import { createSettingsSlice, SettingsSlice } from './settings';

export type StoreType = {
  currentTask: CurrentTaskSlice;
  ui: UiSlice;
  settings: SettingsSlice;
};

export type MyStateCreator<T> = StateCreator<
  StoreType,
  [['zustand/immer', never]],
  [],
  T
>;

export const useAppState = create<StoreType>()(
  persist(
    immer(
      ((...a) => ({
        currentTask: createCurrentTaskSlice(...a),
        ui: createUiSlice(...a),
        settings: createSettingsSlice(...a),
      }))
    ),
    {
      name: 'app-state',
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({
        // Stuff we want to persist
        ui: {
          instructions: state.ui.instructions,
        },
        settings: {
          selectedModel: state.settings.selectedModel,
        },
      }),
      merge: (persistedState, currentState) => {
        const saved = persistedState as Partial<StoreType> | undefined;
        return merge(currentState, {
          ui: { instructions: saved?.ui?.instructions ?? null },
          settings: { selectedModel: ['gpt-4.1-mini', 'gpt-4.1'].includes(saved?.settings?.selectedModel ?? '') ? saved!.settings!.selectedModel : currentState.settings.selectedModel },
        });
      },
      version: 1,
      migrate: (persistedState) => {
        const saved = persistedState as Partial<StoreType>;
        return {
          ui: { instructions: saved?.ui?.instructions ?? null },
          settings: { selectedModel: saved?.settings?.selectedModel ?? 'gpt-4.1-mini' },
        };
      },
    }
  )
);

