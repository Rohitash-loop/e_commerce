import { X } from 'lucide-react';
import type { SareeProduct } from '../types.ts';
import { formatInr } from '../utils/format.ts';
import { ImageWithFallback } from './ImageWithFallback.tsx';

interface SareeDetailModalProps {
  saree: SareeProduct | null;
  onClose: () => void;
  onAddToBag: (saree: SareeProduct) => void;
  onBuyNow: (saree: SareeProduct) => void;
}

export function SareeDetailModal({
  saree,
  onClose,
  onAddToBag,
  onBuyNow,
}: SareeDetailModalProps) {
  if (!saree) return null;
  const outOfStock = saree.stock <= 0;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="saree-detail-title"
    >
      <div className="relative max-h-[90vh] w-full max-w-4xl overflow-y-auto rounded-lg border border-[#1F171A]/15 bg-[#FAF6F0] shadow-xl">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close saree details"
          className="absolute right-4 top-4 z-10 inline-flex h-10 w-10 items-center justify-center rounded-md border border-[#1F171A]/15 bg-white text-[#1F171A] hover:bg-[#F3ECE2] focus-visible:outline-2 focus-visible:outline-[#6E1428]"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>

        <div className="grid grid-cols-1 md:grid-cols-12">
          <div className="bg-[#F3ECE2] md:col-span-6">
            <ImageWithFallback
              src={saree.imageUrl}
              alt={saree.name}
              aspectClassName="aspect-[4/3] md:h-full md:aspect-auto"
            />
          </div>

          <div className="flex flex-col justify-between p-6 sm:p-8 md:col-span-6">
            <div>
              <p className="text-xs font-medium text-[#9A7228]">
                {saree.era} · {saree.weave} Saree · {saree.sku}
              </p>

              <h2
                id="saree-detail-title"
                className="mt-2 font-serif text-3xl font-semibold leading-tight text-[#1F171A]"
              >
                {saree.name}
              </h2>

              <div className="mt-4 flex items-baseline gap-3">
                <span className="font-mono text-2xl font-medium text-[#1F171A] tabular-nums">
                  {formatInr(saree.priceInr)}
                </span>
                {saree.compareAtInr && saree.compareAtInr > saree.priceInr ? (
                  <span className="font-mono text-sm text-[#5C4D52] line-through tabular-nums">
                    {formatInr(saree.compareAtInr)}
                  </span>
                ) : null}
              </div>

              <dl className="mt-6 space-y-2.5 border-y border-[#1F171A]/10 py-4 text-sm">
                <div className="flex justify-between gap-4">
                  <dt className="text-[#5C4D52]">Origin</dt>
                  <dd className="font-medium text-right text-[#1F171A]">{saree.origin}</dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-[#5C4D52]">Fabric &amp; Zari</dt>
                  <dd className="font-medium text-right text-[#1F171A]">{saree.fabric}</dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-[#5C4D52]">Drape Length</dt>
                  <dd className="font-medium text-right text-[#1F171A]">{saree.lengthMeters}</dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-[#5C4D52]">Archival Grade</dt>
                  <dd className="font-medium text-right text-[#1F171A]">{saree.condition}</dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-[#5C4D52]">Availability</dt>
                  <dd className="font-mono font-medium text-right text-[#1F171A] tabular-nums">
                    {outOfStock ? 'Sold Out' : `${saree.stock} in Vault`}
                  </dd>
                </div>
              </dl>

              <div className="mt-5 space-y-3 text-sm leading-relaxed text-[#5C4D52]">
                <p>{saree.provenance}</p>
                <p className="text-xs text-[#5C4D52]/90">
                  <strong className="font-semibold text-[#1F171A]">Archival Care:</strong>{' '}
                  {saree.careNote}
                </p>
              </div>
            </div>

            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <button
                type="button"
                disabled={outOfStock}
                onClick={() => onAddToBag(saree)}
                className="min-h-[44px] flex-1 rounded-md border border-[#1F171A]/20 bg-white px-5 py-2.5 text-sm font-semibold text-[#1F171A] transition-colors hover:border-[#1F171A]/50 disabled:cursor-not-allowed disabled:opacity-50"
              >
                Add to Bag
              </button>
              <button
                type="button"
                disabled={outOfStock}
                onClick={() => onBuyNow(saree)}
                className="min-h-[44px] flex-1 rounded-md bg-[#6E1428] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#560E1E] disabled:cursor-not-allowed disabled:bg-[#1F171A]/20"
              >
                {outOfStock ? 'Sold Out' : 'Buy Now'}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
