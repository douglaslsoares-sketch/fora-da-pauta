import fluxo from "@/data/eleicoes/gerado/fluxo-financeiro-convenios-londrina.json";

type V = number|null;
type Discriminacao={fonteValidada:boolean;registros:{tipoAquisicao:string;valor:V;favorecido:string}[];somaLinhas:V;linhasIguais:number;coincide:boolean};
type Movimento={movimento:string;tipo:string;data:string;valor:V;tipoDocumento:string;fornecedor:string;discriminacao?:Discriminacao};
type Pagamentos={fonteValidada:boolean;registros:number;conflitantes:number;semMovimento:number;semValor:number;semData:number;porTipo:{tipo:string;registros:number;valor:V}[];fiscais:{registros:number;valor:V};intermediarios:{registros:number;valor:V};outros:{registros:number;valor:V};somaRegistros:V;primeiro:string;ultimo:string;movimentos:Movimento[]};
type Instrumento={numero:string;idProposta:string;repassePrevisto:V;desembolsado:V;valorGlobal:V;contrapartidaPrevista:V;contrapartidaIngressada:V;rendimentos:V;saldoConta:V;remanescenteTesouro:V;remanescenteConvenente:V;situacao:string;inicio:string;fim:string;limitePrestacao:string;pagamentos:Pagamentos};
type Fonte={url:string;lastModified:string|null;sha256:string};
const d=fluxo as {coletadoEm:string;fonteConvenios:Fonte;fontePagamentos:{ok:boolean;fonte:Fonte|null};fonteOBTV:Fonte|null;instrumentos:Instrumento[]};
const reais=(v:V)=>v===null?"Não informado":(v/100).toLocaleString("pt-BR",{style:"currency",currency:"BRL"});
const percentual=(n:number)=>n.toLocaleString("pt-BR",{minimumFractionDigits:1,maximumFractionDigits:2})+"%";
const iso=(v:string)=>v ? v.split("-").reverse().join("/") : "Não informada";
const dt=(v:string|null)=>v&&Number.isFinite(Date.parse(v))?new Date(v).toLocaleDateString("pt-BR",{timeZone:"America/Sao_Paulo"}):"Não informada";
function dividir(n:V,d:V):number|null {return n!==null&&d!==null&&n>=0&&d>0?n/d*100:null;}
const saldoPositivo=(i:Instrumento)=>i.saldoConta!==null&&i.saldoConta>0;
const repasseParcial=(i:Instrumento)=>i.repassePrevisto!==null&&i.desembolsado!==null&&i.repassePrevisto>0&&i.desembolsado>=0&&i.desembolsado<i.repassePrevisto;
export type FiltroFluxo = ""|"saldo"|"repasse"|"pagamentos"|"intermediarias";
export function correspondeFluxo(numero:string,filtro:FiltroFluxo){
  const i=d.instrumentos.find(x=>x.numero===numero);
  if(!i)return false;
  if(filtro==="saldo")return saldoPositivo(i);
  if(filtro==="repasse")return repasseParcial(i);
  if(filtro==="intermediarias")return i.pagamentos.intermediarios.registros>0;
  if(filtro==="pagamentos")return i.pagamentos.fonteValidada&&i.pagamentos.registros>0;
  return true;
}
export const coberturaFluxo={
  total:d.instrumentos.length,
  saldoInformado:d.instrumentos.filter(i=>i.saldoConta!==null).length,
  saldoPositivo:d.instrumentos.filter(saldoPositivo).length,
  repasseParcial:d.instrumentos.filter(repasseParcial).length,
  comPagamentos:d.instrumentos.filter(i=>i.pagamentos.fonteValidada&&i.pagamentos.registros>0).length,
  intermediarias:d.instrumentos.reduce((a,i)=>a+i.pagamentos.intermediarios.registros,0),
  discriminadas:d.instrumentos.flatMap(i=>i.pagamentos.movimentos).filter(m=>m.discriminacao?.coincide).length,
  fontePagamentosValidada:d.fontePagamentos.ok
};

export function DestaqueFluxo({numero}:{numero:string}){
  const i=d.instrumentos.find(x=>x.numero===numero);
  if(!i||(!saldoPositivo(i)&&!repasseParcial(i)&&!i.pagamentos.intermediarios.registros))return null;
  return <div className="mt-2 rounded-lg border border-[#4C617C] p-2 text-sm text-slate-200">
    <p className="font-semibold">Convênio {numero} — dados a acompanhar</p>
    {saldoPositivo(i)&&<p>Saldo em conta informado: {reais(i.saldoConta)}</p>}
    {repasseParcial(i)&&<p>Repasse federal liberado: {percentual(dividir(i.desembolsado,i.repassePrevisto)??0)} do previsto</p>}
    {!!i.pagamentos.intermediarios.registros&&<p>{i.pagamentos.intermediarios.registros} transferências intermediárias registradas: {reais(i.pagamentos.intermediarios.valor)}. Confira a discriminação abaixo.</p>}
    <p className="mt-1 text-xs text-slate-300">Fonte Transferegov · {dt(d.fonteConvenios.lastModified)}. Não indica irregularidade.</p>
  </div>;
}

export function FluxoFinanceiro({numero}:{numero:string}){
  const i=d.instrumentos.find(x=>x.numero===numero);
  if(!i)return <p className="text-sm text-slate-300">Fluxo financeiro não localizado neste instrumento.</p>;
  const p=i.pagamentos;
  const liberado=dividir(i.desembolsado,i.repassePrevisto);
  const valores=[i.desembolsado,i.contrapartidaIngressada,i.rendimentos];
  const recursos=valores.every(x=>x!==null&&x>=0)?valores.reduce<number>((a,b)=>a+(b??0),0):null;
  // Esta divisão compara registros com referência fiscal com recursos informados, não atribui despesa
  // à emenda, não estima saldo, não concilia extrato, nem atesta finalidade.
  const diaConvenio=d.fonteConvenios.lastModified?dt(d.fonteConvenios.lastModified):null;
  const diaPagamento=d.fontePagamentos.fonte?.lastModified?dt(d.fontePagamentos.fonte.lastModified):null;
  const mesmoDia=!!diaConvenio&&diaConvenio===diaPagamento;
  const proporcao=mesmoDia&&recursos!==null&&Number.isSafeInteger(recursos)&&p.fonteValidada&&p.conflitantes===0&&p.semMovimento===0&&p.semValor===0&&p.intermediarios.registros===0&&p.outros.registros===0?dividir(p.fiscais.valor,recursos):null;
  return <section className="space-y-3 rounded-xl border border-[#4C617C] bg-[#14253A] p-3">
    <h6 className="text-base font-semibold text-[#F4C64D]">Quanto entrou, foi pago e permanece em conta?</h6>
    <p className="text-xs text-slate-300">Dados do instrumento inteiro. Podem incluir outras emendas, contrapartidas e rendimentos; não são valores atribuíveis exclusivamente ao parlamentar ou a uma emenda.</p>
    <dl className="grid gap-2 sm:grid-cols-2">
      {([["Repasse federal previsto",i.repassePrevisto],["Desembolso federal registrado",i.desembolsado],["Contrapartida ingressada",i.contrapartidaIngressada],["Rendimentos informados",i.rendimentos]] as const).map(([label,v])=><div key={label}><dt className="text-xs text-slate-300">{label}</dt><dd className="font-semibold tabular-nums">{reais(v)}</dd></div>)}
    </dl>
    {liberado!==null&&<div className="rounded-lg bg-[#0C192B] p-3">
      <p className="text-sm font-semibold">Repasse federal liberado: {percentual(liberado)} do previsto</p>
      {liberado<=100&&<progress aria-label="Percentual de repasse liberado" className="mt-2 block h-2 w-full accent-[#F4C64D]" value={liberado} max={100}/>}
      {repasseParcial(i)&&<p className="mt-2 text-sm">Diferença entre previsto e desembolsado: {reais((i.repassePrevisto??0)-(i.desembolsado??0))}. É repasse ainda não registrado como desembolsado, não saldo em conta.</p>}
      {liberado>100&&<p className="mt-2 text-sm">Desembolso superior ao repasse previsto no cadastro. Conferir atualizações e ajustes do instrumento.</p>}
    </div>}
    <div className="rounded-lg border border-[#4C617C] bg-[#0C192B] p-3">
      <p className="text-xs text-slate-300">Saldo em conta informado no cadastro</p>
      <p className="mt-1 text-xl font-bold text-[#F4C64D] tabular-nums">{reais(i.saldoConta)}</p>
      <p className="mt-1 text-xs text-slate-300">Arquivo do Transferegov de {dt(d.fonteConvenios.lastModified)}. Não é extrato em tempo real. Saldo não significa dinheiro ocioso ou desvio; confira vigência, parcelas, obrigações e bloqueios.</p>
    </div>
    <dl className="grid gap-2 sm:grid-cols-2">
      <div><dt className="text-xs text-slate-300">Saldo remanescente — Tesouro (campo oficial)</dt><dd className="font-semibold">{reais(i.remanescenteTesouro)}</dd></div>
      <div><dt className="text-xs text-slate-300">Saldo remanescente — convenente (campo oficial)</dt><dd className="font-semibold">{reais(i.remanescenteConvenente)}</dd></div>
    </dl>
    <p className="text-xs text-slate-300">Os campos de saldo remanescente não substituem o comprovante da devolução ou do encerramento da conta.</p>
    <div className="rounded-lg border border-[#344760] p-3">
      <p className="font-semibold">Pagamentos e movimentações registrados</p>
      {!p.fonteValidada?<p className="mt-2 text-sm text-slate-300">A fonte de pagamentos não pôde ser validada; a aplicação do recurso continua indeterminada.</p>:p.registros===0?<p className="mt-2 text-sm text-slate-300">Nenhuma movimentação validada neste recorte. Isso não comprova que nada foi pago.</p>:<>
        <p className="mt-1 text-sm">{p.registros.toLocaleString("pt-BR")} movimentos únicos · arquivo de {dt(d.fontePagamentos.fonte?.lastModified??null)}.</p>
        <dl className="mt-3 space-y-2">
          {p.porTipo.map(t=><div key={t.tipo}><dt className="text-xs text-slate-300">{t.tipo} ({t.registros})</dt><dd className="font-semibold tabular-nums">{reais(t.valor)}</dd></div>)}
        </dl>
        <p className="mt-3 font-semibold text-sm">Soma dos movimentos localizados: {reais(p.somaRegistros)}</p>
        <dl className="mt-3 space-y-2 border-t border-[#344760] pt-3">
          <div><dt className="text-xs text-slate-300">Movimentos com referência de nota fiscal ou invoice ({p.fiscais.registros})</dt><dd className="font-semibold">{p.fiscais.registros?reais(p.fiscais.valor):"Não localizados"}</dd></div>
          <div><dt className="text-xs text-slate-300">Transferências para conta do convenente — OBTV ({p.intermediarios.registros})</dt><dd className="font-semibold">{p.intermediarios.registros?reais(p.intermediarios.valor):"Não localizadas"}</dd></div>
          {!!p.outros.registros&&<div><dt className="text-xs text-slate-300">Outros tipos de documento ({p.outros.registros})</dt><dd className="font-semibold">{reais(p.outros.valor)}</dd></div>}
        </dl>
        {!!p.intermediarios.registros&&<p className="mt-2 text-xs text-slate-300">OBTV para o convenente é uma transferência intermediária que pode ser autorizada. A discriminação dos pagamentos finais é conferida separadamente, sem somá-la novamente ao movimento de origem.</p>}
        <p className="mt-3 text-sm font-semibold">Percentual comprovadamente aplicado na finalidade: não determinado.</p>
        {(p.conflitantes||p.semMovimento||p.semValor)>0&&<p className="mt-2 text-xs text-slate-300">{p.conflitantes} linhas conflitantes; {p.semMovimento} sem identificador de movimento; {p.semValor} sem valor válido. Não extrapolamos o total.</p>}
        {p.ultimo&&<p className="mt-2 text-sm">Último pagamento registrado neste arquivo: {iso(p.ultimo)}.</p>}
        {proporcao!==null&&<div className="mt-3 rounded-lg bg-[#0C192B] p-3">
          <p className="font-semibold">{percentual(proporcao)} — relação bruta dos pagamentos com referência fiscal aos recursos informados</p>
          <p className="mt-1 text-xs text-slate-300">Divisão dos valores com referência fiscal por {reais(recursos)} (desembolso + contrapartida ingressada + rendimentos). Não é a proporção comprovadamente aplicada na finalidade; tributos, devoluções, ajustes, pagamentos intermediários ou lacunas podem impedir a conciliação.</p>
        </div>}
        {proporcao===null&&<p className="mt-2 text-xs text-slate-300">Não calculamos uma relação de pagamentos com os recursos informados quando faltam entradas, há transferências intermediárias ou as fontes não são compatíveis.</p>}
        <details className="mt-3">
          <summary className="min-h-11 cursor-pointer py-2 text-sm font-semibold text-[#F4C64D]">Conferir movimentos e favorecidos identificados</summary>
          <ul className="mt-2 space-y-2">{p.movimentos.map(m=><li key={m.movimento} className="rounded-lg bg-[#0C192B] p-2 text-sm">
            <p className="font-semibold">{reais(m.valor)} · {iso(m.data)}</p>
            <p className="mt-1 text-slate-300">{m.tipo || "Tipo não informado"} · {m.tipoDocumento || "Tipo de documento não informado"}</p>
            <p className="mt-1">{m.fornecedor || "Favorecido não exibido: não identificado como pessoa jurídica"}</p>
            <p className="mt-1 text-xs text-slate-300">Movimento {m.movimento}</p>
            {m.discriminacao&&<div className="mt-2 rounded-lg border border-[#4C617C] p-2">
              <p className="font-semibold">Discriminação da transferência intermediária</p>
              {!m.discriminacao.fonteValidada?<p className="mt-1 text-xs text-slate-300">Fonte de detalhamento ainda não validada.</p>:m.discriminacao.registros.length===0?<p className="mt-1 text-xs text-slate-300">Nenhuma linha de discriminação localizada pelo ID do movimento. Solicite os comprovantes; ausência não prova irregularidade.</p>:<>
                <p className="mt-1 text-xs">{m.discriminacao.registros.length} linha(s) · soma: {reais(m.discriminacao.somaLinhas)}.</p>
                <p className="mt-1 text-xs text-slate-300">{m.discriminacao.coincide?"A soma das linhas coincide com o valor da movimentação; não comprova a entrega ou a finalidade.":"A conciliação das linhas com o movimento não foi confirmada; confira os documentos e eventuais repetições."}</p>
                {m.discriminacao.registros.map((q,j)=><div key={j} className="mt-2 border-t border-[#344760] pt-2 text-xs"><p>{reais(q.valor)} · {q.tipoAquisicao || "Tipo de aquisição não informado"}</p><p>{q.favorecido || "Favorecido não exibido: não identificado como pessoa jurídica"}</p></div>)}
              </>}
            </div>}
          </li>)}</ul>
        </details>
      </>}
      <p className="mt-2 text-xs text-slate-300">O pagamento registrado não comprova o objeto adquirido, sua entrega ou a compatibilidade com o plano de trabalho. Não inferimos quanto da emenda foi aplicado sem conciliação específica.</p>
    </div>
    <div className="rounded-lg border border-[#344760] p-3 text-sm">
      <p className="font-semibold">O que ainda precisa ser esclarecido?</p>
      <ul className="mt-2 list-disc space-y-1 pl-5 text-slate-200">
        {saldoPositivo(i)&&<li>Qual é a destinação prevista para o saldo? Há obrigações, bloqueios ou devolução a realizar?</li>}
        {repasseParcial(i)&&<li>Por que a diferença entre o repasse previsto e o desembolso permanece no cadastro?</li>}
        {!!p.intermediarios.registros&&<li>As transferências para conta do convenente têm discriminação, autorização e documentos de execução correspondentes?</li>}
        <li>Os pagamentos correspondem aos itens, metas e prazos do plano original ou a alterações oficialmente aprovadas?</li>
        <li>Quais notas fiscais, termos de recebimento, extratos e relatórios comprovam a aplicação e a entrega?</li>
      </ul>
      <p className="mt-2 text-xs text-slate-300">São perguntas de fiscalização, não indícios de culpa. A autoria da emenda e a execução do recurso são responsabilidades distintas.</p>
    </div>
    <p className="text-xs text-slate-300">Situação do cadastro: {i.situacao || "Não informada"}. Vigência até {iso(i.fim)}. Prazo de prestação de contas: {iso(i.limitePrestacao)}.</p>
    <div className="space-y-1 text-sm"><a href={d.fonteConvenios.url} target="_blank" rel="noopener noreferrer" className="block py-2 text-[#F4C64D] underline">Fonte: cadastro de convênios do Transferegov</a>{d.fontePagamentos.fonte&&p.fonteValidada&&<a href={d.fontePagamentos.fonte.url} target="_blank" rel="noopener noreferrer" className="block py-2 text-[#F4C64D] underline">Fonte: pagamentos a favorecidos (arquivo de dados abertos)</a>}{d.fonteOBTV&&<a href={d.fonteOBTV.url} target="_blank" rel="noopener noreferrer" className="block py-2 text-[#F4C64D] underline">Fonte: discriminação OBTV para o convenente</a>}</div>
  </section>;
}
