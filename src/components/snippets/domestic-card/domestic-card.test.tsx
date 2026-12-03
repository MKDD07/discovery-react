import { render, screen, waitFor } from "@testing-library/react";
import { vi, describe, it, expect, beforeEach } from "vitest";
import { DomesticCard } from "./domestic-card";
import * as serpApi from "../../../services/serpApi";

describe("DomesticCard", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("shows numeric rating on top-left and fetches live price instead of sample price", async () => {
    vi.spyOn(serpApi, "searchHotelByName").mockResolvedValue({
      properties: [
        {
          name: "Taj Lake Palace",
          rate_per_night: { extracted_lowest: 18500 },
        },
      ],
    });

    render(
      <DomesticCard
        hotel={{
          name: "Taj Lake Palace",
          rating: 4.5,
          reviews: 1200,
          price: "",
          rawPrice: 0,
          link: "https://example.com",
          thumbnail: "https://example.com/img.jpg",
          images: [],
        }}
        location="Udaipur"
      />
    );

    expect(screen.getByLabelText("Rated 4.5 out of 5")).toHaveTextContent("4.5");
    expect(screen.queryByText(/Sample pricing/i)).not.toBeInTheDocument();

    await waitFor(() => {
      expect(screen.getByText("₹18,500")).toBeInTheDocument();
    });
  });

  it("leaves price blank when live rate is unavailable", async () => {
    vi.spyOn(serpApi, "searchHotelByName").mockResolvedValue({ properties: [] });

    const { container } = render(
      <DomesticCard
        hotel={{
          name: "Unavailable Hotel",
          rating: 4.3,
          reviews: 50,
          price: "",
          rawPrice: 0,
          link: "https://example.com",
          thumbnail: "https://example.com/img.jpg",
          images: [],
        }}
        location="Goa"
      />
    );

    await waitFor(() => {
      expect(screen.queryByText(/Checking live rate/i)).not.toBeInTheDocument();
    });
    expect(container.querySelector(".tp-tour-price")).toBeEmptyDOMElement();
  });

  it("extracts price from top-level single-property SerpApi response", async () => {
    vi.spyOn(serpApi, "searchHotelByName").mockResolvedValue({
      name: "The Anvaya Beach Resort Bali",
      featured_prices: [{ rate_per_night: { extracted_lowest: 14250 } }],
    });

    render(
      <DomesticCard
        hotel={{
          name: "The Anvaya Beach Resort Bali",
          rating: 4.8,
          reviews: 4100,
          price: "",
          rawPrice: 0,
          link: "https://example.com",
          thumbnail: "https://example.com/anvaya.jpg",
          images: [],
        }}
        location="Bali"
      />
    );

    await waitFor(() => {
      expect(screen.getByText("₹14,250")).toBeInTheDocument();
    });
  });
});
