import React, { createContext, useContext } from 'react';
import type { NavigationApi } from './routes';

const NavigationContext = createContext<NavigationApi | null>(null);

export function NavigationProvider({
  value,
  children,
}: {
  value: NavigationApi;
  children: React.ReactNode;
}) {
  return <NavigationContext.Provider value={value}>{children}</NavigationContext.Provider>;
}

export function useNavigation(): NavigationApi {
  const navigation = useContext(NavigationContext);
  if (!navigation) throw new Error('useNavigation must be used inside NavigationProvider');
  return navigation;
}
