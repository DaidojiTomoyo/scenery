import { SceneGallery } from "@/components/scene-gallery";
import { scenes } from "@/components/tours/destinations";

export default function Home() {
  return <SceneGallery items={scenes} />;
}
