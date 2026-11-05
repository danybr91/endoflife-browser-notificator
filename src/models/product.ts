export type EolRelease = {
  name: string;
  eolFrom?: string;
  eoesFrom?: string;
  eoasFrom?: string;
  isEol?: boolean;
  isEoes?: boolean;
  releaseDate?: string;
  latest?: { name?: string; link?: string };
};

export type Product = {
  id: string;
  slug: string;
  name: string;
  cycle: string;
  release?: EolRelease;
  latestCycle?: string | null;
  latestVersion?: string | null;
  latestLink?: string | null;
  newer?: { name: string; latest?: string; isLts?: boolean } | null;
  noticeKey?: string;
  error?: string;
};

export type ProductCatalogEntry = {
  name: string;
  label?: string;
  aliases?: string[];
};
