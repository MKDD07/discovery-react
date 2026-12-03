import { useEffect, useState } from "react";
import { destinationSearch, firstTwenty } from "../../services/destination-search";
import "../snippets/domestic-card/hotel-card.css";

interface Place {
  id: string;
  name: string;
  address: string;
  category: string;
  image: string;
  rating: number | null;
}

const snapshots = import.meta.glob<Place[]>("../../../data/destination-places/*.json", { import: "default" });

export default function DestinationPlaces({ slug, destination }: { slug: string; destination: string }) {
  const [places, setPlaces] = useState<Place[]>([]);

  useEffect(() => {
    let active = true;
    const snapshot = snapshots["../../../data/destination-places/" + slug + ".json"];
    async function load() {
      if (!import.meta.env.DEV) {
        try {
          const response = await fetch("/api/destination-places?slug=" + encodeURIComponent(slug));
          if (response.ok) return await response.json() as Place[];
        } catch { /* Use the saved import when D1 is unavailable. */ }
      }
      return snapshot ? await snapshot() : [];
    }
    const saved = load().catch(() => []);
    saved.then((rows) => { if (active) setPlaces(rows); });
    Promise.all([destinationSearch("attractions", destination), saved]).then(([results, rows]) => {
      const live = results.map((r) => ({
        id: r.place_id,
        name: r.title,
        image: r.thumbnail,
        category: r.type || "",
        address: r.address || "",
        rating: r.rating ?? null,
      }));
      if (active) setPlaces(firstTwenty([...live, ...rows], (row) => row.id));
    });
    return () => { active = false; };
  }, [slug, destination]);

  if (!places.length) return null;

  return (
    <section className="pt-60 pb-60" style={{ backgroundColor: "#f8faf8" }}>
      <div className="container container-1350">
        <div className="mb-30">
          <span className="tp-section-subtitle d-inline-block mb-10">
            <i className="fa-solid fa-compass mr-5" aria-hidden="true"></i>
            Top Attractions
          </span>
          <h2 className="tp-section-title fw-600 mb-0">Places to visit in {destination}</h2>
        </div>

        <div className="row g-4">
          {places.map((place) => {
            const mapsHref =
              "https://www.google.com/maps/search/?" +
              new URLSearchParams({ api: "1", query: place.name, query_place_id: place.id });

            return (
              <article key={place.id} className="col-xxl-3 col-xl-4 col-lg-6 col-md-6">
                <a
                  href={mapsHref}
                  target="_blank"
                  rel="noreferrer"
                  className="tp-tour-item hotel-card-compact text-decoration-none"
                >
                  <div className="tp-tour-thumb p-relative fix">
                    <div className="image">
                      {place.image ? (
                        <img src={place.image} alt={place.name} loading="lazy" decoding="async" />
                      ) : (
                        <div className="hotel-thumb-fallback">
                          <i className="fa-solid fa-landmark" aria-hidden="true"></i>
                          <span>{destination}</span>
                        </div>
                      )}
                    </div>
                    {place.rating != null && place.rating > 0 && (
                      <span className="hotel-rating-badge">
                        <i className="fa-solid fa-star" aria-hidden="true"></i>
                        {Number(place.rating).toFixed(1)}
                      </span>
                    )}
                  </div>

                  <div className="tp-tour-content">
                    <h3 className="tp-tour-title fw-500">
                      <span style={{ color: "#10241b" }}>{place.name}</span>
                    </h3>
                    {place.category && (
                      <div className="hotel-amenities-row">
                        <span className="hotel-amenity-chip">
                          <i className="fa-solid fa-map-pin" aria-hidden="true"></i>
                          {place.category}
                        </span>
                      </div>
                    )}
                    {place.address && (
                      <div className="hotel-address-line" title={place.address}>
                        {place.address}
                      </div>
                    )}
                    <div className="tp-tour-footer d-flex justify-content-between align-items-center">
                      <span className="text-muted" style={{ fontSize: "0.78rem" }}>
                        <i className="fa-solid fa-location-dot mr-5" style={{ color: "#84c418" }} aria-hidden="true"></i>
                        {destination}
                      </span>
                      <span className="tp-btn-sm fw-500 tp-ff-inter" style={{
                        background: "var(--tp-theme-1, #84c418)",
                        color: "#fff",
                        padding: "6px 12px",
                        borderRadius: "999px",
                        fontSize: "0.78rem",
                      }}>
                        Open Maps
                      </span>
                    </div>
                  </div>
                </a>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
