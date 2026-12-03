import React from "react";
import Header from "../components/sections/header/Header";
import Footer from "../components/sections/footer/Footer";
import TourBreadcrumbs from "../components/sections/tour-details/tour-breadcrumbs";
import TourDetails from "../components/sections/tour-details/tour-details";
import TourArea from "../components/sections/tour-details/tour-area";
import SEO from "../components/snippets/seo/SEO";
import ResortProfile, { resort } from "../components/sections/tour-details/resort-profile";

interface TourDetailsPageProps {
  tourName?: string;
  location?: string;
  cardPrice?: string;
  cardOriginalPrice?: number;
  initialHotel?: any;
  onBackHome?: () => void;
}

const TourDetailsPage: React.FC<TourDetailsPageProps> = ({
  tourName = "Tour Details",
  location = "India",
  cardPrice,
  cardOriginalPrice,
  initialHotel,
  onBackHome,
}) => {
  const isResort = initialHotel?.place_id ? initialHotel.place_id === resort.place_id : tourName.toLowerCase() === resort.name.toLowerCase();
  return (
    <>
      <SEO
        title={`${tourName} | ${location}`}
        description={`Explore ${tourName} in ${location}, including property information, location and booking options.`}
        keywords={[tourName, location, `${tourName} booking`, `${location} luxury hotels`, "Discovery Convoy"]}
        url={`https://discoveryconvoy.com/tour/${encodeURIComponent(tourName)}`}
        type="product"
        schema={{
          "@context": "https://schema.org",
          "@type": "Hotel",
          name: tourName,
          description: `Accommodation at ${tourName} in ${location}.`,
          address: {
            "@type": "PostalAddress",
            addressLocality: location,
          },
          url: `https://discoveryconvoy.com/tour/${encodeURIComponent(tourName)}`,
        }}
      />
      <Header />
      <main>
        {isResort ? <ResortProfile /> : <>
        {/* Section 1: Breadcrumbs */}
        <TourBreadcrumbs tourName={tourName} location={location} onBackHome={onBackHome} />

        {/* Section 2: Tour Details (tp-tour-details) */}
        <TourDetails
          tourName={tourName}
          location={location}
          cardPrice={cardPrice}
          cardOriginalPrice={cardOriginalPrice}
          initialHotel={initialHotel}
        />
        </>}

        {/* Section 3: Tour Area (tp-tour-area) */}
        <TourArea location={location} />
      </main>
      <Footer />
    </>
  );
};

export default TourDetailsPage;
