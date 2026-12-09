import Link from "next/link";

const foto = "data:image/webp;base64,UklGRggEAABXRUJQVlA4IPwDAACQHACdASrwAAgBPp1Oo02lpCMiILmYMLATiWdu4Wz0Slk6Ki/n512y0A5AjpJabGOqrPhXns5Q31N7A/SzBGGWTJkyZMmTMia73MUHr16/g/iPKxzXr2efzcOkvvhW/oIFp4TtJcTyUJ79Xt7CBBZ0aTmW9Zov2NOjVky+u3WnlbDwKbYuT4G3WY8+VWvroFZ5rk3ToLW1dmzhWjFmEGEE9fqijAwYMGdm6LzR9yvX4g4vDqY8mTV3nXsJ+BllvCCbPLMIMcdR9WXTLu3EhRWgqHuurWcxSh76B5Mmen2tYcGax6zJ14CZO6YM3wAA/v0dibmeepywmeMeBgPjBL2YyLRJMFqs5r0aEIYY4zUQYd15VIZbPbgCsRYwjbYivmRiDmYDi6ocuJyqSrbIHc2yEvMt7NG9IcQMd8CNRFS2ncFQ83T4WCt/q/UYlUmfzSj3ULvJ52026T20uGDO2Qgm4o5WgQUgPMwS3zrmkES9OwYsJMaWjJPzxgeGh/kPQu26FxVX/DBIlPpib1LYA9TLxxrtVWisZ1IGyKK+pkRdXGvMMMn4cJyBeDtSpmsF4/Xuox7HFu55eo8MNix2bRO90AZJSuTTd8+B56pGOV0pP9iKCXK3KD9BsGuHw04FvTgEPwXvIAsSvKTQh99wwUBbtSZpjUY1Mz5lC6gyHGQqcIe8K46iLzrP+79oaruJ8y1Sf+lNKXGP0Jj7+KOw9JDx7rVFEINWy1N99RG6Xt9lMTfkzxPm8T1T8lGmKhaqr8kQAHmMytnT+KDX+1L2CxUYH5Um9EXsxyg9j6e1ccWjuCMGbLp7gaJV1DL+yjck7XDPFqn8vV4/XuUQ0PDj8tw+n2lzKsIgOCwWrUsDHOxKMfxY/taYkcjpnzXeXHW1h/qUiWeK+bfbLa1P8wjH4AV13Iu3Bf6w2VbyKz/6Xgc8+HkDJeWW7inLRf+2/wwzKj+y1hXKtKxplNBGBKU8s9TYMT5FKRv61slRNikc5mJ1OdtIp3hVoP8zJMmMqAdAOc8Q7VGHoUX+oIBeQtCXL42LvM9e+rGQt3V+Lewve+3qUUm8W3+R7evADJAtWGvculys/v233/Ye+GrU8SF/6Jmi2Rw0UQXx+i4e3iuTv+yvydZILnLyOKE0Fu/z2K5UjGtLj061JAvREUm2Futt367EYBOufobMG6SgW+Nxn5KGVNZG+2JOzPjUlloWInWzcwe2ESyTOhwUBT3+P81vBibI1G1pDJkZrHLdsABXSs9AhpVo+QAWuKiDISs9s3wtEBcH060s7Oc3ACZBHzlPJhh2Ij7a6rLl5fwQODtCYeoUaq7EwjPYQDLkGBqQ0oLGvQTEdcAqox54wAAAAAA=";
const compra = "https://montink.com/fora-da-pauta/camiseta-oficial-foradapauta-org-4ahc0";

export default function ApoioProjeto({voltar}:{voltar:string}){
 return <main className="mx-auto max-w-xl px-5 pt-5 pb-8 text-white">
    <header className="relative flex items-center justify-center pb-5">
      <Link href={voltar} aria-label="Voltar" className="absolute left-0 top-0 inline-flex min-h-11 min-w-11 items-center text-2xl">←</Link>
      <div className="flex flex-col items-center gap-2">
        <svg viewBox="0 0 24 24" width="48" height="48" fill="none" stroke="#F4C64D" strokeWidth="1.5" strokeLinejoin="round" aria-hidden="true"><path strokeLinecap="round" d="M19.5 12.57 12 20l-7.5-7.43C-3 5.3 7.8-1.8 12 5.8c4.2-7.6 15-0.5 7.5 6.77Z"/><path strokeLinecap="round" d="m12 5.8-4.1 4.1a1.8 1.8 0 0 0 2.55 2.55l2.2-2.2 5.3 5.3M7 15l2-2m1 4 2-2m1 4 2-2"/></svg>
        <h1 className="text-4xl font-extrabold tracking-tight">Apoio</h1>
      </div>
    </header>
    <section className="mx-auto max-w-md space-y-4 border-t border-slate-600 pt-5 text-center">
      <p className="text-base leading-6 text-slate-200">Ajude a manter o Fora da Pauta independente e gratuito.</p>
      <img src={foto} width={240} height={264} alt="Camiseta azul-marinho com a logomarca ForaDaPauta.org e frase institucional" className="mx-auto block h-auto w-full max-w-[340px] rounded-xl"/>
      <h2 className="text-xl font-bold">Camiseta Oficial ForaDaPauta.org</h2>
      <p className="text-slate-200">Vista essa ideia. Ao adquirir a camiseta oficial, você contribui para que nosso projeto continue gratuito e acessível a todos.</p>
      <p className="text-2xl font-bold">R$ 64,90 <span className="text-sm font-normal text-slate-300">+ frete</span></p>
      <a href={compra} target="_blank" rel="noopener noreferrer" className="block rounded-xl bg-[#F4C64D] px-5 py-4 font-bold text-[#0C192B]">Adquirir camiseta <span aria-hidden="true">↗</span></a>
      <p className="text-xs leading-5 text-slate-300">A compra, o pagamento e a entrega são realizados pela loja Montink. O botão abre a loja em outra aba.</p>
      <Link href={voltar} className="inline-flex min-h-12 items-center font-semibold text-[#F4C64D]">← Voltar</Link>
    </section>
 </main>;
}
