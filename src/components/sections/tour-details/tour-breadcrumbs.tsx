import React from "react";

interface TourBreadcrumbsProps {
  tourName?: string;
  location?: string;
  onBackHome?: () => void;
}

const TourBreadcrumbs: React.FC<TourBreadcrumbsProps> = ({
  tourName = "Tour Details",
  location = "India",
  onBackHome,
}) => {
  const locationSlug = encodeURIComponent(location.toLowerCase().replace(/\s+/g, "-"));

  const navigateTo = (e: React.MouseEvent, path: string) => {
    e.preventDefault();
    window.history.pushState({}, "", path);
    window.dispatchEvent(new PopStateEvent("popstate"));
  };

  return (
    <div className="tp-tour-breadcrumb-bar">
      <div className="container container-1350">
        <nav aria-label="breadcrumb">
          <ol className="breadcrumb mb-0 align-items-center tp-tour-breadcrumb-list">
            <li className="breadcrumb-item">
              <a
                href="/"
                onClick={(e) => {
                  if (onBackHome) {
                    e.preventDefault();
                    onBackHome();
                  } else {
                    navigateTo(e, "/");
                  }
                }}
              >
                <i className="fa-solid fa-house" aria-hidden="true"></i>
                Home
              </a>
            </li>
            <li className="tp-tour-breadcrumb-sep" aria-hidden="true">
              <i className="fa-solid fa-chevron-right"></i>
            </li>
            <li className="breadcrumb-item">
              <a
                href={`/destination/${locationSlug}`}
                onClick={(e) => navigateTo(e, `/destination/${locationSlug}`)}
              >
                {location}
              </a>
            </li>
            <li className="tp-tour-breadcrumb-sep" aria-hidden="true">
              <i className="fa-solid fa-chevron-right"></i>
            </li>
            <li className="breadcrumb-item active" aria-current="page">
              {tourName}
            </li>
          </ol>
        </nav>
      </div>
    </div>
  );
};

export default TourBreadcrumbs;
