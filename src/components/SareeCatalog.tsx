import { useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Search } from 'lucide-react';
import type { DefaultSortOption, DefaultWeaveFilter, SareeProduct } from '../types.ts';
import { SAREE_WEAVES } from '../types.ts';
import { formatInr } from '../utils/format.ts';
import { ImageWithFallback } from './ImageWithFallback.tsx';

interface SareeCatalogProps {
  sarees: SareeProduct[];
  loading: boolean;
  onSelectSaree: (saree: SareeProduct) => void;
  onAddToBag: (saree: SareeProduct) => void;
  defaultWeave?: DefaultWeaveFilter;
  defaultSort?: DefaultSortOption;
  sareesPerPage?: number;
  showCompareAtPrice?: boolean;
}

type PriceBand = 'all' | 'under-2500' | '2500-3500' | 'above-3500';

export function SareeCatalog({
  sarees,
  loading,
  onSelectSaree,
  onAddToBag,
  defaultWeave = 'All',
  defaultSort = 'featured',
  sareesPerPage = 12,
  showCompareAtPrice = true,
}: SareeCatalogProps) {
  const [selectedWeave, setSelectedWeave] = useState<string>(defaultWeave);
  const [priceBand, setPriceBand] = useState<PriceBand>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [sortBy, setSortBy] = useState<DefaultSortOption>(defaultSort);
  const [page, setPage] = useState<number>(1);

  useEffect(() => {
    setSelectedWeave(defaultWeave);
  }, [defaultWeave]);

  useEffect(() => {
    setSortBy(defaultSort);
  }, [defaultSort]);

  useEffect(() => {
    setPage(1);
  }, [sareesPerPage]);

  const weaveCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const s of sarees) {
      counts.set(s.weave, (counts.get(s.weave) ?? 0) + 1);
    }
    return counts;
  }, [sarees]);

  const availableWeaves = useMemo(() => {
    return ['All', ...SAREE_WEAVES.filter((w) => (weaveCounts.get(w) ?? 0) > 0)];
  }, [weaveCounts]);

  const filteredSarees = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = sarees.filter((s) => {
      if (selectedWeave !== 'All' && s.weave !== selectedWeave) return false;
      if (priceBand === 'under-2500' && s.priceInr >= 2500) return false;
      if (priceBand === '2500-3500' && (s.priceInr < 2500 || s.priceInr > 3500)) return false;
      if (priceBand === 'above-3500' && s.priceInr <= 3500) return false;
      if (!q) return true;
      return (
        s.name.toLowerCase().includes(q) ||
        s.weave.toLowerCase().includes(q) ||
        s.era.toLowerCase().includes(q) ||
        s.origin.toLowerCase().includes(q) ||
        s.fabric.toLowerCase().includes(q)
      );
    });

    if (sortBy === 'price-asc') {
      return [...list].sort((a, b) => a.priceInr - b.priceInr);
    }
    if (sortBy === 'price-desc') {
      return [...list].sort((a, b) => b.priceInr - a.priceInr);
    }
    return [...list].sort((a, b) => Number(b.featured) - Number(a.featured));
  }, [sarees, selectedWeave, priceBand, searchQuery, sortBy]);

  useEffect(() => {
    setPage(1);
  }, [selectedWeave, priceBand, searchQuery, sortBy]);

  const pageSize = Math.max(6, sareesPerPage);
  const totalPages = Math.max(1, Math.ceil(filteredSarees.length / pageSize));
  const pagedSarees = filteredSarees.slice((page - 1) * pageSize, page * pageSize);

  return (
    <section id="collection" className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
      <div className="flex flex-col gap-6 border-b border-[#1F171A]/10 pb-8 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="text-xs font-medium text-[#9A7228]">
            Curated Saree Archive · {sarees.length} Vintage Drapes
          </p>
          <h2 className="mt-1.5 font-serif text-3xl font-semibold tracking-tight text-[#1F171A] sm:text-4xl">
            Vintage Sarees by Weave &amp; Era
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="relative min-w-[210px] flex-1 sm:flex-initial">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#5C4D52]"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search weave, era, origin..."
              aria-label="Search vintage sarees"
              className="min-h-[40px] w-full rounded-md border border-[#1F171A]/15 bg-white pl-9 pr-3 text-sm text-[#1F171A] placeholder:text-[#5C4D52]/70 focus:border-[#6E1428] focus:outline-none"
            />
          </div>

          <select
            value={priceBand}
            onChange={(e) => setPriceBand(e.target.value as PriceBand)}
            aria-label="Filter by price range"
            className="min-h-[40px] rounded-md border border-[#1F171A]/15 bg-white px-3 text-sm text-[#1F171A] focus:border-[#6E1428] focus:outline-none"
          >
            <option value="all">All Prices</option>
            <option value="under-2500">Under ₹2,500</option>
            <option value="2500-3500">₹2,500 – ₹3,500</option>
            <option value="above-3500">Above ₹3,500</option>
          </select>

          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as DefaultSortOption)}
            aria-label="Sort sarees"
            className="min-h-[40px] rounded-md border border-[#1F171A]/15 bg-white px-3 text-sm text-[#1F171A] focus:border-[#6E1428] focus:outline-none"
          >
            <option value="featured">Curated Order</option>
            <option value="price-asc">Price: Low to High</option>
            <option value="price-desc">Price: High to Low</option>
          </select>
        </div>
      </div>

      <div
        role="tablist"
        aria-label="Filter sarees by weave"
        className="mt-6 flex flex-wrap items-center gap-1.5"
      >
        {availableWeaves.map((weave) => {
          const active = selectedWeave === weave;
          const count = weave === 'All' ? sarees.length : weaveCounts.get(weave) ?? 0;
          return (
            <button
              key={weave}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setSelectedWeave(weave)}
              className={`min-h-[38px] rounded-md px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 tabular-nums focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6E1428] ${
                active
                  ? 'bg-[#6E1428] text-white'
                  : 'bg-[#F3ECE2] text-[#5C4D52] hover:bg-[#EAE0D2] hover:text-[#1F171A]'
              }`}
            >
              {weave} ({count})
            </button>
          );
        })}
      </div>

      {loading ? (
        <div className="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((idx) => (
            <div
              key={idx}
              className="overflow-hidden rounded-lg border border-[#1F171A]/10 bg-white"
            >
              <div className="aspect-[4/3] animate-pulse bg-[#F3ECE2]" />
              <div className="p-5 space-y-3">
                <div className="h-3 w-1/2 animate-pulse rounded bg-[#F3ECE2]" />
                <div className="h-5 w-4/5 animate-pulse rounded bg-[#F3ECE2]" />
                <div className="h-4 w-1/3 animate-pulse rounded bg-[#F3ECE2]" />
              </div>
            </div>
          ))}
        </div>
      ) : filteredSarees.length === 0 ? (
        <div className="mt-10 rounded-lg border border-[#1F171A]/10 bg-white px-6 py-14 text-center">
          <p className="font-serif text-2xl font-semibold text-[#1F171A]">
            No vintage sarees match your filter
          </p>
          <p className="mt-2 text-sm text-[#5C4D52]">
            Try clearing your search or selecting All weaves to explore the full archive.
          </p>
          <button
            type="button"
            onClick={() => {
              setSelectedWeave('All');
              setPriceBand('all');
              setSearchQuery('');
            }}
            className="mt-5 inline-flex min-h-[40px] items-center rounded-md bg-[#6E1428] px-4 py-2 text-xs font-semibold text-white hover:bg-[#560E1E]"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <>
          <div className="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3 lg:gap-8">
            {pagedSarees.map((saree) => {
              const outOfStock = saree.stock <= 0;
              return (
                <article
                  key={saree.id}
                  className="group flex flex-col overflow-hidden rounded-lg border border-[#1F171A]/10 bg-white transition-transform duration-200 hover:-translate-y-0.5 hover:shadow-md"
                >
                  <button
                    type="button"
                    onClick={() => onSelectSaree(saree)}
                    className="block w-full overflow-hidden bg-[#F3ECE2] text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6E1428]"
                  >
                    <ImageWithFallback
                      src={saree.imageUrl}
                      alt={saree.name}
                      aspectClassName="aspect-[4/3]"
                      className="transition-transform duration-300 group-hover:scale-[1.02]"
                    />
                  </button>

                  <div className="flex flex-1 flex-col justify-between p-5">
                    <div>
                      <div className="flex items-center gap-1.5 text-xs text-[#5C4D52]">
                        <span>{saree.era}</span>
                        <span aria-hidden="true">·</span>
                        <span>{saree.weave}</span>
                        <span aria-hidden="true">·</span>
                        <span>{saree.condition}</span>
                      </div>

                      <button
                        type="button"
                        onClick={() => onSelectSaree(saree)}
                        className="mt-2 block text-left font-serif text-xl font-semibold leading-snug text-[#1F171A] hover:text-[#6E1428] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6E1428]"
                      >
                        {saree.name}
                      </button>

                      <p className="mt-1.5 text-xs text-[#5C4D52] line-clamp-1">
                        {saree.origin} · {saree.lengthMeters}
                      </p>
                    </div>

                    <div className="mt-5 flex items-center justify-between gap-3 border-t border-[#1F171A]/10 pt-4">
                      <div>
                        <div className="flex items-baseline gap-2">
                          <p className="font-mono text-base font-medium text-[#1F171A] tabular-nums">
                            {formatInr(saree.priceInr)}
                          </p>
                          {showCompareAtPrice &&
                          saree.compareAtInr &&
                          saree.compareAtInr > saree.priceInr ? (
                            <span className="font-mono text-xs text-[#5C4D52] line-through tabular-nums">
                              {formatInr(saree.compareAtInr)}
                            </span>
                          ) : null}
                        </div>
                        <p className="text-xs text-[#5C4D52] tabular-nums">
                          {outOfStock
                            ? 'Vaulted · Sold Out'
                            : `${saree.stock} piece${saree.stock > 1 ? 's' : ''} available`}
                        </p>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => onSelectSaree(saree)}
                          className="min-h-[38px] rounded-md border border-[#1F171A]/15 px-3 py-1.5 text-xs font-medium text-[#1F171A] transition-colors hover:border-[#1F171A]/40 whitespace-nowrap"
                        >
                          Inspect
                        </button>
                        <button
                          type="button"
                          disabled={outOfStock}
                          onClick={() => onAddToBag(saree)}
                          className="min-h-[38px] rounded-md bg-[#6E1428] px-3.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#560E1E] disabled:cursor-not-allowed disabled:bg-[#1F171A]/20 whitespace-nowrap"
                        >
                          {outOfStock ? 'Sold' : 'Add to Bag'}
                        </button>
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>

          {totalPages > 1 && (
            <div className="mt-10 flex flex-wrap items-center justify-between gap-4 border-t border-[#1F171A]/10 pt-6">
              <p className="text-xs text-[#5C4D52] tabular-nums">
                Showing {(page - 1) * pageSize + 1}–
                {Math.min(page * pageSize, filteredSarees.length)} of{' '}
                {filteredSarees.length} vintage sarees
              </p>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={page === 1}
                  onClick={() => {
                    setPage((p) => Math.max(1, p - 1));
                    document.getElementById('collection')?.scrollIntoView({ behavior: 'smooth' });
                  }}
                  aria-label="Previous page"
                  className="inline-flex min-h-[36px] items-center gap-1 rounded-md border border-[#1F171A]/15 bg-white px-3 text-xs font-medium text-[#1F171A] hover:bg-[#F3ECE2] disabled:opacity-40"
                >
                  <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Prev</span>
                </button>

                {Array.from({ length: totalPages }, (_, idx) => idx + 1).map((pageNum) => (
                  <button
                    key={pageNum}
                    type="button"
                    onClick={() => {
                      setPage(pageNum);
                      document.getElementById('collection')?.scrollIntoView({ behavior: 'smooth' });
                    }}
                    className={`min-h-[36px] min-w-[36px] rounded-md px-2.5 font-mono text-xs font-medium tabular-nums transition-colors ${
                      page === pageNum
                        ? 'bg-[#6E1428] text-white'
                        : 'border border-[#1F171A]/15 bg-white text-[#5C4D52] hover:bg-[#F3ECE2]'
                    }`}
                  >
                    {pageNum}
                  </button>
                ))}

                <button
                  type="button"
                  disabled={page === totalPages}
                  onClick={() => {
                    setPage((p) => Math.min(totalPages, p + 1));
                    document.getElementById('collection')?.scrollIntoView({ behavior: 'smooth' });
                  }}
                  aria-label="Next page"
                  className="inline-flex min-h-[36px] items-center gap-1 rounded-md border border-[#1F171A]/15 bg-white px-3 text-xs font-medium text-[#1F171A] hover:bg-[#F3ECE2] disabled:opacity-40"
                >
                  <span>Next</span>
                  <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>
          )}
        </>
      )}
    </section>
  );
}
