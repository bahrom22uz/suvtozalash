import { createFileRoute } from "@tanstack/react-router";
import { Viewer } from "@/components/evaporator/Viewer";

export const Route = createFileRoute("/")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Bioko‘mir quyosh bug‘latgichi — 3D yig‘ilish" },
      { name: "description", content: "Sho‘r suvni quyosh energiyasida chuchuklashtiruvchi bioko‘mir bug‘latgichining 3D animatsiyasi." },
    ],
  }),
  component: Viewer,
});
