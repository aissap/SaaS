import Link from "next/link";
import { ChevronRight, Play, ArrowRight } from "lucide-react";

export default function HomePage(): React.JSX.Element {
  return (
    <div className="flex flex-col">
      <section className="relative bg-slate-900 text-white overflow-hidden py-20 md:py-32">
        <div className="absolute inset-0 bg-[url('https://images.unsplash.com/photo-1502672260266-1c1ef2d93688?auto=format&fit=crop&w=1600&q=80')] bg-cover bg-center opacity-60" />
        <div className="absolute inset-0 bg-gradient-to-b from-slate-900/20 via-transparent to-slate-900/80" />
        <div className="relative z-10 max-w-7xl mx-auto px-6">
          <div className="max-w-2xl">
            <h1 className="text-5xl md:text-7xl font-bold text-balance leading-tight">
              Stays worth staying in.{" "}
              <span className="text-brand-400">Experienced in 360°.</span>
            </h1>
            <p className="mt-6 text-lg text-slate-300 max-w-xl leading-relaxed">
              A modern short-stay platform: immersive 360° tours, live availability,
              dynamic pricing and seamless booking — for agencies and their guests.
            </p>
            <div className="mt-10 flex flex-wrap gap-4">
              <Link href="/listings" className="px-6 py-3 bg-brand-500 hover:bg-brand-400 text-white rounded-xl font-medium transition-colors">
                Explore stays <ArrowRight size="18" />
              </Link>
              <Link href="#" className="px-6 py-3 border border-white/20 rounded-xl font-medium text-white hover:bg-white/10 transition-colors">
                <Play size="18" className="mr-2" />
                Watch demo tour
              </Link>
            </div>
          </div>
        </div>
      </section>

      <section className="py-20 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-700">
        <div className="max-w-7xl mx-auto px-6">
          <h2 className="text-3xl font-bold text-center text-slate-900 dark:text-white mb-16 text-balance">
            Everything an agency needs, from the very beginning to the very end.
          </h2>
          <div className="grid md:grid-cols-3 gap-8">
            {[
              {
                title: "Immersive 360° tours",
                desc: "Multi-scene panoramas with hotspots so guests can explore every room before they book.",
              },
              {
                title: "Live availability & pricing",
                desc: "Dynamic seasonal and weekend rules with real-time quotes that stay accurate.",
              },
              {
                title: "Booking management",
                desc: "Guest requests, staff bookings, confirmations and a kanban board by status.",
              },
            ].map((f) => (
              <div key={f.title} className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 p-8 hover:shadow-lg transition-shadow">
                <h3 className="text-lg font-semibold text-slate-900 dark:text-white mb-2">{f.title}</h3>
                <p className="text-sm text-slate-500 dark:text-slate-400 leading-relaxed">{f.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="py-20 bg-slate-50 dark:bg-slate-900/30">
        <div className="max-w-7xl mx-auto px-6">
          <div className="flex flex-col md:flex-row md:items-center gap-12">
            <div className="md:w-1/2">
              <h2 className="text-3xl font-bold text-slate-900 dark:text-white mb-6">Featured stays</h2>
              <p className="text-slate-500 dark:text-slate-400 mb-8">
                Hand-picked apartments in the city's best neighborhoods, each with a
                full 360° tour.
              </p>
              <Link href="/listings" className="text-brand-600 font-semibold hover:text-brand-500 flex items-center gap-2">
                View all stays <ArrowRight size="16" />
              </Link>
            </div>
            <div className="md:w-1/2 grid grid-cols-2 gap-4">
              <div className="aspect-video rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700 bg-slate-200 dark:bg-slate-800">
                <img src="https://images.unsplash.com/photo-1502672260266-1c1ef2d93688?auto=format&fit=crop&w=600&q=80" alt="Loft" className="w-full h-full object-cover opacity-80 hover:opacity-100 transition-opacity" />
              </div>
              <div className="aspect-video rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700 bg-slate-200 dark:bg-slate-800">
                <img src="https://images.unsplash.com/photo-1502602898657-3e91760cbb34?auto=format&fit=crop&w=600&q=80" alt="Studio" className="w-full h-full object-cover opacity-80 hover:opacity-100 transition-opacity" />
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="py-20 bg-white dark:bg-slate-900">
        <div className="max-w-7xl mx-auto px-6 text-center">
          <h2 className="text-3xl font-bold text-slate-900 dark:text-white mb-4">Trusted by modern agencies</h2>
          <p className="text-slate-500 dark:text-slate-400 mb-12">Join hosts who've upgraded their guest experience.</p>
          <div className="flex flex-wrap justify-center gap-8 md:gap-16 opacity-60 grayscale hover:grayscale-0 transition-all">
            <span className="text-lg font-semibold text-slate-400">Lumen Stays</span>
            <span className="text-lg font-semibold text-slate-400">CityNest</span>
            <span className="text-lg font-semibold text-slate-400">Urban Haven</span>
            <span className="text-lg font-semibold text-slate-400">Key &amp; Stay</span>
          </div>
        </div>
      </section>
    </div>
  );
}
