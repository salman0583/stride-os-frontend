/**
 * Reversible UI visibility switches.
 * Temporarily hides scanner UI on Counter POS and Purchase Receiving until
 * physical USB/Bluetooth barcode scanner hardware is tested and rolled out.
 */
export function isBarcodeScannerEnabled(): boolean {
  return import.meta.env.VITE_ENABLE_BARCODE_SCANNER === "true";
}
