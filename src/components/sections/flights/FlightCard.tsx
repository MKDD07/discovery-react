import React, { useState } from "react";
import { SerpFlightResult, airlineLogoUrl } from "../../../services/serpApi";
import { formatINR } from "../../../services/inr";
import "./flight-card.css";

export interface FlightCardProps {
  flight: SerpFlightResult;
  onBook?: (flight: SerpFlightResult) => void;
}

function parseAirport(value: string, explicitCode?: string) {
  const codeMatch = value.match(/^([A-Z]{3})\b/);
  const parenMatch = value.match(/\(([^)]+)\)/);
  const code = explicitCode || codeMatch?.[1] || value.slice(0, 3).toUpperCase();
  const city = parenMatch?.[1] || (codeMatch ? value.replace(codeMatch[0], "").trim() : value);
  return { code, city: city || code };
}

function formatFlightTime(value: string): { time: string; date?: string } {
  const m = value.trim().match(/^(\d{4}-\d{2}-\d{2})\s+(\d{2}:\d{2})$/);
  if (!m) return { time: value };
  const [hStr, min] = m[2].split(":");
  const h = Number(hStr);
  const period = h >= 12 ? "PM" : "AM";
  const h12 = h % 12 || 12;
  const dateObj = new Date(`${m[1]}T00:00:00`);
  const date = isNaN(dateObj.getTime())
    ? m[1]
    : dateObj.toLocaleDateString("en-IN", { day: "numeric", month: "short" });
  return { time: `${String(h12).padStart(2, "0")}:${min} ${period}`, date };
}

export const FlightCard: React.FC<FlightCardProps> = ({ flight, onBook }) => {
  const [logoError, setLogoError] = useState(false);

  const formatDuration = (mins: number) => {
    const hrs = Math.floor(mins / 60);
    const m = mins % 60;
    return `${hrs}h${m > 0 ? ` ${m}m` : ""}`;
  };

  const fromInfo = parseAirport(flight.from, flight.fromCode);
  const toInfo = parseAirport(flight.to, flight.toCode);
  const dep = formatFlightTime(flight.departure);
  const arr = formatFlightTime(flight.arrival);
  const formattedPrice = formatINR(flight.price, flight.currency);
  const logoSrc = !logoError ? airlineLogoUrl(flight.airline, flight.logo) : "";
  const stopsLabel =
    flight.stops === 0
      ? "Non-stop"
      : `${flight.stops} Stop${flight.stops > 1 ? "s" : ""}${flight.layoverText ? ` · ${flight.layoverText}` : ""}`;

  const handleBook = (e: React.MouseEvent) => {
    e.preventDefault();
    if (onBook) {
      onBook(flight);
      return;
    }
    window.history.pushState({ flight }, "", "/contact");
    window.dispatchEvent(new PopStateEvent("popstate", { state: { flight } }));
  };

  return (
    <article className="tp-tour-item tp-flight-card flight-card-redesign w-100">
      <div className="flight-card-header">
        <div className="flight-airline-wrap">
          <div className="flight-airline-logo">
            {logoSrc ? (
              <img
                src={logoSrc}
                alt={flight.airline}
                loading="lazy"
                onError={() => setLogoError(true)}
              />
            ) : (
              <i className="fa-solid fa-plane" aria-hidden="true"></i>
            )}
          </div>
          <div className="min-w-0">
            <h4 className="flight-airline-name">{flight.airline}</h4>
            <div className="flight-airline-sub">
              {[flight.flightNumber, flight.travelClass || "Economy", dep.date].filter(Boolean).join(" · ")}
            </div>
          </div>
        </div>

        <div className="flight-price-wrap">
          <span className="flight-price-amount">{formattedPrice || "Check fare"}</span>
          {formattedPrice && <span className="flight-price-sub">per passenger</span>}
        </div>
      </div>

      <div className="flight-route-grid">
        <div>
          <div className="flight-endpoint-time">{dep.time}</div>
          <div className="flight-endpoint-code">{fromInfo.code}</div>
          {fromInfo.city !== fromInfo.code && (
            <div className="flight-endpoint-city" title={fromInfo.city}>{fromInfo.city}</div>
          )}
        </div>

        <div className="flight-track">
          <span className="flight-duration-text">{formatDuration(flight.duration)}</span>
          <div className="flight-track-line">
            <i className="fa-solid fa-plane" aria-hidden="true"></i>
          </div>
          <span className={`flight-stops-pill${flight.stops > 0 ? " has-stops" : ""}`}>
            {stopsLabel}
          </span>
        </div>

        <div className="text-end">
          <div className="flight-endpoint-time">{arr.time}</div>
          <div className="flight-endpoint-code">{toInfo.code}</div>
          {toInfo.city !== toInfo.code && (
            <div className="flight-endpoint-city ms-auto" title={toInfo.city}>{toInfo.city}</div>
          )}
        </div>
      </div>

      <div className="flight-card-footer">
        <div className="flight-chips">
          <span className="flight-chip">
            <i className="fa-solid fa-suitcase-rolling" aria-hidden="true"></i>
            Cabin + Check-in
          </span>
          {flight.aircraft && (
            <span className="flight-chip">
              <i className="fa-solid fa-jet-fighter-up" aria-hidden="true"></i>
              {flight.aircraft}
            </span>
          )}
          {!flight.aircraft && flight.legroom && (
            <span className="flight-chip">
              <i className="fa-solid fa-chair" aria-hidden="true"></i>
              {flight.legroom}
            </span>
          )}
        </div>
        <div className="tp-tour-btn flex-shrink-0">
          <a href="/contact" onClick={handleBook} className="tp-btn-sm flight-book-btn fw-500 tp-ff-inter">
            Book flight
          </a>
        </div>
      </div>
    </article>
  );
};

export default FlightCard;
