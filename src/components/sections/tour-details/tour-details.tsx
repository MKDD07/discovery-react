import React, { useEffect, useState, useMemo } from "react";
import {
  MapPin,
  Star,
  Users,
  Clock,
  Globe,
  Wifi,
  Utensils,
  Car,
  Dumbbell,
  Waves,
  BedDouble,
  ConciergeBell,
  Plane,
  CheckCircle2,
  XCircle,
  ChevronLeft,
  ChevronRight,
  Share2,
  Heart,
  Navigation,
  ExternalLink,
  ShieldCheck,
  Sparkles,
  Calendar as CalendarIcon,
  Plus,
  Minus,
  Receipt,
  CreditCard,
  Percent,
  X,
} from "lucide-react";
import { Swiper, SwiperSlide } from "swiper/react";
import { Navigation as SwiperNav, Keyboard } from "swiper/modules";
import "swiper/css";
import "swiper/css/navigation";
import SerpAPI, {
  SerpHotelDetail,
  extractHotelDetail,
  resizeImage,
  searchGoogleMapsPhotos,
  searchHotelByName,
  searchHotelByPropertyToken,
  searchHotels,
  searchHotelsFromDB,
} from "../../../services/serpApi";
import Button from "../../snippets/button";
import "./tour-details.css";

interface TourDetailsProps {
  tourName?: string;
  location?: string;
  cardPrice?: string;
  cardOriginalPrice?: number;
  initialHotel?: any;
}

/* ── Amenity → Lucide icon map ──────────────────────────────────────── */
const amenityIcon = (name: any): React.ReactNode => {
  const str = typeof name === "string" ? name : (name?.name || name?.amenity || String(name || ""));
  const n = str.toLowerCase();
  if (n.includes("wifi") || n.includes("wi-fi") || n.includes("internet"))
    return <Wifi size={15} className="tp-stay-amenity-icon" />;
  if (n.includes("pool") || n.includes("swim"))
    return <Waves size={15} className="tp-stay-amenity-icon" />;
  if (n.includes("gym") || n.includes("fitness"))
    return <Dumbbell size={15} className="tp-stay-amenity-icon" />;
  if (
    n.includes("restaurant") ||
    n.includes("breakfast") ||
    n.includes("food") ||
    n.includes("dining") ||
    n.includes("bar")
  )
    return <Utensils size={15} className="tp-stay-amenity-icon" />;
  if (n.includes("parking") || n.includes("car"))
    return <Car size={15} className="tp-stay-amenity-icon" />;
  if (
    n.includes("airport") ||
    n.includes("transfer") ||
    n.includes("shuttle") ||
    n.includes("taxi")
  )
    return <Plane size={15} className="tp-stay-amenity-icon" />;
  if (n.includes("room service") || n.includes("concierge") || n.includes("butler") || n.includes("front desk"))
    return <ConciergeBell size={15} className="tp-stay-amenity-icon" />;
  if (
    n.includes("spa") ||
    n.includes("massage") ||
    n.includes("wellness") ||
    n.includes("sauna")
  )
    return <Sparkles size={15} className="tp-stay-amenity-icon" />;
  return <BedDouble size={15} className="tp-stay-amenity-icon" />;
};

/* ── Star row ────────────────────────────────────────────────────────── */
const StarRow: React.FC<{ rating: number; size?: number }> = ({
  rating,
  size = 13,
}) => (
  <span className="d-inline-flex gap-1 align-items-center">
    {[1, 2, 3, 4, 5].map((s) => (
      <Star
        key={s}
        size={size}
        fill={s <= Math.round(rating) ? "#f59e0b" : "none"}
        style={{ color: s <= Math.round(rating) ? "#f59e0b" : "#d1d5db" }}
      />
    ))}
  </span>
);

/* ── Hotel gallery uses real property images only (no generic fallback images) ── */

/* ── Pre-check Image Reachability Fast ────────────────────────────────── */
function checkImageReachable(url: string, timeoutMs = 3000): Promise<boolean> {
  return new Promise((resolve) => {
    if (!url || typeof url !== "string" || !url.startsWith("http")) {
      return resolve(false);
    }
    const img = new Image();
    let timer: any = null;

    img.onload = () => {
      clearTimeout(timer);
      if (img.naturalWidth > 10 && img.naturalHeight > 10) {
        resolve(true);
      } else {
        resolve(false);
      }
    };

    img.onerror = () => {
      clearTimeout(timer);
      resolve(false);
    };

    timer = setTimeout(() => {
      img.src = "";
      resolve(false);
    }, timeoutMs);

    img.src = url;
  });
}

/* ── Skeleton loader ────────────────────────────────────────────────── */
const TourDetailSkeleton: React.FC = () => (
  <div className="py-4">
    <div
      className="bg-light rounded-4 mb-4"
      style={{ height: "380px", animation: "pulse 1.5s infinite" }}
    />
    <div
      className="bg-light rounded-3 mb-3"
      style={{ height: "28px", width: "45%", animation: "pulse 1.5s infinite" }}
    />
    <div
      className="bg-light rounded-2 mb-4"
      style={{ height: "18px", width: "30%", animation: "pulse 1.5s infinite" }}
    />
  </div>
);

const TourDetails: React.FC<TourDetailsProps> = ({
  tourName = "Tour Details",
  location = "India",
  cardPrice,
  cardOriginalPrice,
  initialHotel,
}) => {
  const [hotel, setHotel] = useState<SerpHotelDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeImg, setActiveImg] = useState(0);
  const [wishlist, setWishlist] = useState(false);
  const [failedImages, setFailedImages] = useState<string[]>([]);

  // Gallery Swiper Modal State
  const [isGalleryModalOpen, setIsGalleryModalOpen] = useState(false);
  const [modalActiveIndex, setModalActiveIndex] = useState(0);
  const [swiperInstance, setSwiperInstance] = useState<any>(null);

  // Lock body scroll and listen for Escape key when modal is open
  useEffect(() => {
    if (isGalleryModalOpen) {
      document.body.style.overflow = "hidden";
      const handleKeyDown = (e: KeyboardEvent) => {
        if (e.key === "Escape") {
          setIsGalleryModalOpen(false);
        }
      };
      window.addEventListener("keydown", handleKeyDown);
      return () => {
        document.body.style.overflow = "";
        window.removeEventListener("keydown", handleKeyDown);
      };
    } else {
      document.body.style.overflow = "";
    }
  }, [isGalleryModalOpen]);

  // Real-time booking configuration state
  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  const defaultCheckIn = tomorrow.toISOString().split("T")[0];

  const threeDaysLater = new Date();
  threeDaysLater.setDate(threeDaysLater.getDate() + 3);
  const defaultCheckOut = threeDaysLater.toISOString().split("T")[0];

  const [checkInDate, setCheckInDate] = useState<string>(defaultCheckIn);
  const [checkOutDate, setCheckOutDate] = useState<string>(defaultCheckOut);
  const [adults, setAdults] = useState<number>(2);
  const [children, setChildren] = useState<number>(0);
  const [activeToken, setActiveToken] = useState<string>(initialHotel?.property_token || "");
  const [rooms, setRooms] = useState<number>(1);
  const [isUpdatingPrice, setIsUpdatingPrice] = useState<boolean>(false);

  useEffect(() => {
    let mounted = true;
    setLoading(true);
    setActiveImg(0);

    const initialRawPrice = cardPrice ? parseInt(cardPrice.replace(/[^0-9]/g, ""), 10) : 0;
    const initialAmenities = (initialHotel?.amenities || [])
      .map((a: any) => (typeof a === "string" ? a : (a?.name || a?.amenity || "")))
      .filter(Boolean);

    // Always seed immediately with URL params / initialHotel so page is never blank
    setHotel({
      name: initialHotel?.name || tourName,
      rating: initialHotel?.rating || 4.5,
      reviews: initialHotel?.reviews || 0,
      price: cardPrice || initialHotel?.price || (initialRawPrice ? (isDollar ? `$${initialRawPrice}` : `₹${initialRawPrice}`) : ""),
      rawPrice: initialHotel?.rawPrice || initialRawPrice || 0,
      originalPrice: cardOriginalPrice || initialHotel?.originalPrice,
      link: initialHotel?.link || "#",
      thumbnail: initialHotel?.thumbnail || "",
      images:
        initialHotel?.images ||
        (initialHotel?.thumbnail ? [initialHotel.thumbnail] : []),
      gps_coordinates: initialHotel?.gps_coordinates,
      description: initialHotel?.description || initialHotel?.ranking || "",
      amenities: initialAmenities.length > 0 ? initialAmenities : [
        "High-Speed Wi-Fi",
        "Infinity Swimming Pool",
        "Fine Dining & Breakfast",
        "Luxury Spa & Wellness",
        "24/7 Room Service",
        "Valet Parking",
        "Fitness Center",
        "Airport Transfers",
      ],
      address: initialHotel?.address || location || "",
      website: initialHotel?.website || "",
      phone: initialHotel?.phone || "",
      duration: "2 Nights / 3 Days",
      groupSize: "1 – 8 guests",
      languages: ["English", "Hindi"],
      cancellation: "Free cancellation up to 24 hours before check-in",
      included: [
        "Deluxe accommodation",
        "Daily buffet breakfast",
        "Complimentary high-speed Wi-Fi",
        "Swimming pool & leisure area access",
        "Welcome beverage on arrival",
      ],
      excluded: [
        "Flight & train fares",
        "Personal expenses & mini bar charges",
        "Optional sightseeing tickets",
        "Travel insurance",
      ],
      highlights: initialAmenities.slice(0, 4),
    });

    // Enrich from DB + Live Google Hotels API in parallel
    const placeId = initialHotel?.place_id || "";
    const dbPromise = searchHotelsFromDB({ q: tourName, placeId, limit: 1 })
      .then((results) => {
        if (!mounted || results.length === 0) return;
        const h = results[0];
        const cleanAmenities = (h.amenities || [])
          .map((a: any) => (typeof a === "string" ? a : (a?.name || a?.amenity || "")))
          .filter(Boolean);

        setHotel((prev) => ({
          ...(prev ?? {}),
          name: h.name || tourName,
          rating: h.rating || prev?.rating || 4.5,
          reviews: h.reviews || prev?.reviews || 0,
          price: cardPrice || h.price || prev?.price || "",
          rawPrice: h.rawPrice || prev?.rawPrice || initialRawPrice || 0,
          originalPrice: cardOriginalPrice || h.originalPrice || prev?.originalPrice,
          link: h.link || prev?.link || "#",
          thumbnail: h.thumbnail || prev?.thumbnail || "",
          images: (h.images?.length ? h.images : prev?.images) || [],
          gps_coordinates: h.gps_coordinates || prev?.gps_coordinates,
          description: h.description || prev?.description || h.address || "",
          amenities: cleanAmenities.length > 0 ? cleanAmenities : (prev?.amenities || []),
          address: h.address || prev?.address || "",
          website: h.website || prev?.website || "",
          phone: h.phone || prev?.phone || "",
          duration: prev?.duration || "2 Nights / 3 Days",
          groupSize: prev?.groupSize || "1 – 8 guests",
          languages: prev?.languages || ["English", "Hindi"],
          cancellation: prev?.cancellation || "Free cancellation up to 24 hours before check-in",
          included: prev?.included || [
            "Deluxe accommodation",
            "Daily buffet breakfast",
            "Complimentary high-speed Wi-Fi",
            "Swimming pool & leisure area access",
            "Welcome beverage on arrival"
          ],
          excluded: prev?.excluded || [
            "Flight & train fares",
            "Personal expenses & mini bar charges",
            "Optional sightseeing tickets",
            "Travel insurance"
          ],
          highlights: cleanAmenities.slice(0, 4).length > 0 ? cleanAmenities.slice(0, 4) : (prev?.highlights || []),
        } as SerpHotelDetail));
      })
      .catch((err) => {
        console.error("DB Hotel fetch failed:", err);
      });

    const applyTokenDetail = (detail: SerpHotelDetail) => {
      if (!mounted) return;
      if (detail.property_token) setActiveToken(detail.property_token);
      setHotel((prev) => ({
        ...(prev ?? {}),
        property_token: detail.property_token || prev?.property_token,
        name: detail.name || prev?.name || tourName,
        rating: detail.rating || prev?.rating || 4.5,
        reviews: detail.reviews || prev?.reviews || 0,
        price: detail.rawPrice > 0 ? detail.price : (prev?.price || ""),
        rawPrice: detail.rawPrice > 0 ? detail.rawPrice : (prev?.rawPrice || 0),
        originalPrice: detail.originalPrice || prev?.originalPrice,
        link: detail.link || prev?.link || "#",
        thumbnail: detail.thumbnail || prev?.thumbnail || "",
        images: Array.from(new Set([...(detail.images || []), ...(prev?.images || [])])),
        gps_coordinates: detail.gps_coordinates || prev?.gps_coordinates,
        description: detail.description || prev?.description || "",
        amenities: detail.amenities?.length ? detail.amenities : (prev?.amenities || []),
        type: detail.type || prev?.type,
        address: detail.address || prev?.address || "",
        phone: detail.phone || prev?.phone || "",
        website: detail.website || prev?.website || "",
        check_in_time: detail.check_in_time || prev?.check_in_time,
        check_out_time: detail.check_out_time || prev?.check_out_time,
        nearby_places: detail.nearby_places?.length ? detail.nearby_places : prev?.nearby_places,
        included: detail.included?.length ? detail.included : prev?.included,
        excluded: detail.excluded?.length ? detail.excluded : prev?.excluded,
        highlights: detail.highlights?.length ? detail.highlights : prev?.highlights,
        cancellation: detail.cancellation || prev?.cancellation,
      } as SerpHotelDetail));
    };

    const seedToken = initialHotel?.property_token || "";
    if (seedToken) setActiveToken(seedToken);

    const livePromise = (
      seedToken
        ? searchHotelByPropertyToken(seedToken, tourName, location, checkInDate, checkOutDate, adults)
        : searchHotelByName(tourName, location)
    )
      .then(async (data) => {
        if (!mounted || data?.offline) return;
        const detail = extractHotelDetail(data, tourName);
        if (!detail) return;
        applyTokenDetail(detail);

        // If we started from a list search and discovered a property_token, fetch the dedicated property-token API data
        if (!seedToken && detail.property_token) {
          const tokenData = await searchHotelByPropertyToken(
            detail.property_token,
            tourName,
            location,
            checkInDate,
            checkOutDate,
            adults
          );
          if (!mounted || tokenData?.offline) return;
          const fullDetail = extractHotelDetail(tokenData, tourName);
          if (fullDetail) applyTokenDetail(fullDetail);
        }
      })
      .catch(() => {});

    const mapsPhotosPromise = searchGoogleMapsPhotos(
      tourName,
      initialHotel?.address || location,
      placeId || undefined
    )
      .then((urls) => {
        if (!mounted || urls.length === 0) return;
        setHotel((prev) =>
          prev
            ? {
                ...prev,
                images: Array.from(new Set([...(prev.images || []), ...urls])),
                thumbnail: prev.thumbnail || urls[0],
              }
            : prev
        );
      })
      .catch(() => {});

    Promise.all([dbPromise, livePromise, mapsPhotosPromise]).finally(() => {
      if (mounted) setLoading(false);
    });

    return () => {
      mounted = false;
    };
  }, [tourName, location, cardPrice, cardOriginalPrice, initialHotel]);

  // Determine currency symbol
  const isDollar = useMemo(() => {
    return (cardPrice || "").startsWith("$") || (hotel?.price || "").startsWith("$");
  }, [cardPrice, hotel?.price]);

  const formatPrice = (amount: number) => {
    return isDollar ? `$${amount.toLocaleString()}` : `₹${amount.toLocaleString("en-IN")}`;
  };

  // Extract nightly room rate from live hotel data or cardPrice (0 when unavailable)
  const nightlyRate = useMemo(() => {
    if (hotel?.rawPrice && hotel.rawPrice > 0) return hotel.rawPrice;
    if (cardPrice) {
      const parsed = parseInt(cardPrice.replace(/[^0-9]/g, ""), 10);
      if (!isNaN(parsed) && parsed > 0) return parsed;
    }
    return 0;
  }, [cardPrice, hotel?.rawPrice]);

  // Calculate number of nights
  const numberOfNights = useMemo(() => {
    try {
      const d1 = new Date(checkInDate);
      const d2 = new Date(checkOutDate);
      const diffTime = d2.getTime() - d1.getTime();
      const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
      return diffDays > 0 ? diffDays : 1;
    } catch {
      return 2;
    }
  }, [checkInDate, checkOutDate]);

  // Real-time hospitality calculation: room tariff × nights × rooms + extra guests + Indian GST slab
  const calculation = useMemo(() => {
    const extraAdults = Math.max(0, adults - rooms * 2);
    const extraAdultRate = Math.round(nightlyRate * 0.3);
    const extraChildRate = Math.round(nightlyRate * 0.2);
    const roomCharge = rooms * nightlyRate * numberOfNights;
    const extraGuestCharge =
      (extraAdults * extraAdultRate + children * extraChildRate) * numberOfNights;
    const subtotal = roomCharge + extraGuestCharge;
    const gstRate = nightlyRate > 7500 ? 0.18 : 0.12;
    const gstAmount = Math.round(subtotal * gstRate);
    const finalTotal = subtotal + gstAmount;

    return {
      nightlyRate,
      extraAdults,
      extraAdultRate,
      extraChildRate,
      roomCharge,
      extraGuestCharge,
      subtotal,
      gstRate,
      gstAmount,
      finalTotal,
    };
  }, [nightlyRate, rooms, adults, children, numberOfNights]);

  // Refresh live Google Hotels rate when check-in / check-out / guest count changes
  const refreshLiveRate = (nextIn = checkInDate, nextOut = checkOutDate, nextAdults = adults) => {
    setIsUpdatingPrice(true);
    const q = location && !tourName.toLowerCase().includes(location.toLowerCase())
      ? `${tourName} ${location}`
      : tourName;
    const req = activeToken
      ? searchHotelByPropertyToken(activeToken, tourName, location, nextIn, nextOut, nextAdults)
      : searchHotels({
          q,
          check_in: nextIn,
          check_out: nextOut,
          adults: nextAdults,
          currency: "INR",
        });
    req
      .then((data) => {
        if (data?.offline) return;
        const detail = extractHotelDetail(data, tourName);
        if (detail && detail.rawPrice > 0) {
          setHotel((prev) =>
            prev
              ? {
                  ...prev,
                  price: detail.price,
                  rawPrice: detail.rawPrice,
                  originalPrice: detail.originalPrice,
                }
              : prev
          );
        }
      })
      .catch(() => {})
      .finally(() => setIsUpdatingPrice(false));
  };

  const displayPrice =
    nightlyRate > 0 ? formatPrice(nightlyRate) : (hotel?.price || cardPrice || "");
  const displayOriginalPrice = cardOriginalPrice || hotel?.originalPrice;
  const images = useMemo(() => {
    const candidates = Array.from(
      new Set(
        [...(hotel?.images || []), hotel?.thumbnail].filter(
          (u): u is string => Boolean(u && typeof u === "string" && u.startsWith("http"))
        )
      )
    );
    return candidates.filter((u) => !failedImages.includes(u));
  }, [hotel?.images, hotel?.thumbnail, failedImages]);

  const mapsUrl = hotel?.gps_coordinates
    ? `https://www.google.com/maps/search/?api=1&query=${hotel.gps_coordinates.latitude},${hotel.gps_coordinates.longitude}`
    : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
        (hotel?.name || tourName) + " " + location
      )}`;

  return (
    <>
      {/* tp-tour-details-area-start */}
      <div className="tp-tour-details-area pt-20 pb-70">
        <div className="container container-1350">
          {loading && !hotel && <TourDetailSkeleton />}

          {hotel && (
            <div className="tp-tour-details">
              {/* ── Top Header Section ────────────────────────────────── */}
              <div className="tp-tour-details-top">
                <div className="row align-items-end g-3">
                  <div className="col-lg-8">
                    <div className="tp-tour-details-eyebrow">
                      <span className="tp-section-subtitle mb-0">
                        <Sparkles size={12} />
                        {hotel.type || "Curated Stay"}
                      </span>
                      <span className="tp-tour-details-loc">
                        <MapPin size={14} /> {hotel.address || location}
                      </span>
                    </div>

                    <h1 className="tp-tour-details-heading">{hotel.name}</h1>

                    <div className="tp-tour-meta-pills">
                      <span className="tp-tour-meta-pill is-rating">
                        <Star size={13} fill="#f59e0b" color="#f59e0b" />
                        {hotel.rating.toFixed(1)}
                        {hotel.reviews > 0 && (
                          <span className="fw-normal text-muted">
                            ({hotel.reviews.toLocaleString("en-IN")} reviews)
                          </span>
                        )}
                      </span>
                      <span className="tp-tour-meta-pill">
                        <Clock size={13} /> {numberOfNights} Nights / {numberOfNights + 1} Days
                      </span>
                      <span className="tp-tour-meta-pill">
                        <Users size={13} /> {rooms} {rooms === 1 ? "Room" : "Rooms"} · {adults + children} Guests
                      </span>
                    </div>
                  </div>

                  {/* Actions buttons using theme styles */}
                  <div className="col-lg-4 text-lg-end">
                    <div className="d-inline-flex align-items-center gap-2">
                      <button
                        type="button"
                        className="tp-tour-action-pill"
                        onClick={() => {
                          if (navigator.share) {
                            navigator
                              .share({
                                title: hotel.name,
                                url: window.location.href,
                              })
                              .catch(() => {});
                          } else {
                            navigator.clipboard.writeText(window.location.href);
                            alert("Link copied!");
                          }
                        }}
                      >
                        <Share2 size={14} /> Share
                      </button>
                      <button
                        type="button"
                        className={`tp-tour-action-pill${wishlist ? " is-saved" : ""}`}
                        onClick={() => setWishlist(!wishlist)}
                      >
                        <Heart
                          size={14}
                          fill={wishlist ? "currentColor" : "none"}
                        />
                        {wishlist ? "Saved" : "Save"}
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              {/* ── Theme Gallery Showcase ────────────────────────────── */}
              {images.length > 0 && (
                <div
                  className={`tp-tour-gallery-bento mb-35 count-${Math.min(images.length, 5)}`}
                >
                  <div
                    className="tp-tour-gallery-stage p-relative cursor-pointer"
                    onClick={() => {
                      setModalActiveIndex(activeImg);
                      setIsGalleryModalOpen(true);
                    }}
                  >
                    <img
                      src={resizeImage(images[activeImg] || images[0], 1000)}
                      alt={hotel.name}
                      key={activeImg}
                      loading="eager"
                      fetchPriority="high"
                      onError={() => {
                        const bad = images[activeImg];
                        if (bad) setFailedImages((prev) => [...prev, bad]);
                        setActiveImg(0);
                      }}
                    />
                    {images.length > 1 && (
                      <>
                        <button
                          type="button"
                          className="tp-tour-gallery-btn position-absolute start-0 top-50 translate-middle-y ms-3"
                          aria-label="Previous image"
                          onClick={(e) => {
                            e.stopPropagation();
                            setActiveImg((p) =>
                              p === 0 ? images.length - 1 : p - 1
                            );
                          }}
                        >
                          <ChevronLeft size={20} />
                        </button>
                        <button
                          type="button"
                          className="tp-tour-gallery-btn position-absolute end-0 top-50 translate-middle-y me-3"
                          aria-label="Next image"
                          onClick={(e) => {
                            e.stopPropagation();
                            setActiveImg((p) =>
                              p === images.length - 1 ? 0 : p + 1
                            );
                          }}
                        >
                          <ChevronRight size={20} />
                        </button>
                      </>
                    )}
                    <span className="tp-tour-gallery-counter">
                      {activeImg + 1} / {images.length}
                    </span>
                    <a
                      href={mapsUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="tp-tour-gallery-map-badge"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <Navigation size={13} style={{ color: "var(--tp-theme-1)" }} /> Map View
                    </a>
                  </div>

                  {images.length > 1 && (
                    <div
                      className={`tp-tour-gallery-thumb-grid thumbs-${Math.min(images.length - 1, 4)}`}
                    >
                      {images.slice(1, 5).map((img, idx) => {
                        const realIdx = idx + 1;
                        const isLast = idx === 3 && images.length > 5;
                        return (
                          <div
                            key={realIdx}
                            className={`tp-tour-gallery-thumb-item ${
                              activeImg === realIdx ? "is-active" : ""
                            }`}
                            onClick={() => {
                              if (isLast) {
                                setModalActiveIndex(realIdx);
                                setIsGalleryModalOpen(true);
                              } else {
                                setActiveImg(realIdx);
                              }
                            }}
                          >
                            <img
                              src={resizeImage(img, 500)}
                              alt={`Hotel view ${realIdx}`}
                              loading="eager"
                              onError={() => {
                                setFailedImages((prev) => [...prev, img]);
                              }}
                            />
                            {isLast && (
                              <div
                                className="tp-tour-gallery-more-overlay"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setModalActiveIndex(realIdx);
                                  setIsGalleryModalOpen(true);
                                }}
                              >
                                <span>+{images.length - 5}</span>
                                <span style={{ fontSize: "11px", opacity: 0.85 }}>More Photos</span>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {/* ── Swiper Fullscreen Gallery Lightbox Modal ─────────── */}
              {isGalleryModalOpen && (
                <div
                  className="tp-gallery-modal-overlay"
                  onClick={() => setIsGalleryModalOpen(false)}
                >
                  {/* Modal Header */}
                  <div
                    className="tp-gallery-modal-header"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <div className="d-flex align-items-center gap-3">
                      <h4 className="tp-gallery-modal-title">{hotel.name}</h4>
                      <span className="tp-gallery-modal-counter">
                        {modalActiveIndex + 1} / {images.length}
                      </span>
                    </div>
                    <button
                      type="button"
                      className="tp-gallery-modal-close"
                      aria-label="Close modal"
                      onClick={() => setIsGalleryModalOpen(false)}
                    >
                      <X size={20} />
                    </button>
                  </div>

                  {/* Modal Body with Swiper */}
                  <div
                    className="tp-gallery-modal-body"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <Swiper
                      modules={[SwiperNav, Keyboard]}
                      initialSlide={modalActiveIndex}
                      spaceBetween={30}
                      slidesPerView={1}
                      keyboard={{ enabled: true }}
                      navigation={{
                        prevEl: ".tp-gallery-modal-arrow-prev",
                        nextEl: ".tp-gallery-modal-arrow-next",
                      }}
                      onSwiper={(s) => setSwiperInstance(s)}
                      onSlideChange={(swiper) => {
                        setModalActiveIndex(swiper.activeIndex);
                        setActiveImg(swiper.activeIndex);
                      }}
                      className="tp-gallery-swiper"
                    >
                      {images.map((img, i) => (
                        <SwiperSlide key={i}>
                          <img
                            src={resizeImage(img, 1000)}
                            alt={`${hotel.name} - photo ${i + 1}`}
                            loading="eager"
                            onError={() => {
                              setFailedImages((prev) => [...prev, img]);
                            }}
                          />
                        </SwiperSlide>
                      ))}
                    </Swiper>

                    {/* Modal Navigation Arrows */}
                    <button
                      type="button"
                      className="tp-gallery-modal-arrow-prev"
                      aria-label="Previous slide"
                    >
                      <ChevronLeft size={24} />
                    </button>
                    <button
                      type="button"
                      className="tp-gallery-modal-arrow-next"
                      aria-label="Next slide"
                    >
                      <ChevronRight size={24} />
                    </button>
                  </div>

                  {/* Modal Bottom Thumbnail Strip */}
                  <div
                    className="tp-gallery-modal-thumbs"
                    onClick={(e) => e.stopPropagation()}
                  >
                    {images.map((img, i) => (
                      <div
                        key={i}
                        className={`tp-gallery-modal-thumb-strip ${
                          modalActiveIndex === i ? "is-active" : ""
                        }`}
                        onClick={() => {
                          setModalActiveIndex(i);
                          setActiveImg(i);
                          swiperInstance?.slideTo(i);
                        }}
                      >
                        <img
                          src={resizeImage(img, 200)}
                          alt={`Thumb ${i + 1}`}
                          loading="eager"
                          onError={() => {
                            setFailedImages((prev) => [...prev, img]);
                          }}
                        />
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* ── Main Layout Content + Interactive Booking Sidebar ─── */}
              <div className="row g-4">
                {/* Left: Tour Details Content */}
                <div className="col-lg-7">
                  {/* Overview Card */}
                  <div className="tp-stay-section-card">
                    <h4 className="tp-stay-section-title">
                      <Sparkles size={16} className="text-dark opacity-75" /> Stay Overview
                    </h4>
                    <p className="tp-stay-desc">
                      {hotel.description ||
                        `Discover an unforgettable retreat at ${hotel.name}. Positioned strategically in ${location}, this property blends modern comfort with world-class hospitality and close access to key attractions.`}
                    </p>

                    {/* Quick Info Grid */}
                    <div className="tp-stay-info-grid">
                      <div className="tp-stay-info-item">
                        <Clock size={16} className="tp-stay-info-icon" />
                        <div className="tp-stay-info-label">Check-in</div>
                        <div className="tp-stay-info-value">
                          {hotel.check_in_time || "12:00 PM"}
                        </div>
                      </div>
                      <div className="tp-stay-info-item">
                        <Clock size={16} className="tp-stay-info-icon" />
                        <div className="tp-stay-info-label">Check-out</div>
                        <div className="tp-stay-info-value">
                          {hotel.check_out_time || "11:00 AM"}
                        </div>
                      </div>
                      <div className="tp-stay-info-item">
                        <Users size={16} className="tp-stay-info-icon" />
                        <div className="tp-stay-info-label">Guests</div>
                        <div className="tp-stay-info-value">
                          {adults} {adults === 1 ? "Adult" : "Adults"}
                          {children > 0 ? `, ${children} ${children === 1 ? "Child" : "Children"}` : ""}
                        </div>
                      </div>
                      <div className="tp-stay-info-item">
                        <Globe size={16} className="tp-stay-info-icon" />
                        <div className="tp-stay-info-label">Languages</div>
                        <div className="tp-stay-info-value">
                          English, Hindi
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Luxury Amenities Grid */}
                  <div className="tp-stay-section-card">
                    <h4 className="tp-stay-section-title">
                      Featured Amenities & Highlights
                    </h4>
                    <div className="tp-stay-amenity-grid">
                      {(hotel.amenities && hotel.amenities.length > 0
                        ? hotel.amenities.map((a: any) => (typeof a === "string" ? a : (a?.name || a?.amenity || ""))).filter(Boolean)
                        : [
                            "High-Speed Wi-Fi",
                            "Infinity Swimming Pool",
                            "Fine Dining & Breakfast",
                            "Luxury Spa & Wellness",
                            "24/7 Room Service",
                            "Valet Parking",
                            "Fitness Center",
                            "Airport Transfers",
                            "Air Conditioning",
                          ]
                      ).map((amenity: string, idx: number) => (
                        <div key={`${amenity}-${idx}`} className="tp-stay-amenity-item">
                          {amenityIcon(amenity)}
                          <span className="tp-stay-amenity-text">{amenity}</span>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Included / Excluded Details */}
                  <div className="tp-stay-section-card">
                    <h4 className="tp-stay-section-title">
                      Inclusions & Exclusions
                    </h4>
                    <div className="row g-3">
                      <div className="col-md-6">
                        <div className="tp-stay-plan-box">
                          <h6 className="tp-stay-plan-title text-dark">
                            <CheckCircle2 size={15} className="text-dark opacity-75" /> Included in Plan
                          </h6>
                          <ul className="tp-stay-plan-list">
                            {(
                              hotel.included || [
                                "Comfortable room stay",
                                "Daily complimentary breakfast",
                                "High-speed Wi-Fi",
                                "Access to hotel amenities",
                              ]
                            ).map((item) => (
                              <li key={item} className="tp-stay-plan-item">
                                <CheckCircle2 size={14} />
                                <span>{item}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      </div>

                      <div className="col-md-6">
                        <div className="tp-stay-plan-box">
                          <h6 className="tp-stay-plan-title text-dark">
                            <XCircle size={15} className="text-dark opacity-75" /> Not Included
                          </h6>
                          <ul className="tp-stay-plan-list">
                            {(
                              hotel.excluded || [
                                "Flight / transport charges",
                                "Personal expenses & shopping",
                                "Optional activity charges",
                                "Insurance cover",
                              ]
                            ).map((item) => (
                              <li key={item} className="tp-stay-plan-item">
                                <XCircle size={14} />
                                <span>{item}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Nearby Landmarks & Transit (from live hotel detail) */}
                  {hotel.nearby_places && hotel.nearby_places.length > 0 && (
                    <div className="mb-35">
                      <h4 className="tp-stay-section-title">
                        Nearby Landmarks &amp; Transit
                      </h4>
                      <div className="row g-2">
                        {hotel.nearby_places.slice(0, 6).map((np, i) => (
                          <div key={i} className="col-sm-6">
                            <div className="p-3 rounded-3 border bg-light-subtle d-flex justify-content-between align-items-center gap-2">
                              <span className="fw-medium text-dark small text-truncate">{np.name}</span>
                              {np.transportations?.[0] && (
                                <span className="badge bg-white text-dark border flex-shrink-0" style={{ fontSize: "11px" }}>
                                  {np.transportations[0].duration} {np.transportations[0].type}
                                </span>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Free Cancellation Banner */}
                  <div className="tp-stay-policy-banner">
                    <ShieldCheck size={22} className="text-dark opacity-75 flex-shrink-0" />
                    <div>
                      <div className="tp-stay-policy-title">
                        Free Cancellation
                      </div>
                      <p className="tp-stay-policy-desc">
                        {hotel.cancellation ||
                          "Free cancellation up to 24 hours before your check-in date. No hidden fees."}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Right: Real-time Interactive Booking & Price Calculation Sidebar */}
                <div className="col-lg-5">
                  <div className="tp-stay-sidebar-sticky">
                    <div className="tp-stay-booking-card">
                      {/* Price Section */}
                      <div className="tp-stay-price-header">
                        <div className="tp-stay-price-label">
                          {isUpdatingPrice ? "Updating live rate..." : "Live nightly room rate"}
                        </div>
                        <div className="d-flex align-items-baseline gap-2">
                          <span className="tp-stay-new-price">
                            {nightlyRate > 0 ? displayPrice : loading ? "Checking..." : "On Request"}
                          </span>
                          {nightlyRate > 0 && displayOriginalPrice && Number(displayOriginalPrice) > nightlyRate && (
                            <span className="tp-stay-old-price">
                              {typeof displayOriginalPrice === "number" ? formatPrice(displayOriginalPrice) : displayOriginalPrice}
                            </span>
                          )}
                          {nightlyRate > 0 && (
                            <span className="tp-stay-price-suffix">
                              / room / night
                            </span>
                          )}
                        </div>
                        <div className="tp-stay-guarantee-pill">
                          {hotel.cancellation || "Free cancellation up to 24h before check-in"}
                        </div>
                      </div>

                      {/* ── Real-Time Interactive Form ────────────────── */}
                      <div className="tp-stay-form-group">
                        {/* Dates Selector */}
                        <div className="row g-2 mb-3">
                          <div className="col-6">
                            <label className="tp-stay-input-label">
                              <CalendarIcon size={12} className="opacity-75" /> Check-In
                            </label>
                            <input
                              type="date"
                              className="tp-stay-date-input"
                              value={checkInDate}
                              min={new Date().toISOString().split("T")[0]}
                              onChange={(e) => {
                                const nextIn = e.target.value;
                                setCheckInDate(nextIn);
                                refreshLiveRate(nextIn, checkOutDate, adults);
                              }}
                            />
                          </div>
                          <div className="col-6">
                            <label className="tp-stay-input-label">
                              <CalendarIcon size={12} className="opacity-75" /> Check-Out
                            </label>
                            <input
                              type="date"
                              className="tp-stay-date-input"
                              value={checkOutDate}
                              min={checkInDate}
                              onChange={(e) => {
                                const nextOut = e.target.value;
                                setCheckOutDate(nextOut);
                                refreshLiveRate(checkInDate, nextOut, adults);
                              }}
                            />
                          </div>
                        </div>

                        {/* Rooms & Guests Counter Selector */}
                        <div className="tp-stay-guest-counter-box">
                          {/* Rooms */}
                          <div className="tp-stay-guest-row mb-2 pb-2 border-bottom">
                            <div>
                              <div className="fw-semibold text-dark small">Rooms</div>
                              <div className="text-muted" style={{ fontSize: "11px" }}>
                                Up to 2 adults / room
                              </div>
                            </div>
                            <div className="d-flex align-items-center gap-2">
                              <button
                                type="button"
                                className="tp-stay-counter-btn"
                                disabled={rooms <= 1}
                                onClick={() => setRooms((r) => Math.max(1, r - 1))}
                                aria-label="Decrease rooms"
                              >
                                <Minus size={13} />
                              </button>
                              <span className="fw-bold text-dark small" style={{ minWidth: "18px", textAlign: "center" }}>
                                {rooms}
                              </span>
                              <button
                                type="button"
                                className="tp-stay-counter-btn"
                                disabled={rooms >= 6}
                                onClick={() => setRooms((r) => Math.min(6, r + 1))}
                                aria-label="Increase rooms"
                              >
                                <Plus size={13} />
                              </button>
                            </div>
                          </div>

                          {/* Adults */}
                          <div className="tp-stay-guest-row mb-2">
                            <div>
                              <div className="fw-semibold text-dark small">
                                Adults (12+ yrs)
                              </div>
                              <div className="text-muted" style={{ fontSize: "11px" }}>
                                {calculation.extraAdults > 0
                                  ? `${calculation.extraAdults} extra adult (+${formatPrice(calculation.extraAdultRate)}/night)`
                                  : "Included in room rate"}
                              </div>
                            </div>
                            <div className="d-flex align-items-center gap-2">
                              <button
                                type="button"
                                className="tp-stay-counter-btn"
                                disabled={adults <= 1}
                                onClick={() => {
                                  const nextAdults = Math.max(1, adults - 1);
                                  setAdults(nextAdults);
                                  refreshLiveRate(checkInDate, checkOutDate, nextAdults);
                                }}
                                aria-label="Decrease adults"
                              >
                                <Minus size={13} />
                              </button>
                              <span className="fw-bold text-dark small" style={{ minWidth: "18px", textAlign: "center" }}>
                                {adults}
                              </span>
                              <button
                                type="button"
                                className="tp-stay-counter-btn"
                                disabled={adults >= 12}
                                onClick={() => {
                                  const nextAdults = adults + 1;
                                  setAdults(nextAdults);
                                  refreshLiveRate(checkInDate, checkOutDate, nextAdults);
                                }}
                                aria-label="Increase adults"
                              >
                                <Plus size={13} />
                              </button>
                            </div>
                          </div>

                          {/* Children */}
                          <div className="tp-stay-guest-row pt-2 border-top">
                            <div>
                              <div className="fw-semibold text-dark small">
                                Children (2-11 yrs)
                              </div>
                              <div className="text-muted" style={{ fontSize: "11px" }}>
                                {nightlyRate > 0 ? `${formatPrice(calculation.extraChildRate)} / child / night` : "Child fare on request"}
                              </div>
                            </div>
                            <div className="d-flex align-items-center gap-2">
                              <button
                                type="button"
                                className="tp-stay-counter-btn"
                                disabled={children <= 0}
                                onClick={() => setChildren((c) => Math.max(0, c - 1))}
                                aria-label="Decrease children"
                              >
                                <Minus size={13} />
                              </button>
                              <span className="fw-bold text-dark small" style={{ minWidth: "18px", textAlign: "center" }}>
                                {children}
                              </span>
                              <button
                                type="button"
                                className="tp-stay-counter-btn"
                                disabled={children >= 6}
                                onClick={() => setChildren((c) => Math.min(6, c + 1))}
                                aria-label="Increase children"
                              >
                                <Plus size={13} />
                              </button>
                            </div>
                          </div>
                        </div>

                        {/* ── Real-Time Dynamic Price Breakdown Table ──── */}
                        {nightlyRate > 0 && (
                          <div
                            className="tp-stay-breakdown-card"
                            style={{
                              opacity: isUpdatingPrice ? 0.6 : 1,
                              transition: "opacity 0.2s ease",
                            }}
                          >
                            <div className="tp-stay-breakdown-header">
                              <span className="d-flex align-items-center gap-1">
                                <Receipt size={14} className="opacity-75" /> Fare Breakdown
                              </span>
                              <span className="badge bg-dark bg-opacity-10 text-dark" style={{ fontSize: "10px" }}>
                                {rooms} {rooms === 1 ? "Room" : "Rooms"} · {numberOfNights} {numberOfNights === 1 ? "Night" : "Nights"}
                              </span>
                            </div>

                            <div className="d-flex flex-column gap-1">
                              <div className="tp-stay-breakdown-row">
                                <span>
                                  Room Tariff ({rooms} × {numberOfNights}n × {formatPrice(calculation.nightlyRate)}):
                                </span>
                                <span className="text-dark fw-medium">{formatPrice(calculation.roomCharge)}</span>
                              </div>

                              {calculation.extraAdults > 0 && (
                                <div className="tp-stay-breakdown-row">
                                  <span>
                                    Extra Adults ({calculation.extraAdults} × {numberOfNights}n):
                                  </span>
                                  <span className="text-dark fw-medium">
                                    {formatPrice(calculation.extraAdults * calculation.extraAdultRate * numberOfNights)}
                                  </span>
                                </div>
                              )}

                              {children > 0 && (
                                <div className="tp-stay-breakdown-row">
                                  <span>
                                    Children ({children} × {numberOfNights}n):
                                  </span>
                                  <span className="text-dark fw-medium">
                                    {formatPrice(children * calculation.extraChildRate * numberOfNights)}
                                  </span>
                                </div>
                              )}

                              <div className="tp-stay-breakdown-row">
                                <span>Subtotal:</span>
                                <span className="text-dark fw-medium">{formatPrice(calculation.subtotal)}</span>
                              </div>

                              <div className="tp-stay-breakdown-row">
                                <span>Hotel GST ({Math.round(calculation.gstRate * 100)}%):</span>
                                <span className="text-dark fw-medium">{formatPrice(calculation.gstAmount)}</span>
                              </div>

                              {/* Total Payable */}
                              <div className="tp-stay-breakdown-total">
                                <span>Total Payable:</span>
                                <span className="fs-6 text-dark">{formatPrice(calculation.finalTotal)}</span>
                              </div>
                            </div>
                          </div>
                        )}
                      </div>

                      {/* Universal Action Buttons */}
                      <div className="d-grid gap-2">
                        <Button
                          variant="background"
                          size="md"
                          fullWidth
                          href={hotel.link && hotel.link !== "#" ? hotel.link : mapsUrl}
                          target="_blank"
                          icon={<CreditCard size={15} />}
                          iconPosition="left"
                        >
                          {nightlyRate > 0 ? `Book Now for ${formatPrice(calculation.finalTotal)}` : "Check Availability & Book"}
                        </Button>
                        <Button
                          variant="stroke"
                          size="md"
                          fullWidth
                          href={mapsUrl}
                          target="_blank"
                          icon={<Navigation size={13} />}
                          iconPosition="left"
                        >
                          View on Google Maps
                        </Button>
                      </div>

                      {hotel.website && (
                        <div className="text-center mt-3 pt-3 border-top">
                          <a
                            href={hotel.website}
                            target="_blank"
                            rel="noreferrer"
                            className="text-muted small text-decoration-none d-inline-flex align-items-center gap-1 hover-primary"
                          >
                            <ExternalLink size={12} /> Visit Official Website
                          </a>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
      {/* tp-tour-details-area-end */}
    </>
  );
};

export default TourDetails;
