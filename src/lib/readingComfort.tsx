import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';

export type ComfortLevel = 'normal' | 'large' | 'xlarge';

interface ReadingComfortContextType {
  comfort: ComfortLevel;
  setComfort: (level: ComfortLevel) => void;
}

const ReadingComfortContext = createContext<ReadingComfortContextType>({
  comfort: 'normal',
  setComfort: () => {},
});

const COMFORT_CLASSES: Record<ComfortLevel, string> = {
  normal: 'comfort-normal',
  large: 'comfort-large',
  xlarge: 'comfort-xlarge',
};

export function ReadingComfortProvider({ children }: { children: ReactNode }) {
  const [comfort, setComfortState] = useState<ComfortLevel>(() => {
    return (localStorage.getItem('reading_comfort') as ComfortLevel) || 'normal';
  });

  const setComfort = (level: ComfortLevel) => {
    setComfortState(level);
    localStorage.setItem('reading_comfort', level);
  };

  useEffect(() => {
    const root = document.documentElement;
    Object.values(COMFORT_CLASSES).forEach(cls => root.classList.remove(cls));
    root.classList.add(COMFORT_CLASSES[comfort]);
  }, [comfort]);

  return (
    <ReadingComfortContext.Provider value={{ comfort, setComfort }}>
      {children}
    </ReadingComfortContext.Provider>
  );
}

export function useReadingComfort() {
  return useContext(ReadingComfortContext);
}
