export { VIXARA_CATALOG } from "../../backend/catalog.js";

export function attachViews(products, fallbackStyledShot) {
  return products.map(p => {
    const mainImg = p.img || (p.images && p.images[0]) || "";
    let viewsList = [];
    if (Array.isArray(p.images) && p.images.length > 1) {
      viewsList = p.images.map((imgSrc, idx) => ({
        label: idx === 0 ? "Front" : idx === 1 ? "Angle" : idx === 2 ? "Detail" : `View ${idx + 1}`,
        img: imgSrc,
        zoom: idx === 2
      }));
    } else {
      viewsList = [
        { label: "Front", img: mainImg, zoom: false },
        { label: "Detail", img: mainImg, zoom: true },
        ...(fallbackStyledShot ? [{ label: "Styled", img: fallbackStyledShot, zoom: false }] : []),
      ];
    }
    return {
      ...p,
      status: p.status || "Available",
      img: mainImg,
      views: viewsList
    };
  });
}
