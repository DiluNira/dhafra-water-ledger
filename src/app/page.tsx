import { Suspense } from "react";
import DashboardClient from "@/components/DashboardClient";
import { fetchLiwaWeather } from "@/lib/weather";

async function DashboardWithWeather() {
  const weather = await fetchLiwaWeather();
  return <DashboardClient initialWeather={weather} />;
}

export default function HomePage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#f7f9f9] flex items-center justify-center text-sm text-[#0f4c5c] font-medium">
          Loading Dhafra Water Ledger…
        </div>
      }
    >
      <DashboardWithWeather />
    </Suspense>
  );
}
