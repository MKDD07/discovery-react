import { render, screen } from "@testing-library/react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import TourDetails from "./tour-details";
import * as serpApi from "../../../services/serpApi";

describe("TourDetails", () => {
  beforeEach(() => {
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
    vi.spyOn(serpApi, "searchHotelsFromDB").mockResolvedValue([]);
    vi.spyOn(serpApi, "searchHotelByName").mockResolvedValue({ offline: true });
  });

  it("renders Sprise Munnar Resort with exact room + 12% GST calculation", () => {
    render(
      <TourDetails
        tourName="Sprise Munnar Resort"
        location="Kerala India"
        cardPrice="₹5,200"
        cardOriginalPrice={6500}
      />
    );

    expect(screen.getByRole("heading", { name: "Sprise Munnar Resort" })).toBeInTheDocument();
    expect(screen.getByText("₹5,200")).toBeInTheDocument();
    expect(screen.getAllByText("₹10,400")).toHaveLength(2);
    expect(screen.getByText("Hotel GST (12%):")).toBeInTheDocument();
    expect(screen.getByText("₹1,248")).toBeInTheDocument();
    expect(screen.getByText("₹11,648")).toBeInTheDocument();
  });

  it("fetches complete hotel data using property_token when provided", async () => {
    const tokenSpy = vi.spyOn(serpApi, "searchHotelByPropertyToken").mockResolvedValue({
      name: "Luxury In Hotel & Restaurant",
      overall_rating: 4.6,
      reviews: 320,
      rate_per_night: { extracted_lowest: 3200 },
      images: [
        { original_image: "https://lh3.googleusercontent.com/p/photo1=w1000" },
        { original_image: "https://lh3.googleusercontent.com/p/photo2=w1000" },
      ],
      amenities: ["Free Wi-Fi", "Restaurant", "Parking"],
    });

    render(
      <TourDetails
        tourName="Luxury In Hotel & Restaurant"
        location="Jodhpur"
        initialHotel={{ property_token: "ChkILuxuryToken123" }}
      />
    );

    expect(tokenSpy).toHaveBeenCalledWith(
      "ChkILuxuryToken123",
      "Luxury In Hotel & Restaurant",
      "Jodhpur",
      expect.any(String),
      expect.any(String),
      2
    );
    expect(await screen.findByText("₹3,200")).toBeInTheDocument();
  });
});
