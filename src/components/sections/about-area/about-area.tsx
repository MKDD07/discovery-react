import React, { useEffect, useRef, useState } from "react";
import { fetchPexelsVideo, loadAllPexelsMedia, pickVideoUrl } from "../pexels/PexelsMediaSection";
import "./about-area.css";

const FALLBACK_VIDEO =
  "https://player.vimeo.com/external/371837092.hd.mp4?s=d11c0f0d2c0b022ad0518ff7ab8d313d42c3c6f2&profile_id=175";
const FALLBACK_POSTER =
  "https://images.pexels.com/photos/1271619/pexels-photo-1271619.jpeg?auto=compress&cs=tinysrgb&w=1200";
const FALLBACK_PHOTO =
  "https://images.pexels.com/photos/258154/pexels-photo-258154.jpeg?auto=compress&cs=tinysrgb&w=600";

export const AboutArea: React.FC = () => {
  const aboutRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const [videoUrl, setVideoUrl] = useState(FALLBACK_VIDEO);
  const [posterUrl, setPosterUrl] = useState(FALLBACK_POSTER);
  const [paused, setPaused] = useState(false);
  const [muted, setMuted] = useState(true);

  useEffect(() => {
    if (aboutRef.current) {
      loadAllPexelsMedia(aboutRef.current);
    }

    let mounted = true;
    fetchPexelsVideo("luxury travel resort beach mountains drone", "landscape")
      .then((video) => {
        if (!mounted || !video) return;
        const bestUrl = pickVideoUrl(video, "hd") || pickVideoUrl(video, "medium");
        if (bestUrl) setVideoUrl(bestUrl);
        if (video.image) setPosterUrl(video.image);
      })
      .catch(() => {});

    return () => {
      mounted = false;
    };
  }, []);

  const togglePlay = () => {
    const el = videoRef.current;
    if (!el) return;
    if (el.paused) {
      el.play().catch(() => {});
      setPaused(false);
    } else {
      el.pause();
      setPaused(true);
    }
  };

  const toggleMute = () => {
    const el = videoRef.current;
    if (!el) return;
    el.muted = !el.muted;
    setMuted(el.muted);
  };

  const goToAbout = (e: React.MouseEvent) => {
    e.preventDefault();
    window.history.pushState({}, "", "/about");
    window.dispatchEvent(new PopStateEvent("popstate"));
  };

  return (
    <section ref={aboutRef} className="tp-about-area about-redesign">
      <div className="container">
        <div className="row align-items-center g-4 g-lg-5">
          <div className="col-lg-6">
            <div className="about-media-stage">
              <div className="about-video-card">
                <video
                  ref={videoRef}
                  key={videoUrl}
                  loop
                  muted={muted}
                  autoPlay
                  playsInline
                  poster={posterUrl}
                >
                  <source src={videoUrl} type="video/mp4" />
                </video>
                <div className="about-video-overlay" />

                <div className="about-video-controls">
                  <button
                    type="button"
                    className="about-video-btn"
                    onClick={togglePlay}
                    aria-label={paused ? "Play video" : "Pause video"}
                  >
                    <i className={`fa-solid fa-${paused ? "play" : "pause"}`} aria-hidden="true"></i>
                  </button>
                  <button
                    type="button"
                    className="about-video-btn"
                    onClick={toggleMute}
                    aria-label={muted ? "Unmute video" : "Mute video"}
                  >
                    <i
                      className={`fa-solid fa-volume-${muted ? "xmark" : "high"}`}
                      aria-hidden="true"
                    ></i>
                  </button>
                </div>

                <div className="about-exp-badge">
                  <span className="about-exp-num">10+</span>
                  <span className="about-exp-label">
                    Years Curating
                    <br />
                    Global Stays
                  </span>
                </div>
              </div>

              <div className="about-floating-photo d-none d-md-block">
                <img
                  src={FALLBACK_PHOTO}
                  data-pexels="tropical luxury resort pool"
                  data-type="image"
                  data-quality="medium"
                  alt="Curated Luxury Resort"
                  loading="lazy"
                />
              </div>
            </div>
          </div>

          <div className="col-lg-6">
            <div className="about-copy-wrap">
              <span className="tp-section-subtitle d-inline-block mb-15">About Us</span>
              <h2 className="tp-section-title fw-600 mb-20">
                Embark on your dream journey and discover hidden gems around the world.
              </h2>
              <p className="about-copy-desc">
                We transform your travel dreams into unforgettable realities—from serene coastal
                resorts to iconic city retreats, backed by live flight &amp; stay intelligence and
                24/7 concierge care.
              </p>

              <div className="about-stats-grid">
                <div className="about-stat-box">
                  <div className="about-stat-value">150+</div>
                  <div className="about-stat-label">Destinations</div>
                </div>
                <div className="about-stat-box">
                  <div className="about-stat-value">10,000+</div>
                  <div className="about-stat-label">Curated Stays</div>
                </div>
                <div className="about-stat-box">
                  <div className="about-stat-value">24/7</div>
                  <div className="about-stat-label">Concierge Help</div>
                </div>
              </div>

              <div className="about-actions-row">
                <a href="/about" onClick={goToAbout} className="tp-btn">
                  More about us
                  <i className="fa-solid fa-arrow-right ms-2" aria-hidden="true"></i>
                </a>

                <div className="about-hotline-pill">
                  <span className="about-hotline-icon">
                    <i className="fa-solid fa-headset" aria-hidden="true"></i>
                  </span>
                  <div>
                    <span className="about-hotline-label">Hotline</span>
                    <a href="tel:+919319300560" className="about-hotline-link">
                      +91 9319300560
                    </a>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

export default AboutArea;
