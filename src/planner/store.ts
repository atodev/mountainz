import type { Experience } from './rules.ts';

export interface SavedPlan {
  id: string;
  routeId: string;
  date: string;
  partySize: number;
  experience: Experience;
  startTime: string;
  contact: string;
  members: string;
}

const KEY = 'mountainz.plans';

export function loadPlans(storage: Storage = localStorage): SavedPlan[] {
  try {
    const value = JSON.parse(storage.getItem(KEY) ?? '[]');
    return Array.isArray(value) ? value : [];
  } catch {
    return [];
  }
}

function write(plans: SavedPlan[], storage: Storage): boolean {
  try {
    storage.setItem(KEY, JSON.stringify(plans));
    return true;
  } catch {
    return false;
  }
}

export function savePlan(plan: SavedPlan, storage: Storage = localStorage): boolean {
  const others = loadPlans(storage).filter((p) => p.id !== plan.id);
  return write([...others, plan].sort((a, b) => a.date.localeCompare(b.date)), storage);
}

export function removePlan(id: string, storage: Storage = localStorage): boolean {
  return write(loadPlans(storage).filter((p) => p.id !== id), storage);
}
