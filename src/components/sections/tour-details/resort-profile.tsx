import { ArrowUpRight, Check, MapPin, Star } from "lucide-react";
import { useState } from "react";
import { Swiper, SwiperSlide } from "swiper/react";
import { A11y, Keyboard, Navigation, Pagination } from "swiper/modules";
import "swiper/css";
import "swiper/css/navigation";
import "swiper/css/pagination";
import hotels from "../../../../data/destination-hotels/rajasthan.json";
import details from "../../../../data/mahanandini-details.json";
import "./resort-profile.css";

export const resort = hotels.find(hotel => hotel.place_id === details.place_id)!;
const access = { total: "Overall location", proximity_to_things_to_do: "Things to do nearby", proximity_to_transit: "Public transport", airport_access: "Airport access" };
const night = (value: string) => new Date(value + "T00:00:00Z").toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
const { latitude, longitude } = details.gps_coordinates;
const mapSrc = "https://www.openstreetmap.org/export/embed.html?" + new URLSearchParams({
  bbox: [longitude - .012, latitude - .008, longitude + .012, latitude + .008].join(","),
  layer: "mapnik", marker: latitude + "," + longitude,
});
const directions = "https://www.google.com/maps/dir/?" + new URLSearchParams({
  api: "1", destination: latitude + "," + longitude, destination_place_id: resort.place_id,
});
const nextNight = (date: string) => new Date(Date.parse(date + "T00:00:00Z") + 86400000).toISOString().slice(0, 10);

export default function ResortProfile() {
  const today = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
  const [arrival, setArrival] = useState(today);
  const [departure, setDeparture] = useState(nextNight(today));
  const [photos, setPhotos] = useState(details.photos);
  return <article className="stay-profile container">
    <header className="stay-hero">
      <div className="stay-intro">
        <span className="stay-label">Bhilwara · Rajasthan</span>
        <h1>{resort.name}</h1>
        <a href="#hotel-location"><MapPin size={18}/> Harni Mahadev Road · View map</a>
        <a href="#guest-reviews"><Star size={16} fill="currentColor"/> {resort.rating.toFixed(1)} / 5 · {resort.reviews} Google reviews</a>
      </div>
    </header>
    {photos.length > 0 && <Swiper className="stay-gallery" aria-label="Resort photos" modules={[Navigation, Keyboard, Pagination, A11y]}
      navigation={photos.length > 1} keyboard pagination={{type:"fraction"}} spaceBetween={10} slidesPerView={1.08}
      breakpoints={{768:{slidesPerView:1.55},1100:{slidesPerView:1.8}}}>
      {photos.map((url,i) => <SwiperSlide key={url}><a href={url} target="_blank" rel="noreferrer">
        <img src={url} alt={resort.name + " — property photo " + (i+1)} loading={i<2?"eager":"lazy"}
          onError={() => setPhotos(current => current.filter(photo => photo !== url))}/>
      </a></SwiperSlide>)}
    </Swiper>}
    <div className="stay-layout">
      <div>
        <section className="stay-block"><h2>About the resort</h2><p>Stay on Harni Mahadev Road in Bhilwara, with a restaurant on site and room service available. Parking and Wi-Fi are included. Breakfast is available for a charge.</p><h3 className="h5">Property amenities</h3>
          <ul className="stay-amenities">{details.amenities.map(item => <li key={item}><Check size={17}/>{item}</li>)}</ul>
        </section>
        <section id="hotel-location" className="stay-block"><h2>Where you’ll stay</h2>
          <address>{resort.address}</address>
          <iframe className="stay-map" title="Mahanandini Resort location in Bhilwara" src={mapSrc} loading="lazy"/>
          <a className="stay-link" href={directions} target="_blank" rel="noreferrer">Get directions to the resort <ArrowUpRight size={16}/></a>
          <dl className="stay-facts">{Object.entries(access).map(([key, label]) => <div key={key}><dt>{label}</dt>
            <dd>{details.location_summary.ratings[key as keyof typeof access].verdict}</dd></div>)}
            <div><dt>Plus code</dt><dd>{details.plus_code}</dd></div>
            <div><dt>Coordinates</dt><dd>{latitude.toFixed(5)}° N, {longitude.toFixed(5)}° E</dd></div>
          </dl>
        </section>
        <section id="guest-reviews" className="stay-block"><h2>Guest reviews</h2>
          <p><strong>{resort.rating.toFixed(1)} / 5</strong> from {resort.reviews} ratings on Google Maps</p>
          <div className="stay-ratings">{[...details.rating_summary].reverse().map(r => <div key={r.stars}>
            <span>{r.stars} ★</span><progress aria-label={r.stars + " star reviews"} value={r.amount} max={resort.reviews}/><span>{r.amount}</span>
          </div>)}</div>
          {details.reviews.map(r => <figure key={r.link} className="stay-review"><figcaption><strong>{r.username}</strong> · {r.rating} / 5</figcaption>
            <blockquote>{r.description.replace(/\\-/g, "-")}</blockquote>
            <a href={r.link} target="_blank" rel="noreferrer">Read on Google Maps <ArrowUpRight size={14}/></a>
          </figure>)}
        </section>
      </div>
      <aside className="stay-book"><h2>Plan your stay</h2>
        <form className="stay-form" action="https://www.booking.com/searchresults.html" method="get" target="_blank" rel="noreferrer">
          <input type="hidden" name="ss" value={resort.name + ", Bhilwara, India"}/><input type="hidden" name="selected_currency" value="INR"/>
          <label>Arrival<input required type="date" name="checkin" min={today} value={arrival} onChange={e=>{
            const date=e.target.value; setArrival(date); if(date && departure<=date) setDeparture(nextNight(date));
          }}/></label>
          <label>Departure<input required type="date" name="checkout" min={arrival ? nextNight(arrival) : nextNight(today)} value={departure} onChange={e=>setDeparture(e.target.value)}/></label>
          <label>Adults<select name="group_adults" defaultValue="2">{[1,2,3,4,5,6,7,8].map(n=><option key={n}>{n}</option>)}</select></label>
          <button className="stay-provider" type="submit">Search Booking.com <ArrowUpRight size={16}/></button>
        </form>
        <dl className="stay-times"><div><dt>Check-in</dt><dd>{details.check_in_time}</dd></div><div><dt>Check-out</dt><dd>{details.check_out_time}</dd></div></dl>
        <p>Provider rates for {night(details.dates.start)} – {night(details.dates.end)}</p>
        {details.offers.map(o => <a key={o.link} className="stay-provider" href={o.link} target="_blank" rel="noreferrer">Check rates on {o.source} <ArrowUpRight size={16}/></a>)}
        <a className="stay-link" href="/contact">Enquire about this stay <ArrowUpRight size={16}/></a>
      </aside>
    </div>
  </article>;
}
