type OpenParams = {
  rect: DOMRect;
  value: string;
  type?: string;
  path?: any;
  nodeId?: string;
  propKey?: string | null;
};

let opener: ((p: OpenParams) => void) | null = null;

export const setOverlayOpener = (fn: (p: OpenParams) => void) => {
  opener = fn;
};

export const openOverlayEditor = (params: OpenParams) => {
  if (!opener) return;
  opener(params);
};

export default {
  setOverlayOpener,
  openOverlayEditor,
};
