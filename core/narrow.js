// A model may quote a whole sentence as the difference. People need to see the words that changed, so the shared start and end are cut off.
const bare = (w) => w.toLowerCase().replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '');
export function narrow(signed, voiced) {
  const a = signed.split(/\s+/).filter(Boolean), b = voiced.split(/\s+/).filter(Boolean); let i = 0, j = 0;
  while (i < a.length && i < b.length && bare(a[i]) === bare(b[i])) i++;
  while (j < a.length - i && j < b.length - i && bare(a[a.length - 1 - j]) === bare(b[b.length - 1 - j])) j++;
  const cut = b.slice(i, b.length - j).join(' ').replace(/[.,;:!?]+$/, ''); return cut || voiced; // only something left out: keep the quote as it was
}
