import { Suspense, lazy, useEffect, useState } from "react";
import { CINEMA_STUDIOS, SHOWTIMES, type StudioId } from "./data/studios";
import { LandingPage } from "./pages/LandingPage";

const BookingPage = lazy(() => import("./pages/BookingPage"));

interface RouteState {
  page: "landing" | "booking";
  studioId: StudioId;
  showtime: string;
  seatId?: string;
}

function parseRouteFromLocation(): RouteState {
  if (typeof window === "undefined") {
    return { page: "landing", studioId: "xxi-deluxe", showtime: "19:30" };
  }

  const path = window.location.pathname.replace(/\/+$/, "") || "/";
  const params = new URLSearchParams(window.location.search);
  const rawStudio = params.get("studio");
  const validStudio = CINEMA_STUDIOS.some((s) => s.id === rawStudio)
    ? (rawStudio as StudioId)
    : "xxi-deluxe";

  const rawTime = params.get("time");
  const validTime =
    rawTime && (SHOWTIMES as readonly string[]).includes(rawTime) ? rawTime : "19:30";

  const seatId = params.get("seat") || undefined;

  if (path === "/pesan" || path === "/booking") {
    return {
      page: "booking",
      studioId: validStudio,
      showtime: validTime,
      seatId,
    };
  }

  return {
    page: "landing",
    studioId: validStudio,
    showtime: validTime,
  };
}

export function App() {
  const [route, setRoute] = useState<RouteState>(() => parseRouteFromLocation());

  useEffect(() => {
    const onPopState = () => {
      setRoute(parseRouteFromLocation());
      window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
    };
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  const navigateToBooking = (studioId: StudioId, showtime: string, seatId?: string) => {
    const params = new URLSearchParams({ studio: studioId, time: showtime });
    if (seatId) params.set("seat", seatId);
    const nextUrl = `/pesan?${params.toString()}`;
    window.history.pushState({}, "", nextUrl);
    setRoute({ page: "booking", studioId, showtime, seatId });
    window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
  };

  const navigateToLanding = () => {
    window.history.pushState({}, "", "/");
    setRoute((prev) => ({ ...prev, page: "landing" }));
    window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
  };

  if (route.page === "booking") {
    return (
      <Suspense
        fallback={
          <div className="route-fallback" role="status">
            Memuat halaman pesan tiket 3D...
          </div>
        }
      >
        <BookingPage
          key={`${route.studioId}-${route.showtime}-${route.seatId ?? ""}`}
          initialStudioId={route.studioId}
          initialShowtime={route.showtime}
          initialSeatId={route.seatId}
          onNavigateLanding={navigateToLanding}
        />
      </Suspense>
    );
  }

  return <LandingPage onNavigateBooking={navigateToBooking} />;
}

export default App;
