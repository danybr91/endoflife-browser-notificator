export type Settings = {
  interval: number;
  days: number;
  notifications: boolean;
  scale: 'shared' | 'individual';
};

export const DEFAULT_SETTINGS: Settings = {
  interval: 24,
  days: 30,
  notifications: true,
  scale: 'shared'
};
