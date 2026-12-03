import React, { useState, useEffect, useRef, useCallback, useMemo } from "react";
import "@aejkatappaja/phantom-ui";
import { destinationSearch } from "../../../services/destination-search";
import { formatINR } from "../../../services/inr";
import {
  SerpHotelResult,
  extractHotels,
  resizeImage,
  searchHotels,
  searchHotelsFromDB,
} from "../../../services/serpApi";
import "./category-city.css";

const PAGE_SIZE = 20;

function dedupeHotels(rows: SerpHotelResult[]): SerpHotelResult[] {
  const seen = new Set<string>();
  return rows.filter((row) => {
    const key = (row.place_id || row.name || "").toLowerCase();
    if (!key || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

const PLACEHOLDER_HOTELS: SerpHotelResult[] = Array.from({ length: 6 }, (_, idx) => ({
  place_id: `placeholder-${idx}`,
  name: "Luxury Heritage Retreat & Spa",
  rating: 4.6,
  reviews: 1200,
  price: "₹12,000",
  rawPrice: 12000,
  link: "#",
  thumbnail: "",
  images: [],
  type: "Resort hotel",
  address: "Scenic Estate Road",
  amenities: ["Free Wi-Fi", "Breakfast", "Pool"],
}));

interface PropertyRowCardProps {
  hotel: SerpHotelResult;
  location: string;
}

const PropertyRowCard: React.FC<PropertyRowCardProps> = ({ hotel, location }) => {
  const displayLoc = hotel.search_location || location || "India";
  const initialPrice = formatINR(hotel.price);
  const [saved, setSaved] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [nextImgLoaded, setNextImgLoaded] = useState(false);

  const allImages = hotel.images?.length ? hotel.images : hotel.thumbnail ? [hotel.thumbnail] : [];
  const primaryImg = allImages[0];
  const nextImg = allImages.length > 1 ? allImages[1] : undefined;

  const resolvedPrice = initialPrice || "";
  const resolvedRawPrice = hotel.rawPrice || 0;
  const resolvedOrig = hotel.originalPrice || 0;
  const resolvedToken = hotel.property_token || "";
  const publishedNum = Number(resolvedPrice.replace(/[^0-9.]/g, ""));
  const mrp = resolvedPrice && resolvedOrig > publishedNum ? formatINR(resolvedOrig, "INR") : "";

  const defaultAmenities = /resort/i.test(hotel.type || "")
    ? ["Swimming Pool", "Spa & Wellness", "Free Wi-Fi"]
    : ["Free Wi-Fi", "Breakfast", "Air Conditioning"];
  const rawAmenities = hotel.amenities?.length ? hotel.amenities : defaultAmenities;
  const amenities = rawAmenities.filter(Boolean).slice(0, 3);

  const navigateToTour = (e: React.MouseEvent) => {
    if (e.defaultPrevented) return;
    if ((e.target as HTMLElement).closest(".cc-stay-heart")) return;
    e.preventDefault();
    const slug = encodeURIComponent(hotel.name);
    const priceParam = encodeURIComponent(resolvedPrice);
    const origParam = priceParam && resolvedOrig ? `&mrp=${resolvedOrig}` : "";
    const tokenParam = resolvedToken ? `&token=${encodeURIComponent(resolvedToken)}` : "";
    const locParam = encodeURIComponent(displayLoc);
    const enriched = resolvedPrice || resolvedToken
      ? {
          ...hotel,
          price: resolvedPrice || hotel.price,
          rawPrice: resolvedRawPrice,
          originalPrice: resolvedOrig,
          property_token: resolvedToken || undefined,
        }
      : hotel;
    window.history.pushState(
      { hotel: enriched, location: displayLoc },
      "",
      `/tour/${slug}?price=${priceParam}${origParam}${tokenParam}&loc=${locParam}`
    );
    window.dispatchEvent(new PopStateEvent("popstate", { state: { hotel: enriched, location: displayLoc } }));
  };

  return (
    <article
      className="cc-stay-row-card"
      onClick={navigateToTour}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
    >
      <div className="cc-stay-media">
        {primaryImg ? (
          <>
            <img src={resizeImage(primaryImg, 500)} alt={hotel.name} loading="lazy" />
            {nextImg && (
              <img
                src={resizeImage(nextImg, 500)}
                alt={`${hotel.name} preview`}
                className="cc-stay-hover-img"
                style={{ opacity: hovered && nextImgLoaded ? 1 : 0 }}
                onLoad={() => setNextImgLoaded(true)}
                onError={() => setNextImgLoaded(false)}
              />
            )}
          </>
        ) : (
          <div className="hotel-thumb-fallback">
            <i className="fa-solid fa-hotel" aria-hidden="true"></i>
            <span>{displayLoc}</span>
          </div>
        )}
        <button
          type="button"
          className={`cc-stay-heart${saved ? " is-saved" : ""}`}
          aria-label={saved ? "Remove from saved" : "Save stay"}
          onClick={(e) => {
            e.stopPropagation();
            setSaved((s) => !s);
          }}
        >
          <i className={`fa-${saved ? "solid" : "regular"} fa-heart`} aria-hidden="true"></i>
        </button>
        {allImages.length > 1 && (
          <span className="cc-stay-photos-pill">{allImages.length} Photos</span>
        )}
      </div>

      <div className="cc-stay-body">
        <div>
          <h3 className="cc-stay-title">{hotel.name}</h3>
          <div className="cc-stay-sub">
            {hotel.type || "Stay"} · {displayLoc}
          </div>
          {hotel.address && (
            <div className="cc-stay-address" title={hotel.address}>
              <i className="fa-solid fa-location-dot mr-5" style={{ color: "#84c418" }} aria-hidden="true"></i>
              {hotel.address}
            </div>
          )}
        </div>

        <div className="cc-stay-amenities">
          {amenities.map((item) => (
            <span key={item} className="cc-stay-amenity">
              <i className="fa-solid fa-check" aria-hidden="true"></i>
              {item}
            </span>
          ))}
        </div>
      </div>

      <div className="cc-stay-price-col">
        {hotel.rating > 0 ? (
          <div className="cc-rating-wrap">
            {hotel.reviews > 0 && (
              <span className="cc-rating-sub">{hotel.reviews.toLocaleString("en-IN")} Ratings</span>
            )}
            <span className="cc-rating-badge">
              <i className="fa-solid fa-star" aria-hidden="true"></i>
              {Number(hotel.rating).toFixed(1)}
            </span>
          </div>
        ) : (
          <div />
        )}

        <div>
          {resolvedPrice ? (
            <>
              {mrp && <span className="cc-price-mrp"><s>{mrp}</s></span>}
              <span className="cc-price-amount">{resolvedPrice}</span>
              <span className="cc-price-note">per night</span>
            </>
          ) : null}
          <a
            href={`/tour/${encodeURIComponent(hotel.name)}`}
            onClick={navigateToTour}
            className="cc-view-btn"
          >
            View stay
          </a>
        </div>
      </div>
    </article>
  );
};

interface CategoryCityProps {
  location?: string;
  slug?: string;
}

const catalogs = import.meta.glob<SerpHotelResult[]>("../../../../data/destination-hotels/*.json", { import: "default" });

export const CategoryCity: React.FC<CategoryCityProps> = ({ location = "Kashmir", slug }) => {
  const [hotels, setHotels] = useState<SerpHotelResult[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [loadingMore, setLoadingMore] = useState<boolean>(false);
  const [hasMore, setHasMore] = useState<boolean>(true);
  const [sortBy, setSortBy] = useState<"default" | "rating-desc" | "reviews-desc" | "name-asc">("default");
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedTypes, setSelectedTypes] = useState<string[]>([]);
  const [minRating, setMinRating] = useState<number>(0);
  const [visibleCount, setVisibleCount] = useState<number>(PAGE_SIZE);
  const sentinelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let isMounted = true;
    setLoading(true);

    const saved = catalogs["../../../../data/destination-hotels/" + slug + ".json"];
    const load = async () => {
      if (!saved) return searchHotelsFromDB({ q: location, limit: 20 });
      if (!import.meta.env.DEV) {
        try {
          const response = await fetch("/api/destination-hotels?slug=" + encodeURIComponent(slug || ""));
          if (response.ok) return (await response.json()) as SerpHotelResult[];
        } catch { /* Load the bundled catalog if D1 is offline. */ }
      }
      return saved();
    };
    const savedHotels = load().catch(() => []);
    savedHotels.then((rows) => {
      if (isMounted && rows.length) {
        setHotels(rows);
        setLoading(false);
      }
    });
    Promise.all([
      destinationSearch("hotels", location),
      savedHotels,
      searchHotels({ q: `hotels in ${location}`, currency: "INR" }).catch(() => null),
    ])
      .then(([results, savedRows, hotelsData]) => {
        const liveRates = hotelsData && !hotelsData.offline ? extractHotels(hotelsData, 20) : [];
        const live: SerpHotelResult[] = results.map((r) => ({
          place_id: r.place_id,
          name: r.title,
          images: [r.thumbnail],
          thumbnail: r.thumbnail,
          address: r.address,
          location,
          type: r.type,
          rating: r.rating ?? 0,
          reviews: r.reviews ?? 0,
          price: "",
          rawPrice: 0,
          link:
            "https://www.google.com/maps/search/?" +
            new URLSearchParams({ api: "1", query: r.title, query_place_id: r.place_id }),
        }));
        const merged = dedupeHotels([...live, ...savedRows]);
        return merged.map((h) => {
          const match = liveRates.find(
            (lr) =>
              lr.name.toLowerCase().includes(h.name.toLowerCase()) ||
              h.name.toLowerCase().includes(lr.name.toLowerCase())
          );
          if (!match) return h;
          return {
            ...h,
            price: h.price || match.price,
            rawPrice: h.rawPrice || match.rawPrice,
            property_token: h.property_token || match.property_token,
            images: Array.from(new Set([...(h.images || []), ...(match.images || [])])),
          };
        });
      })
      .then((merged) => {
        if (!isMounted) return;
        setHotels(merged);
        setHasMore(true);
      })
      .catch((err) => {
        if (isMounted) console.error("CategoryCity DB Error:", err);
      })
      .finally(() => {
        if (isMounted) setLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, [location, slug]);

  const loadMoreFromApi = useCallback(async () => {
    if (loadingMore || !hasMore) return;
    setLoadingMore(true);
    try {
      const [serpData, dbRows] = await Promise.all([
        searchHotels({ q: `hotels in ${location}` }).catch(() => null),
        searchHotelsFromDB({ q: location, limit: PAGE_SIZE, offset: hotels.length }).catch(() => []),
      ]);
      const liveRows = serpData && !serpData.offline ? extractHotels(serpData, PAGE_SIZE) : [];
      const merged = dedupeHotels([...hotels, ...liveRows, ...dbRows]);
      if (merged.length > hotels.length) {
        setHotels(merged);
        setVisibleCount((v) => v + PAGE_SIZE);
      } else {
        setHasMore(false);
      }
    } finally {
      setLoadingMore(false);
    }
  }, [loadingMore, hasMore, location, hotels]);

  useEffect(() => {
    setVisibleCount(PAGE_SIZE);
  }, [location, slug, sortBy, searchTerm, selectedTypes, minRating]);

  const typeCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const h of hotels) {
      const t = (h.type || "Hotel").trim();
      counts.set(t, (counts.get(t) || 0) + 1);
    }
    return Array.from(counts.entries()).sort((a, b) => b[1] - a[1]);
  }, [hotels]);

  const filteredHotels = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return hotels.filter((h) => {
      if (q && ![h.name, h.address, h.type].join(" ").toLowerCase().includes(q)) return false;
      if (selectedTypes.length > 0 && !selectedTypes.includes((h.type || "Hotel").trim())) return false;
      if (minRating > 0 && (h.rating || 0) < minRating) return false;
      return true;
    });
  }, [hotels, searchTerm, selectedTypes, minRating]);

  const sortedHotels = useMemo(() => {
    return [...filteredHotels].sort((a, b) => {
      if (sortBy === "rating-desc") return (b.rating || 0) - (a.rating || 0);
      if (sortBy === "reviews-desc") return (b.reviews || 0) - (a.reviews || 0);
      if (sortBy === "name-asc") return a.name.localeCompare(b.name);
      return 0;
    });
  }, [filteredHotels, sortBy]);

  const visibleHotels = sortedHotels.slice(0, visibleCount);
  const hasFilters = Boolean(searchTerm.trim() || selectedTypes.length > 0 || minRating > 0);

  useEffect(() => {
    const el = sentinelRef.current;
    if (!el || loading) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries[0]?.isIntersecting) return;
        if (visibleCount < sortedHotels.length) {
          setVisibleCount((v) => v + PAGE_SIZE);
        } else if (hasMore && !loadingMore && !hasFilters) {
          loadMoreFromApi();
        }
      },
      { rootMargin: "300px" }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [loading, loadingMore, hasMore, hasFilters, visibleCount, sortedHotels.length, loadMoreFromApi]);

  const toggleType = (t: string) => {
    setSelectedTypes((prev) => (prev.includes(t) ? prev.filter((x) => x !== t) : [...prev, t]));
  };

  const clearFilters = () => {
    setSearchTerm("");
    setSelectedTypes([]);
    setMinRating(0);
  };

  return (
    <section className="cc-showcase-section">
      <div className="container container-1350">
        <div className="row g-4">
          {/* Left Filter Sidebar */}
          <aside className="col-lg-3">
            <div className="cc-sidebar">
              <div className="cc-filter-panel">
                <div className="cc-search-box">
                  <i className="fa-solid fa-magnifying-glass" aria-hidden="true"></i>
                  <input
                    type="text"
                    className="cc-search-input"
                    placeholder={`Search in ${location}...`}
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    aria-label={`Search stays in ${location}`}
                  />
                </div>

                {hasFilters && (
                  <div className="cc-filter-group">
                    <div className="cc-filter-heading">
                      <span>Applied Filters</span>
                      <button type="button" className="cc-clear-btn" onClick={clearFilters}>
                        CLEAR
                      </button>
                    </div>
                    <div className="cc-active-chips">
                      {searchTerm.trim() && (
                        <button type="button" className="cc-active-chip" onClick={() => setSearchTerm("")}>
                          {searchTerm.trim()} ×
                        </button>
                      )}
                      {selectedTypes.map((t) => (
                        <button key={t} type="button" className="cc-active-chip" onClick={() => toggleType(t)}>
                          {t} ×
                        </button>
                      ))}
                      {minRating > 0 && (
                        <button type="button" className="cc-active-chip" onClick={() => setMinRating(0)}>
                          {minRating}+ ★ ×
                        </button>
                      )}
                    </div>
                  </div>
                )}

                {typeCounts.length > 0 && (
                  <div className="cc-filter-group">
                    <div className="cc-filter-heading">
                      <span>Property Type</span>
                    </div>
                    {typeCounts.map(([t, count]) => (
                      <label key={t} className="cc-check-row">
                        <span className="cc-check-label">
                          <input
                            type="checkbox"
                            checked={selectedTypes.includes(t)}
                            onChange={() => toggleType(t)}
                          />
                          {t}
                        </span>
                        <span className="cc-check-count">{count}</span>
                      </label>
                    ))}
                  </div>
                )}

                <div className="cc-filter-group">
                  <div className="cc-filter-heading">
                    <span>Guest Rating</span>
                  </div>
                  {[
                    { label: "4.5+ Excellent", value: 4.5 },
                    { label: "4.0+ Very Good", value: 4.0 },
                    { label: "3.5+ Good", value: 3.5 },
                  ].map((opt) => (
                    <label key={opt.value} className="cc-check-row">
                      <span className="cc-check-label">
                        <input
                          type="checkbox"
                          checked={minRating === opt.value}
                          onChange={() => setMinRating(minRating === opt.value ? 0 : opt.value)}
                        />
                        {opt.label}
                      </span>
                    </label>
                  ))}
                </div>
              </div>
            </div>
          </aside>

          {/* Right Properties Showcase */}
          <div className="col-lg-9">
            <div className="cc-main-header">
              <div>
                <h2 className="cc-main-title">
                  {sortedHotels.length} Properties in {location}
                </h2>
                <div className="cc-main-sub">
                  Showing {visibleHotels.length} of {sortedHotels.length} stays
                </div>
              </div>

              <div className="cc-sort-bar" role="tablist" aria-label="Sort stays">
                {[
                  { id: "default", label: "Recommended" },
                  { id: "rating-desc", label: "Top Rated" },
                  { id: "reviews-desc", label: "Most Reviewed" },
                  { id: "name-asc", label: "A–Z" },
                ].map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={sortBy === tab.id}
                    className={`cc-sort-tab${sortBy === tab.id ? " is-active" : ""}`}
                    onClick={() => setSortBy(tab.id as typeof sortBy)}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            <phantom-ui loading={loading || undefined} style={{ display: "block" }}>
              <div className="cc-stay-list">
                {(loading && visibleHotels.length === 0 ? PLACEHOLDER_HOTELS : visibleHotels).map((hotel) => (
                  <PropertyRowCard
                    key={hotel.place_id || hotel.name}
                    hotel={hotel}
                    location={location}
                  />
                ))}
              </div>
            </phantom-ui>

            {!loading && visibleHotels.length === 0 && (
              <div className="cc-filter-panel text-center py-4">
                <p className="mb-2 fw-semibold">No properties match your selected filters.</p>
                <button type="button" className="cc-clear-btn" onClick={clearFilters}>
                  Clear all filters
                </button>
              </div>
            )}

            {loadingMore && (
              <phantom-ui loading style={{ display: "block", marginTop: "16px" }}>
                <div className="cc-stay-list">
                  {PLACEHOLDER_HOTELS.slice(0, 3).map((hotel) => (
                    <PropertyRowCard key={`more-${hotel.place_id}`} hotel={hotel} location={location} />
                  ))}
                </div>
              </phantom-ui>
            )}

            <div ref={sentinelRef} style={{ height: "1px" }} aria-hidden="true" />
          </div>
        </div>
      </div>
    </section>
  );
};

export default CategoryCity;
