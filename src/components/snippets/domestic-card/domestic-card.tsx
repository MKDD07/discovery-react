import React, { useEffect, useState } from "react";
import { formatINR } from "../../../services/inr";
import "./hotel-card.css";
import { SerpHotelResult, extractHotelDetail, resizeImage, searchHotelByName } from "../../../services/serpApi";

const AMENITY_ICONS: Array<[RegExp, string]> = [
  [/wi-?fi|internet/i, "fa-wifi"],
  [/pool|swim/i, "fa-person-swimming"],
  [/spa|wellness|massage|sauna/i, "fa-spa"],
  [/breakfast|dining|restaurant|cafe|food|bar/i, "fa-utensils"],
  [/air\s*conditioning|\bac\b|climate/i, "fa-snowflake"],
  [/parking|valet/i, "fa-square-parking"],
  [/gym|fitness/i, "fa-dumbbell"],
  [/beach|ocean|sea/i, "fa-umbrella-beach"],
  [/airport|shuttle|transfer/i, "fa-plane-arrival"],
  [/pet|dog/i, "fa-paw"],
  [/family|kid/i, "fa-children"],
  [/room\s*service|concierge|front\s*desk/i, "fa-bell-concierge"],
];

function amenityIcon(label: string): string {
  return AMENITY_ICONS.find(([re]) => re.test(label))?.[1] || "fa-check";
}

interface LivePrice {
  price: string;
  rawPrice: number;
  originalPrice?: number;
  amenities?: string[];
  images?: string[];
  property_token?: string;
}

const livePriceCache = new Map<string, Promise<LivePrice | null>>();

function fetchLiveHotelPrice(name: string, location: string): Promise<LivePrice | null> {
  const key = `${name}|${location}`.toLowerCase();
  const cached = livePriceCache.get(key);
  if (cached) return cached;

  const req = searchHotelByName(name, location)
    .then((data) => {
      if (data?.offline) return null;
      const detail = extractHotelDetail(data, name);
      if (!detail || !detail.rawPrice || detail.rawPrice <= 0) return null;
      const formatted = formatINR(detail.rawPrice, "INR");
      if (!formatted) return null;
      return {
        price: formatted,
        rawPrice: detail.rawPrice,
        originalPrice: detail.originalPrice,
        amenities: detail.amenities,
        images: detail.images,
        property_token: detail.property_token,
      };
    })
    .catch(() => null);

  livePriceCache.set(key, req);
  return req;
}

export interface DomesticCardProps {
  hotel: SerpHotelResult;
  location?: string;
  domesticSlide?: boolean;
}

export const DomesticCard: React.FC<DomesticCardProps> = ({ hotel, location = "Bangkok", domesticSlide = false }) => {

  const [candidateIdx, setCandidateIdx] = useState(0);
  const [mainImgLoaded, setMainImgLoaded] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [nextImgLoaded, setNextImgLoaded] = useState(false);
  const [saved, setSaved] = useState(false);

  // Build Google Maps link from GPS coordinates or hotel name
  const mapsUrl = hotel.gps_coordinates
    ? `https://www.google.com/maps/search/?api=1&query=${hotel.gps_coordinates.latitude},${hotel.gps_coordinates.longitude}`
    : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(hotel.name + " " + location)}`;

  const displayCardLocation = hotel.search_location || location || "India";
  const initialPrice = formatINR(hotel.price);
  const [livePrice, setLivePrice] = useState<LivePrice | null>(null);
  const [priceLoading, setPriceLoading] = useState(!initialPrice && !domesticSlide);

  // Merge DB/prop images with any extra live images so hover can show the next photo
  const baseCandidates: string[] = hotel.images && hotel.images.length > 0
    ? hotel.images
    : (hotel.thumbnail ? [hotel.thumbnail] : []);
  const candidates: string[] = [...baseCandidates];
  for (const img of livePrice?.images || []) {
    if (img && !candidates.includes(img)) candidates.push(img);
  }
  const currentCardSrc = candidateIdx < candidates.length ? candidates[candidateIdx] : undefined;
  const nextCardSrc = candidates.length > 1 ? candidates[(candidateIdx + 1) % candidates.length] : undefined;

  // 5-second timeout logic to skip image if loading takes longer than 5 seconds
  useEffect(() => {
    if (!currentCardSrc || mainImgLoaded) return;

    const timer = setTimeout(() => {
      // Image failed to load within 5 seconds, try next candidate image
      setMainImgLoaded(false);
      setCandidateIdx((prev) => prev + 1);
    }, 5000);

    return () => clearTimeout(timer);
  }, [currentCardSrc, mainImgLoaded]);

  useEffect(() => {
    if (initialPrice || domesticSlide || !hotel.name) {
      setPriceLoading(false);
      return;
    }
    let active = true;
    setPriceLoading(true);
    fetchLiveHotelPrice(hotel.name, displayCardLocation).then((res) => {
      if (!active) return;
      setLivePrice(res);
      setPriceLoading(false);
    });
    return () => {
      active = false;
    };
  }, [hotel.name, displayCardLocation, initialPrice, domesticSlide]);

  const resolvedPrice = initialPrice || livePrice?.price || "";
  const resolvedRawPrice = hotel.rawPrice || livePrice?.rawPrice || 0;
  const resolvedOriginalPrice = hotel.originalPrice || livePrice?.originalPrice || 0;
  const resolvedToken = hotel.property_token || livePrice?.property_token || "";

  const navigateToTour = (e: React.MouseEvent) => {
    if (e.defaultPrevented) return;
    // Let map link and wishlist button bubble normally
    const t = e.target as HTMLElement;
    if (t.closest(".tp-tour-media-meta") || t.closest(".tp-tour-wishlist")) return;
    e.preventDefault();
    const hotelLoc = hotel.search_location || location || "India";
    const slug = encodeURIComponent(hotel.name);
    const priceParam = encodeURIComponent(resolvedPrice);
    const origParam = priceParam && resolvedOriginalPrice ? `&mrp=${resolvedOriginalPrice}` : "";
    const tokenParam = resolvedToken ? `&token=${encodeURIComponent(resolvedToken)}` : "";
    const locParam = encodeURIComponent(hotelLoc);
    const enrichedHotel = resolvedPrice || resolvedToken
      ? {
          ...hotel,
          price: resolvedPrice || hotel.price,
          rawPrice: resolvedRawPrice,
          originalPrice: resolvedOriginalPrice,
          property_token: resolvedToken || undefined,
        }
      : hotel;
    window.history.pushState(
      { hotel: enrichedHotel, location: hotelLoc },
      "",
      `/tour/${slug}?price=${priceParam}${origParam}${tokenParam}&loc=${locParam}`
    );
    window.dispatchEvent(new PopStateEvent("popstate", { state: { hotel: enrichedHotel, location: hotelLoc } }));
  };

  const publishedAmount = Number(resolvedPrice.replace(/[^0-9.]/g, ""));
  const mrp =
    resolvedPrice && resolvedOriginalPrice > publishedAmount
      ? formatINR(resolvedOriginalPrice, "INR")
      : "";

  const defaultAmenities = /resort/i.test(hotel.type || "")
    ? ["Swimming Pool", "Spa & Wellness", "Free Wi-Fi"]
    : ["Free Wi-Fi", "Breakfast", "Air Conditioning"];
  const rawAmenities = (hotel.amenities && hotel.amenities.length > 0 ? hotel.amenities : livePrice?.amenities) || [];
  const topAmenities = (rawAmenities.length > 0 ? rawAmenities : defaultAmenities).filter(Boolean).slice(0, 3);

  return (
    <>
      <div className={domesticSlide ? "w-100" : "col-xxl-3 col-xl-4 col-lg-6 col-md-6 d-flex"}>
        <div
          className="tp-tour-item hotel-card-compact mb-20"
          onClick={navigateToTour}
          onMouseEnter={() => setHovered(true)}
          onMouseLeave={() => setHovered(false)}
          style={{ cursor: "pointer" }}
        >
          <div className="tp-tour-thumb p-relative fix">
            <a href={hotel.link} className="image" onClick={navigateToTour}>
              {currentCardSrc && !mainImgLoaded && (
                <div className="tp-skeleton-thumb position-absolute w-100 h-100 top-0 left-0"></div>
              )}
              {currentCardSrc ? (
                <>
                  <img
                    alt={hotel.name || "tour"}
                    src={resizeImage(currentCardSrc, 400)}
                    width={400}
                    height={400}
                    loading="lazy"
                    decoding="async"
                    style={{
                      opacity: mainImgLoaded ? 1 : 0,
                      transition: "opacity 0.3s ease",
                      maxWidth: "400px",
                      width: "100%",
                      height: "100%",
                      objectFit: "cover",
                    }}
                    onLoad={() => setMainImgLoaded(true)}
                    onError={() => {
                      // Try next candidate image
                      setMainImgLoaded(false);
                      setCandidateIdx((prev) => prev + 1);
                    }}
                  />
                  {nextCardSrc && (
                    <img
                      alt={`${hotel.name || "tour"} preview`}
                      src={resizeImage(nextCardSrc, 400)}
                      width={400}
                      height={400}
                      loading="lazy"
                      decoding="async"
                      className="hotel-hover-img"
                      style={{
                        opacity: hovered && nextImgLoaded ? 1 : 0,
                      }}
                      onLoad={() => setNextImgLoaded(true)}
                      onError={() => setNextImgLoaded(false)}
                    />
                  )}
                </>
              ) : (
                <div className="hotel-thumb-fallback">
                  <i className="fa-solid fa-hotel"></i>
                  <span>{displayCardLocation}</span>
                </div>
              )}
            </a>
            {hotel.rating > 0 && (
              <span
                className="hotel-rating-badge"
                aria-label={`Rated ${Number(hotel.rating).toFixed(1)} out of 5`}
              >
                <i className="fa-solid fa-star"></i>
                {Number(hotel.rating).toFixed(1)}
              </span>
            )}
            <button
              type="button"
              className={`tp-tour-wishlist${saved ? " is-saved" : ""}`}
              aria-label={saved ? "Remove from saved stays" : "Save stay"}
              aria-pressed={saved}
              onClick={(e) => {
                e.stopPropagation();
                setSaved((s) => !s);
              }}
            >
              <i className={`fa-${saved ? "solid" : "regular"} fa-heart`}></i>
            </button>
            <div className="tp-tour-media-meta">
              <a href={mapsUrl} target="_blank" rel="noreferrer" aria-label={`View ${hotel.name || 'location'} on Google Maps`}>
                <i className="fa-solid fa-map-location-dot"></i>
              </a>
            </div>
          </div>
          <div className="tp-tour-content">
            <h3 className="tp-tour-title fw-500">
              <a href={`/tour/${encodeURIComponent(hotel.name)}`} onClick={navigateToTour}>
                {hotel.name}
              </a>
            </h3>
            <div className="hotel-amenities-row">
              {topAmenities.map((item) => (
                <span key={item} className="hotel-amenity-chip">
                  <i className={`fa-solid ${amenityIcon(item)}`} aria-hidden="true"></i>
                  {item}
                </span>
              ))}
            </div>
            <div className="tp-tour-footer d-flex justify-content-between gap-2 align-items-center">
              <div className="tp-tour-price">
                {priceLoading ? (
                  <small className="hotel-price-note">Checking live rate...</small>
                ) : resolvedPrice ? (
                  <>
                    {mrp && <small className="hotel-price-note">MRP <s>{mrp}</s></small>}
                    <strong className="hotel-night-price">{resolvedPrice}</strong> <small>/ night</small>
                  </>
                ) : null}
              </div>
              <div className="tp-tour-btn flex-shrink-0">
                <a
                  href={`/tour/${encodeURIComponent(hotel.name)}`}
                  onClick={navigateToTour}
                  className="tp-btn-sm fw-500 tp-ff-inter"
                >
                  View stay
                </a>
              </div>
            </div>
          </div>
        </div>
      </div>
    </>
  );
};

export default DomesticCard;
