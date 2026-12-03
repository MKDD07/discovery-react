import React, { useEffect, useState } from "react";
import { Swiper, SwiperSlide } from "swiper/react";
import { Autoplay, Navigation, Pagination } from "swiper/modules";
import "swiper/css";
import "swiper/css/navigation";
import "swiper/css/pagination";
import { fetchPexelsVideo, pickVideoUrl } from "../pexels/PexelsMediaSection";
import { extractHotels, searchHotels } from "../../../services/serpApi";
import "./holiday-packages.css";

interface HolidayPackage {
  slug: string;
  title: string;
  country: string;
  rgb: string;
  accent: string;
  kicker: string;
  tagline: string;
  nights: number;
  duration: string;
  startingPrice: number;
  videoQuery: string;
  fallbackPoster: string;
}

const PACKAGES: HolidayPackage[] = [
  {
    slug: "vietnam",
    title: "Phu Quoc",
    country: "Vietnam",
    rgb: "11, 44, 50",
    accent: "#b7e234",
    kicker: "A little further from everyday",
    tagline: "Warm shores. A fresh perspective.",
    nights: 4,
    duration: "4 Nights · 5 Days",
    startingPrice: 34999,
    videoQuery: "vietnam ocean coast aerial",
    fallbackPoster: "https://images.pexels.com/photos/2161449/pexels-photo-2161449.jpeg?auto=compress&cs=tinysrgb&w=900",
  },
  {
    slug: "bali",
    title: "Bali",
    country: "Indonesia",
    rgb: "18, 54, 38",
    accent: "#a3e635",
    kicker: "Island calm & cliffside sunsets",
    tagline: "Lush rice terraces & sacred temples.",
    nights: 5,
    duration: "5 Nights · 6 Days",
    startingPrice: 42999,
    videoQuery: "bali beach waves drone",
    fallbackPoster: "https://images.pexels.com/photos/2474690/pexels-photo-2474690.jpeg?auto=compress&cs=tinysrgb&w=900",
  },
  {
    slug: "dubai",
    title: "Dubai",
    country: "UAE",
    rgb: "19, 32, 66",
    accent: "#facc15",
    kicker: "Skyline icons & desert dunes",
    tagline: "Golden sands meet modern luxury.",
    nights: 4,
    duration: "4 Nights · 5 Days",
    startingPrice: 39999,
    videoQuery: "dubai skyline night aerial",
    fallbackPoster: "https://images.pexels.com/photos/1470502/pexels-photo-1470502.jpeg?auto=compress&cs=tinysrgb&w=900",
  },
  {
    slug: "maldives",
    title: "Maldives",
    country: "Maldives",
    rgb: "14, 52, 82",
    accent: "#5eead4",
    kicker: "Overwater villas & turquoise reefs",
    tagline: "Pure stillness over crystal lagoons.",
    nights: 4,
    duration: "4 Nights · 5 Days",
    startingPrice: 64999,
    videoQuery: "maldives turquoise ocean island",
    fallbackPoster: "https://images.pexels.com/photos/1287460/pexels-photo-1287460.jpeg?auto=compress&cs=tinysrgb&w=900",
  },
  {
    slug: "thailand",
    title: "Phuket",
    country: "Thailand",
    rgb: "54, 24, 56",
    accent: "#fbbf24",
    kicker: "Limestone bays & island hopping",
    tagline: "Vibrant nights & emerald coves.",
    nights: 5,
    duration: "5 Nights · 6 Days",
    startingPrice: 32999,
    videoQuery: "thailand tropical island sea",
    fallbackPoster: "https://images.pexels.com/photos/1450353/pexels-photo-1450353.jpeg?auto=compress&cs=tinysrgb&w=900",
  },
  {
    slug: "singapore",
    title: "Singapore",
    country: "Singapore",
    rgb: "32, 36, 52",
    accent: "#fda4af",
    kicker: "Garden city & marina wonders",
    tagline: "Futuristic skyline & coastal gardens.",
    nights: 4,
    duration: "4 Nights · 5 Days",
    startingPrice: 44999,
    videoQuery: "singapore marina bay skyline",
    fallbackPoster: "https://images.pexels.com/photos/777059/pexels-photo-777059.jpeg?auto=compress&cs=tinysrgb&w=900",
  },
];

export const HolidayPackagesSection: React.FC = () => {
  const [videos, setVideos] = useState<Record<string, { url: string; poster: string }>>({});
  const [prices, setPrices] = useState<Record<string, number>>({});

  useEffect(() => {
    let active = true;

    PACKAGES.forEach((pkg) => {
      // Low-quality ("sd") landscape video for fast loading
      fetchPexelsVideo(pkg.videoQuery, "landscape")
        .then((list) => {
          if (!active || !Array.isArray(list) || list.length === 0) return;
          const v = list[0];
          const url = pickVideoUrl(v, "sd") || pickVideoUrl(v, "medium");
          if (url) {
            setVideos((prev) => ({
              ...prev,
              [pkg.slug]: { url, poster: v.image || pkg.fallbackPoster },
            }));
          }
        })
        .catch(() => {});

      // Enrich starting price from live SerpApi hotel rates × nights when available
      searchHotels({ q: `hotels in ${pkg.title} ${pkg.country}`, currency: "INR" })
        .then((data) => {
          if (!active || data?.offline) return;
          const hotels = extractHotels(data, 3);
          const nightly = hotels
            .map((h) => h.rawPrice)
            .filter((n) => typeof n === "number" && n > 0);
          if (nightly.length > 0) {
            const minNightly = Math.min(...nightly);
            setPrices((prev) => ({ ...prev, [pkg.slug]: minNightly * pkg.nights }));
          }
        })
        .catch(() => {});
    });

    return () => {
      active = false;
    };
  }, []);

  const navigateDestination = (e: React.MouseEvent, slug: string) => {
    e.preventDefault();
    window.history.pushState({}, "", `/destination/${slug}`);
    window.dispatchEvent(new PopStateEvent("popstate"));
  };

  return (
    <section className="holiday-packages-area">
      <div className="container">
        <div className="mb-25">
          <span className="tp-section-subtitle d-inline-block mb-10">
            <i className="fa-solid fa-earth-asia mr-5" aria-hidden="true"></i>
            International Escapes
          </span>
          <h2 className="tp-section-title fw-600 mb-0">International Holiday Packages</h2>
        </div>

        <div className="p-relative">
          <Swiper
            modules={[Navigation, Pagination, Autoplay]}
            spaceBetween={20}
            slidesPerView={1}
            navigation={{
              prevEl: ".tp-holiday-pkg-prev",
              nextEl: ".tp-holiday-pkg-next",
            }}
            pagination={{ clickable: true }}
            autoplay={{ delay: 5000, disableOnInteraction: false }}
            breakpoints={{
              0: { slidesPerView: 1, spaceBetween: 16 },
              992: { slidesPerView: 2, spaceBetween: 20 },
            }}
            className="tp-tour-swiper"
          >
            {PACKAGES.map((pkg) => {
              const media = videos[pkg.slug];
              const price = prices[pkg.slug] || pkg.startingPrice;

              return (
                <SwiperSlide key={pkg.slug}>
                  <article
                    className="holiday-pkg-card"
                    style={{ "--pkg-rgb": pkg.rgb } as React.CSSProperties}
                  >
                    {media?.url ? (
                      <video
                        className="holiday-pkg-video"
                        autoPlay
                        muted
                        loop
                        playsInline
                        preload="metadata"
                        poster={media.poster || pkg.fallbackPoster}
                      >
                        <source src={media.url} type="video/mp4" />
                      </video>
                    ) : (
                      <img
                        src={pkg.fallbackPoster}
                        alt={pkg.title}
                        className="holiday-pkg-video"
                        loading="lazy"
                      />
                    )}
                    <div className="holiday-pkg-overlay" />

                    <div className="holiday-pkg-tagline">{pkg.tagline}</div>

                    <div className="holiday-pkg-content">
                      <div>
                        <div className="holiday-pkg-kicker">{pkg.kicker}</div>
                        <div className="holiday-pkg-title-row">
                          <span className="holiday-pkg-country" style={{ color: pkg.accent }}>
                            {pkg.country}
                          </span>
                          <h3 className="holiday-pkg-title">{pkg.title}</h3>
                        </div>
                        <div className="holiday-pkg-duration">{pkg.duration}</div>
                      </div>

                      <div className="holiday-pkg-footer">
                        <div>
                          <span className="holiday-pkg-from">Starting from</span>
                          <span className="holiday-pkg-price">₹ {price.toLocaleString("en-IN")}</span>
                        </div>
                        <a
                          href={`/destination/${pkg.slug}`}
                          onClick={(e) => navigateDestination(e, pkg.slug)}
                          className="holiday-pkg-cta"
                        >
                          Explore now <i className="fa-solid fa-arrow-up-right-from-square" style={{ fontSize: "0.7rem" }} aria-hidden="true"></i>
                        </a>
                      </div>
                    </div>
                  </article>
                </SwiperSlide>
              );
            })}
          </Swiper>

          <div className="tp-tour-slider-arrow-box d-none d-md-flex align-items-center justify-content-between">
            <button
              type="button"
              className="tp-tour-slider-arrow-prev tp-holiday-pkg-prev"
              aria-label="Previous package"
            >
              <i className="fa-solid fa-chevron-left"></i>
            </button>
            <button
              type="button"
              className="tp-tour-slider-arrow-next tp-holiday-pkg-next"
              aria-label="Next package"
            >
              <i className="fa-solid fa-chevron-right"></i>
            </button>
          </div>
        </div>
      </div>
    </section>
  );
};

export default HolidayPackagesSection;
