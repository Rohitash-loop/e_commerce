import { ArrowRight } from 'lucide-react';
import type { SiteSettings } from '../types.ts';
import { ImageWithFallback } from './ImageWithFallback.tsx';

interface HeroSectionProps {
  onExploreCollection: () => void;
  onOpenTracking: () => void;
  freeShippingThresholdInr: number;
  siteSettings: SiteSettings;
}

export function HeroSection({
  onExploreCollection,
  onOpenTracking,
  freeShippingThresholdInr,
  siteSettings,
}: HeroSectionProps) {
  return (
    <section className="border-b border-[#1F171A]/10 bg-[#FAF6F0]">
      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:py-14">
        <div className="grid grid-cols-1 items-stretch gap-8 lg:grid-cols-12 lg:gap-12">
          <div className="flex flex-col justify-between py-2 lg:col-span-5">
            <div>
              <p className="text-xs font-medium tracking-wide text-[#9A7228]">
                {siteSettings.locationTagline}
              </p>
              <h1
                className="mt-4 font-serif text-4xl font-semibold leading-[1.08] tracking-tight text-[#1F171A] sm:text-5xl"
                style={{ textWrap: 'balance' }}
              >
                {siteSettings.heroHeadline}
              </h1>
              <p className="mt-5 max-w-md text-[15px] leading-relaxed text-[#5C4D52]">
                {siteSettings.heroSubheading}
              </p>
            </div>

            <div className="mt-8 flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={onExploreCollection}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-md bg-[#6E1428] px-6 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#560E1E] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6E1428]"
              >
                <span>Browse Vintage Sarees</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={onOpenTracking}
                className="inline-flex min-h-[44px] items-center rounded-md border border-[#1F171A]/20 bg-white px-5 py-2.5 text-sm font-medium text-[#1F171A] transition-colors hover:border-[#1F171A]/40 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6E1428]"
              >
                Track Your Order
              </button>
            </div>
          </div>

          <div className="lg:col-span-7">
            <div className="h-full overflow-hidden rounded-lg border border-[#1F171A]/10 bg-[#F3ECE2]">
              <ImageWithFallback
                src="/src/assets/images/hero_vintage_saree_1795775964127.jpg"
                alt="Curated vintage Banarasi and Kanjeevaram silk sarees folded on an atelier teak table"
                aspectClassName="aspect-[16/9] lg:h-full lg:aspect-auto"
                className="transition-transform duration-500 hover:scale-[1.015]"
              />
            </div>
          </div>
        </div>

        <div className="mt-10 grid grid-cols-2 gap-6 border-t border-[#1F171A]/10 pt-7 md:grid-cols-4">
          <div>
            <p className="text-xs font-medium text-[#5C4D52]">Inventory Focus</p>
            <p className="mt-1 font-serif text-lg font-semibold text-[#1F171A]">
              100% Vintage Sarees
            </p>
          </div>
          <div>
            <p className="text-xs font-medium text-[#5C4D52]">Authentication</p>
            <p className="mt-1 font-serif text-lg font-semibold text-[#1F171A]">
              14-Point Zari Inspection
            </p>
          </div>
          <div>
            <p className="text-xs font-medium text-[#5C4D52]">Payment Gateways</p>
            <p className="mt-1 font-serif text-lg font-semibold text-[#1F171A]">
              Razorpay · Stripe · COD
            </p>
          </div>
          <div>
            <p className="text-xs font-medium text-[#5C4D52]">Insured Dispatch</p>
            <p className="mt-1 font-serif text-lg font-semibold text-[#1F171A] tabular-nums">
              Free Above ₹{freeShippingThresholdInr.toLocaleString('en-IN')}
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
