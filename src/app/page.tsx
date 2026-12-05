import { SmoothScroll } from "@/components/SmoothScroll";
import { SceneLayer } from "@/components/SceneLayer";
import { Intro } from "@/components/Intro";
import { Header } from "@/components/Header";
import { Hud } from "@/components/Hud";
import { Chapters } from "@/components/Chapters";

export default function Home() {
  return (
    <>
      <SmoothScroll />
      <SceneLayer />
      <Intro />
      <Header />
      <Hud />
      <main>
        <Chapters />
      </main>
    </>
  );
}
