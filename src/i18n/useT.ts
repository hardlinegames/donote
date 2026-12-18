import { useMemo } from 'react';
import { useAppStore } from '../store/useAppStore';
import { makeTranslator, type Translator } from './index';

/** Translator that follows the language chosen in the settings. */
export function useT(): Translator {
  const language = useAppStore((state) => state.settings.language);
  return useMemo(() => makeTranslator(language), [language]);
}
