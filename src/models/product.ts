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
  groupId?: string;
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

export type ProductGroup = { id: string; name: string; parentId?: string };

export function populatedGroups(groups: ProductGroup[], products: Product[]): ProductGroup[] {
  const byId = new Map(groups.map((group) => [group.id, group]));
  const used = new Set<string>();
  for (const product of products) {
    let id = product.groupId;
    while (id && byId.has(id) && !used.has(id)) {
      used.add(id);
      id = byId.get(id)?.parentId;
    }
  }
  return groups.filter((group) => used.has(group.id));
}

export type ProductCatalogEntry = {
  name: string;
  label?: string;
  aliases?: string[];
};
