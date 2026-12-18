import { EffectScene } from "../../components/effect-scene";

export const metadata = { title: "ASCII Experiments | Luis Rojas" };

export default function Experiments() {
  return <main className="experiment" aria-label="Rotating IBM logo. Scroll down to release the blue wave, or up to reverse it"><EffectScene experiment /></main>;
}
