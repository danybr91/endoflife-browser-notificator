export type Settings = {
  interval: number;
  days: number;
  notifications: boolean;
  scale: 'shared' | 'individual';
  dateFormat: 'dd/mm/yyyy' | 'mm/dd/yyyy' | 'yyyy-mm-dd';
  showGroups: boolean;
};

export const DEFAULT_SETTINGS: Settings = {
  interval: 24,
  days: 30,
  notifications: true,
  scale: 'shared',
  dateFormat: 'dd/mm/yyyy',
  showGroups: true
};
