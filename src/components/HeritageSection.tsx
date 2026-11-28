import type { SiteSettings } from '../types.ts';

interface HeritageSectionProps {
  siteSettings: SiteSettings;
}

export function HeritageSection({ siteSettings }: HeritageSectionProps) {
  return (
    <section
      id="heritage"
      className="border-t border-[#1F171A]/10 bg-[#F3ECE2]/65"
    >
      <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
        <div className="grid grid-cols-1 gap-10 md:grid-cols-12">
          <div className="md:col-span-5">
            <p className="text-xs font-medium text-[#9A7228]">
              {siteSettings.storeAddress} · Since 1978
            </p>
            <h2 className="mt-2 font-serif text-3xl font-semibold leading-tight text-[#1F171A] sm:text-4xl">
              {siteSettings.heritageHeading}
            </h2>
            <p className="mt-4 text-xs text-[#5C4D52]">
              Curated by {siteSettings.shopkeeperName} · {siteSettings.supportPhone} ·{' '}
              {siteSettings.supportEmail}
            </p>
          </div>

          <div className="grid grid-cols-1 gap-8 md:col-span-7 sm:grid-cols-2">
            <div>
              <h3 className="font-serif text-xl font-semibold text-[#1F171A]">
                01. Pure Zari &amp; Silk Verification
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-[#5C4D52]">
                Every vintage saree is examined under magnification for pure mulberry silk warp integrity, silver-gilt zari patina, and authentic pit-loom interlocking before entering our catalog.
              </p>
            </div>
            <div>
              <h3 className="font-serif text-xl font-semibold text-[#1F171A]">
                02. Archival Mulmul Dispatch
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-[#5C4D52]">
                Each drape ships wrapped in unbleached mulmul cotton and acid-free tissue inside an insured heirloom box, tracked live from {siteSettings.storeAddress} to your doorstep.
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
