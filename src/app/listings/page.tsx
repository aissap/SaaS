import { listProperties } from "@/lib/data";
import { formatCurrency, slugify } from "@/lib/format";
import Link from "next/link";
import { Badge } from "@/components/Badge";
import { Skeleton } from "@/components/Skeleton";
import { ChevronRight, MapPin, Bed, Bath, Wifi } from "lucide-react";
import { Image } from "@/components/Image";


interface ListingCardProps {
  property: any;
  imageUrl?: string;
}

function ListingCard({ property, imageUrl }: ListingCardProps): React.JSX.Element {
  const amenities = Array.isArray(property.amenities) ? property.amenities : [];
  return (
    <article
      className="group rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 overflow-hidden hover:shadow-xl transition-shadow"
    >
      <div className="relative h-48 overflow-hidden">
        <Image src={imageUrl || "/images/placeholder.jpg"} alt={property.title} fill className="object-cover group-hover:scale-105 transition-transform duration-500" />
        <div className="absolute top-2 right-2 flex gap-2">
          <Badge variant="brand">{property.max_guests} guests</Badge>
          <Badge variant="default">{property.bedrooms} bed</Badge>
        </div>
      </div>
      <div className="p-4">
        <div className="flex items-center justify-between mb-1">
          <Link href={`/listings/${property.slug}`} className="text-xl font-bold text-slate-900 dark:text-white hover:text-brand-600 dark:hover:text-brand-400">
            {property.title}
          </Link>
        </div>
        <p className="text-sm text-slate-500 dark:text-slate-400 mb-3 line-clamp-1">
          {property.location}
        </p>
        <div className="flex items-center gap-4 text-sm text-slate-500 dark:text-slate-400 mb-3">
          <span className="flex items-center gap-1"><Bed size="16" strokeWidth="1.5" /> {property.bedrooms}</span>
          <span className="flex items-center gap-1"><Bath size="16" strokeWidth="1.5" /> {property.bathrooms}</span>
          <span className="flex items-center gap-1"><MapPin size="16" strokeWidth="1.5" /> {property.city}</span>
        </div>
        <div className="flex items-center justify-between">
          <span className="text-lg font-bold text-slate-900 dark:text-white">{formatCurrency(property.price_per_night, property.currency)}/night</span>
          <Link href={`/listings/${property.slug}`} className="text-sm font-medium text-brand-600 dark:text-brand-400 flex items-center gap-1 hover:underline">
            Details <ChevronRight size="14" strokeWidth="1.5" />
          </Link>
        </div>
      </div>
    </article>
  );
}

export default function ListingsPage(): React.JSX.Element {
  const properties = listProperties();
  return (
    <div className="max-w-7xl mx-auto px-6 py-12">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-6 mb-10">
        <div>
          <h1 className="text-3xl font-bold text-slate-900 dark:text-white">All stays</h1>
          <p className="text-slate-500 dark:text-slate-400">Browse our properties and book your next getaway.</p>
        </div>
        <div className="flex gap-2">
          <ButtonVariant label="Grid" />
          <ButtonVariant label="List" outline />
        </div>
      </div>

      <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
        {properties.map((property) => (
          <ListingCard key={property.id} property={property} imageUrl={property.cover_image || undefined} />
        ))}
      </div>
    </div>
  );
}

function ButtonVariant({ label, outline }: { label: string; outline?: boolean }): React.JSX.Element {
  return (
    <button className={`px-3 py-1.5 rounded-md text-sm font-medium border transition-colors ${
      outline ? "border-slate-200 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800" : "bg-slate-900 text-white border-slate-900 hover:bg-slate-800"
    }`}>
      {label}
    </button>
  );
}
