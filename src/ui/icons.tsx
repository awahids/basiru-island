/** 15x15 pixel icons, drawn as text so they stay editable. */
const ART = {
  sun: ["       #       ", "       #       ", "  #         #  ", "   #  ###  #   ", "     #####     ", "    #######    ", "    #######    ", "##  #######  ##", "    #######    ", "     #####     ", "   #  ###  #   ", "  #         #  ", "       #       ", "       #       "],
  plus: ["", "", "", "       ##      ", "       ##      ", "       ##      ", "       ##      ", "   ##########  ", "   ##########  ", "       ##      ", "       ##      ", "       ##      ", "       ##      "],
  minus: ["", "", "", "", "", "", "", "   ##########  ", "   ##########  "],
};
export function Icon({ name }: { name: keyof typeof ART }) {
  const d = ART[name].flatMap((row, y) => [...row.matchAll(/#+/g)].map((m) => `M${m.index} ${y}h${m[0].length}v1h-${m[0].length}z`)).join("");
  return <svg viewBox="0 0 15 15" width="30" height="30" shapeRendering="crispEdges" aria-hidden="true"><path d={d} fill="currentColor" /></svg>;
}
