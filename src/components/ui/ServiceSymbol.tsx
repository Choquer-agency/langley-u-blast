const paths = {
  diy: "M1 6 10 1 19 6V15L10 20 1 15Z",
  dropoff: "M1 4H9V1L19 10.5 9 20V17H1L7 10.5Z",
  bigbay: "M1 20V7L6 1H19V20H15V6H6V20Z",
  automotive: "M5 2H15L19 10.5 15 19H5L1 10.5Z M7 8H13V13H7Z",
  removal: "M2 15 12 5H18L8 15Z M3 19H17",
  wood: "M2 5 14 2 18 5V16L6 19 2 16Z M6 19V8L18 5 M2 5 6 8",
  etching: "M10 1 19 10.5 10 20 1 10.5Z M6 12 12 6 M9 15 15 9",
  bead: "M10 2 16 5 18 12 13 18 6 18 2 12 4 5Z M4 5 10 8 16 5",
  soda: "M2 15 6 11 10 15 6 19Z M9 7 14 2 19 7 14 12Z",
  walnut: "M10 1 17 5 19 13 14 19 7 20 2 14 2 7Z M10 1 8 8 12 13 7 20",
  location: "M3 5 7 2H13L17 5V11L10 20 3 11Z M8 6H12V10H8Z",
  fit: "M2 9V2H9 M18 12V19H11 M2 2 8 8 M18 19 12 13",
  faq: "M2 3H15L18 6V15H9L4 19V15H2Z M6 7H14 M6 11H11",
  booking: "M2 5H18V18H2Z M6 2V7 M14 2V7 M6 12 9 15 14 10",
};
export type SymbolName = keyof typeof paths;

export default function ServiceSymbol({name, placement}: {name: SymbolName; placement: "home" | "menu"}) {
  const gradient = `symbol-${placement}-${name}`;
  return <svg className="service-symbol" width="19" height="20" viewBox="0 0 20 21" aria-hidden="true" focusable="false">
    <defs><linearGradient id={gradient} x2="100%" y2="100%">
      <stop stopColor="#289fbf"/><stop offset="1" stopColor="#153e80"/>
    </linearGradient></defs>
    <path d={paths[name]} fill="none" stroke={`url(#${gradient})`} strokeWidth="1.6" strokeLinejoin="round" strokeLinecap="round"/>
  </svg>;
}
