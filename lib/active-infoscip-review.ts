export function activeInfoscipReview(review: string, inspection?: {latitude:number|null;longitude:number|null;notes:string}) {
  const confirmed = inspection && inspection.latitude !== null && inspection.longitude !== null && inspection.notes.includes("[Localização conferida]");
  if (!confirmed) return review;
  return review.split("\n").filter(line => !/^(Múltiplos endereços cadastrais:|Conferir endereço atual do cadastro:|Novo registro:.*localiza)/i.test(line.trim())).join("\n").trim();
}
