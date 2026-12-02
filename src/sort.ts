// Library sort orders contributed to the core sort dropdown: by camera, lens,
// focal length, and ISO. Each comparator is ascending and the toolbar's
// direction toggle flips all of it, blanks included, so a comparator that
// should keep blanks at the end has to lead with them while descending.

import type { CatalogPhoto, SortDirection } from "./safelight";

export type Compare = (a: CatalogPhoto, b: CatalogPhoto) => number;

export interface SortDef {
  id: string;
  label: string;
  compare: Compare;
  /** The photo fields the comparator reads: the Library sorts again only when
   *  one of them changes. */
  reads: readonly (keyof CatalogPhoto)[];
}

const PREFIX = "com.safelight.advanced-library-sort";

/** True while the ascending comparator should put photos without the value first. */
export type BlanksLead = () => boolean;

/** Kept last, blanks lead the ascending comparator while descending, so the flip ends with them. */
export function blanksLead(keepLast: boolean, direction: SortDirection): boolean {
  return keepLast && direction === "desc";
}

function blankOrder(aBlank: boolean, bBlank: boolean, lead: BlanksLead): number | null {
  if (aBlank && bBlank) return 0;
  if (!aBlank && !bBlank) return null;
  const sign = lead() ? -1 : 1;
  return aBlank ? sign : -sign;
}

function text(get: (p: CatalogPhoto) => string | undefined, lead: BlanksLead): Compare {
  return (a, b) => {
    const av = (get(a) ?? "").trim().toLowerCase();
    const bv = (get(b) ?? "").trim().toLowerCase();
    return blankOrder(!av, !bv, lead) ?? av.localeCompare(bv);
  };
}

function num(get: (p: CatalogPhoto) => number | undefined, lead: BlanksLead): Compare {
  return (a, b) => {
    const av = get(a);
    const bv = get(b);
    if (av == null || bv == null) return blankOrder(av == null, bv == null, lead) ?? 0;
    return av - bv;
  };
}

// Camera = make + model (e.g. "NIKON CORPORATION NIKON D5300"), trimmed.
function cameraName(p: CatalogPhoto): string {
  return `${p.exif.cameraMake ?? ""} ${p.exif.cameraModel ?? ""}`.trim();
}

/** The four sorts; `lead` decides where blanks go, read on every compare. */
export function buildSorts(lead: BlanksLead): SortDef[] {
  return [
    { id: `${PREFIX}.camera`, label: "Camera", compare: text(cameraName, lead), reads: ["exif"] },
    { id: `${PREFIX}.lens`, label: "Lens", compare: text((p) => p.exif.lens, lead), reads: ["exif"] },
    {
      id: `${PREFIX}.focal`,
      label: "Focal length",
      compare: num((p) => p.exif.focalLength, lead),
      reads: ["exif"],
    },
    { id: `${PREFIX}.iso`, label: "ISO", compare: num((p) => p.exif.iso, lead), reads: ["exif"] },
  ];
}

/** Blanks follow the direction: last ascending, first descending, as core's own sorts. */
export const SORTS: SortDef[] = buildSorts(() => false);
