// Escala comum e zero verdadeiro. Ausência não vira zero; negativos têm sentido oposto.
export type ValorVisual = number | null;
export function escalaBarras(valores: ValorVisual[]) {
  const validos=valores.filter((v):v is number=>typeof v==="number"&&Number.isFinite(v));
  const min=Math.min(0,...validos),max=Math.max(0,...validos);
  const amplitude=max-min;
  const zero=amplitude&&min<0?(-min/amplitude)*100:0;
  return {zero, barra(valor:ValorVisual) {
    if(valor===null||!Number.isFinite(valor))return null;
    if(!amplitude)return {left:0,width:0};
    const pos=((valor-min)/amplitude)*100;
    return {left:Math.min(zero,pos),width:Math.abs(pos-zero)};
  }};
}
