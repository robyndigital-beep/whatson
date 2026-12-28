import { Laugh, Music, Palette, PartyPopper, Star, Trophy, Users } from "lucide-react";

/** Poster colours, one per type. `ink` is the text colour that reads on `color`. */
export const CATEGORY_STYLES = [
  { name: "Music", color: "#1f4fff", ink: "#ffffff", Icon: Music },
  { name: "Arts & Theatre", color: "#7442f5", ink: "#ffffff", Icon: Palette },
  { name: "Sports", color: "#b8ec3a", ink: "#15101f", Icon: Trophy },
  { name: "Comedy", color: "#ff8a1f", ink: "#15101f", Icon: Laugh },
  { name: "Nightlife", color: "#ff4d94", ink: "#15101f", Icon: PartyPopper },
  { name: "Community", color: "#16c4b0", ink: "#15101f", Icon: Users },
  { name: "Other", color: "#ffd60a", ink: "#15101f", Icon: Star },
];

export const categoryStyle = (name: string | null) =>
  CATEGORY_STYLES.find((c) => c.name === name) ?? CATEGORY_STYLES[CATEGORY_STYLES.length - 1];
