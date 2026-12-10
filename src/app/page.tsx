import DashboardClient from "@/components/DashboardClient";
import { fetchLiwaWeather } from "@/lib/weather";

export default async function HomePage() {
  const weather = await fetchLiwaWeather();
  return <DashboardClient initialWeather={weather} />;
}
