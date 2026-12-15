import { getCurrentWindow } from "@tauri-apps/api/window";

type Direction =
  | "North"
  | "South"
  | "East"
  | "West"
  | "NorthEast"
  | "NorthWest"
  | "SouthEast"
  | "SouthWest";

const EDGES: { direction: Direction; className: string }[] = [
  { direction: "North", className: "left-3 right-3 top-0 h-[3px] cursor-n-resize" },
  { direction: "South", className: "bottom-0 left-3 right-3 h-[3px] cursor-s-resize" },
  { direction: "West", className: "bottom-3 left-0 top-3 w-[3px] cursor-w-resize" },
  { direction: "East", className: "bottom-3 right-0 top-3 w-[3px] cursor-e-resize" },
  { direction: "NorthWest", className: "left-0 top-0 h-3 w-3 cursor-nwse-resize" },
  { direction: "NorthEast", className: "right-0 top-0 h-3 w-3 cursor-nesw-resize" },
  { direction: "SouthWest", className: "bottom-0 left-0 h-3 w-3 cursor-nesw-resize" },
  { direction: "SouthEast", className: "bottom-0 right-0 h-3 w-3 cursor-nwse-resize" },
];

export function ResizeHandles() {
  return (
    <>
      {EDGES.map((edge) => (
        <div
          key={edge.direction}
          aria-hidden="true"
          className={`absolute z-20 ${edge.className}`}
          onPointerDown={(event) => {
            event.preventDefault();
            event.stopPropagation();
            void getCurrentWindow().startResizeDragging(edge.direction);
          }}
        />
      ))}
    </>
  );
}
