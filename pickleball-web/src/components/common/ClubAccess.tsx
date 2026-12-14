'use client';

import { createContext, useContext } from 'react';

export type ClubRole = 'viewer' | 'editor' | 'admin';
export const ClubAccessContext = createContext<ClubRole>('viewer');

export function useClubAccess() {
  const role = useContext(ClubAccessContext);
  return { role, canEdit: role === 'editor' || role === 'admin', isAdmin: role === 'admin' };
}
