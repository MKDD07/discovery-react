import React, { useEffect, useState } from "react";
import "@aejkatappaja/phantom-ui";
import { SerpHotelResult, searchHotelsFromDB } from "../../../services/serpApi";
import DomesticCard from "../../snippets/domestic-card/domestic-card";

interface TourAreaProps {
  location?: string;
  maxCards?: number;
}

const PLACEHOLDER_STAYS: SerpHotelResult[] = Array.from({ length: 4 }, (_, idx) => ({
  place_id: `related-placeholder-${idx}`,
  name: "Curated Heritage Stay",
  rating: 4.6,
  reviews: 850,
  price: "₹9,500",
  rawPrice: 9500,
  link: "#",
  thumbnail: "",
  images: [],
  amenities: ["Free Wi-Fi", "Breakfast", "Pool"],
}));

const TourArea: React.FC<TourAreaProps> = ({
  location = "India",
  maxCards = 4,
}) => {
  const [hotels, setHotels] = useState<SerpHotelResult[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let isMounted = true;
    setLoading(true);
    setError(null);

    searchHotelsFromDB({ q: location, limit: maxCards })
      .then((results) => {
        if (!isMounted) return;
        setHotels(results);
      })
      .catch(() => {
        if (!isMounted) return;
        setError("Could not load related stays.");
      })
      .finally(() => {
        if (isMounted) setLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, [location, maxCards]);

  const locationSlug = encodeURIComponent(location.toLowerCase().replace(/\s+/g, "-"));

  const navigateAll = (e: React.MouseEvent) => {
    e.preventDefault();
    window.history.pushState({}, "", `/destination/${locationSlug}`);
    window.dispatchEvent(new PopStateEvent("popstate"));
  };

  if (!loading && !error && hotels.length === 0) return null;

  return (
    <section className="tp-tour-area pt-60 pb-60" style={{ backgroundColor: "#f8faf8", borderTop: "1px solid #edf1ee" }}>
      <div className="container container-1350">
        <div className="d-flex align-items-end justify-content-between flex-wrap gap-3 mb-30">
          <div>
            <span className="tp-section-subtitle d-inline-flex mb-10">
              <i className="fa-solid fa-compass" aria-hidden="true"></i>
              Related Stays
            </span>
            <h2 className="tp-section-title fw-600 mb-0">
              More stays in {location}
            </h2>
          </div>
          <a
            href={`/destination/${locationSlug}`}
            onClick={navigateAll}
            className="tp-btn-sm fw-600 tp-ff-inter"
            style={{
              background: "var(--tp-theme-1, #84c418)",
              color: "#fff",
              padding: "9px 18px",
              borderRadius: "999px",
              textDecoration: "none",
            }}
          >
            View all stays <i className="fa-solid fa-arrow-right ms-1" aria-hidden="true"></i>
          </a>
        </div>

        {error && (
          <div className="alert alert-danger text-center my-4" role="alert">
            {error}
          </div>
        )}

        {!error && (
          <phantom-ui loading={loading || undefined} style={{ display: "block" }}>
            <div className="row g-4">
              {(loading && hotels.length === 0 ? PLACEHOLDER_STAYS.slice(0, maxCards) : hotels).map((hotel, idx) => (
                <DomesticCard key={hotel.place_id || idx} hotel={hotel} location={location} />
              ))}
            </div>
          </phantom-ui>
        )}
      </div>
    </section>
  );
};

export default TourArea;
