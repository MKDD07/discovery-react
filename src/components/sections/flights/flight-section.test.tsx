import { render, screen } from "@testing-library/react";
import { describe, it, expect, vi } from "vitest";
import FlightCard from "./FlightCard";
import FlightSection from "./flight-section";
import * as serpApi from "../../../services/serpApi";

describe("FlightCard & FlightSection", () => {
  it("renders redesigned airline card with full flight data", () => {
    render(
      <FlightCard
        flight={{
          airline: "IndiGo",
          logo: "",
          price: "₹3,850",
          currency: "INR",
          duration: 135,
          stops: 0,
          departure: "2026-12-10 14:40",
          arrival: "2026-12-10 19:05",
          from: "DEL (New Delhi)",
          to: "BOM (Mumbai)",
          fromCode: "DEL",
          toCode: "BOM",
          flightNumber: "6E 2134",
          travelClass: "Economy",
          aircraft: "Airbus A320neo",
        }}
      />
    );

    expect(screen.getByText("IndiGo")).toBeInTheDocument();
    expect(screen.getByText(/6E 2134 · Economy/)).toBeInTheDocument();
    expect(screen.getByText("02:40 PM")).toBeInTheDocument();
    expect(screen.getByText("07:05 PM")).toBeInTheDocument();
    expect(screen.getByText("DEL")).toBeInTheDocument();
    expect(screen.getByText("BOM")).toBeInTheDocument();
    expect(screen.getByText("2h 15m")).toBeInTheDocument();
    expect(screen.getByText("Non-stop")).toBeInTheDocument();
    expect(screen.getByText("Airbus A320neo")).toBeInTheDocument();
    expect(screen.getByText("₹3,850")).toBeInTheDocument();
  });

  it("uses phantom-ui for realtime skeleton while loading instead of custom placeholder-glow", () => {
    globalThis.ResizeObserver = globalThis.ResizeObserver || class {
      observe() {}
      unobserve() {}
      disconnect() {}
    };
    window.matchMedia = window.matchMedia || (() => ({
      matches: false,
      media: "",
      onchange: null,
      addListener: () => {},
      removeListener: () => {},
      addEventListener: () => {},
      removeEventListener: () => {},
      dispatchEvent: () => false,
    }));
    vi.spyOn(serpApi, "searchFlights").mockReturnValue(new Promise(() => {}));

    const { container } = render(
      <FlightSection type="domestic" title="Domestic Flights" subtitle="Live Fares" />
    );

    const phantom = container.querySelector("phantom-ui") as (HTMLElement & { loading?: boolean }) | null;
    expect(phantom).not.toBeNull();
    expect(phantom?.loading).toBe(true);
    expect(container.querySelector(".placeholder-glow")).toBeNull();
  });
});
