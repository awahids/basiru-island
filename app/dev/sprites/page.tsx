import { notFound } from "next/navigation";
import { SpriteLab } from "../../../src/ui/SpriteLab";

export const metadata = { title: "Sprites" };
export default function Page() {
  if (process.env.NODE_ENV === "production" && !process.env.SPRITE_LAB) notFound();
  return <SpriteLab />;
}
