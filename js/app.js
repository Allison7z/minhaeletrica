'use strict';
/* =====================================================================
   MinhaElétrica: Etapa 1 (Circuito Rápido)
   Referência: ABNT NBR 5410 e padrão Light RJ (RECON-BT).
   Condutor de cobre, isolação PVC 70 °C, 30 °C ambiente.
   ===================================================================== */

/* ---------------------------------------------------------------------
   1) TABELAS
   --------------------------------------------------------------------- */

/** Seções comerciais (mm²) consideradas. */
const SECOES = [1.5, 2.5, 4, 6, 10, 16, 25, 35, 50];

/** Disjuntores comerciais (A). */
const DISJUNTORES = [10, 16, 20, 25, 32, 40, 50, 63, 70, 80, 90, 100];

/**
 * Capacidade de condução (A), NBR 5410 Tabela 36, cobre PVC 70 °C.
 * [método][condutores carregados][seção] -> ampères.
 * B1 = eletroduto na parede de alvenaria; A1 = eletroduto em parede isolante;
 * D = eletroduto enterrado.
 */
const CAPACIDADE = {
  A1: {
    2: { 1.5: 14.5, 2.5: 19.5, 4: 26, 6: 34, 10: 46, 16: 61, 25: 80, 35: 99, 50: 119 },
    3: { 1.5: 13.5, 2.5: 18, 4: 24, 6: 31, 10: 42, 16: 56, 25: 73, 35: 89, 50: 108 }
  },
  B1: {
    2: { 1.5: 17.5, 2.5: 24, 4: 32, 6: 41, 10: 57, 16: 76, 25: 101, 35: 125, 50: 151 },
    3: { 1.5: 15.5, 2.5: 21, 4: 28, 6: 36, 10: 50, 16: 68, 25: 89, 35: 110, 50: 134 }
  },
  D: {
    2: { 1.5: 22, 2.5: 29, 4: 38, 6: 47, 10: 63, 16: 81, 25: 104, 35: 125, 50: 148 },
    3: { 1.5: 18, 2.5: 24, 4: 31, 6: 39, 10: 52, 16: 67, 25: 86, 35: 103, 50: 122 }
  }
};

/** Fator de agrupamento (circuitos no mesmo eletroduto), NBR 5410 Tabela 42. */
const FATOR_AGRUPAMENTO = { 1: 1.0, 2: 0.80, 3: 0.70, 4: 0.65, 5: 0.60, 6: 0.57, 7: 0.52, 9: 0.50 };

/** Resistividade do cobre (ohm·mm²/m), valor conservador para condutor aquecido (~70 °C). */
const RHO_COBRE = 0.0225;

/** Queda de tensão máxima aceita (%). */
const QUEDA_MAX = 4;

/**
 * Ligações possíveis por sistema (padrão Light RJ).
 * fases: 1 ou 3 | tensao: tensão do circuito (V) | cond: condutores carregados
 * polos: polos do disjuntor | cores: condutores para a legenda.
 */
const COR = {
  F1: { cls: 'fio-f', txt: 'Fase F1 (vermelho com anilha F1)' },
  F2: { cls: 'fio-f', txt: 'Fase F2 (vermelho com anilha F2)' },
  F3: { cls: 'fio-f', txt: 'Fase F3 (vermelho com anilha F3)' },
  N:  { cls: 'fio-n', txt: 'Neutro (azul-claro)' },
  PE: { cls: 'fio-pe', txt: 'Terra PE (verde)' }
};
const LIG_127 = { id: '127', nome: '127 V (Fase + Neutro)', tensao: 127, fases: 1, cond: 2, polos: 1, cores: [COR.F1, COR.N, COR.PE] };
const LIG_220_FF = { id: '220', nome: '220 V (Fase + Fase)', tensao: 220, fases: 1, cond: 2, polos: 2, cores: [COR.F1, COR.F2, COR.PE] };
const LIG_220_3F = { id: '220t', nome: '220 V trifásico (3 Fases)', tensao: 220, fases: 3, cond: 3, polos: 3, cores: [COR.F1, COR.F2, COR.F3, COR.PE] };

const LIGACOES = {
  mono: [LIG_127],
  bi: [LIG_127, LIG_220_FF],
  tri: [LIG_127, LIG_220_FF, LIG_220_3F]
};

/**
 * Tipos de circuito.
 * secMin: seção mínima (NBR 5410: 1,5 mm² iluminação, 2,5 mm² força)
 * fp: fator de potência sugerido | idr: 'obrig' ou 'rec' | curva: curva do disjuntor
 */
const TIPOS = {
  ilum:         { nome: 'Iluminação', secMin: 1.5, fp: 0.92, idr: 'rec', curva: 'B ou C' },
  tug:          { nome: 'TUG (Geral)', secMin: 2.5, fp: 1.0, idr: 'rec', curva: 'B ou C' },
  tug_coz:      { nome: 'TUG (Cozinha / Área de Serviço)', secMin: 2.5, fp: 1.0, idr: 'obrig', curva: 'C' },
  tue_chuveiro: { nome: 'TUE: Chuveiro', secMin: 2.5, fp: 1.0, idr: 'obrig', curva: 'B ou C' },
  tue_ar:       { nome: 'TUE: Ar-condicionado', secMin: 2.5, fp: 0.85, idr: 'rec', curva: 'C' },
  tue_forno:    { nome: 'TUE: Forno / Micro-ondas', secMin: 2.5, fp: 1.0, idr: 'obrig', curva: 'C' },
  tue_bomba:    { nome: 'TUE: Bomba / Outros', secMin: 2.5, fp: 0.80, idr: 'obrig', curva: 'C' }
};

/* ---------------------------------------------------------------------
   2) FUNÇÕES DE CÁLCULO (puras, sem acesso à tela)
   --------------------------------------------------------------------- */

/** Corrente de projeto Ib (A) a partir de W, VA ou A. */
function calcularCorrente(modo, valor, fp, lig) {
  if (modo === 'A') return valor;
  const f = lig.fases === 3 ? Math.sqrt(3) : 1;
  const aparente = modo === 'W' ? valor / fp : valor; // VA
  return aparente / (f * lig.tensao);
}

/** Menor disjuntor comercial maior ou igual a Ib. Retorna null se passar de 100 A. */
function escolherDisjuntor(ib) {
  return DISJUNTORES.find(d => d >= ib) || null;
}

/** Queda de tensão percentual: 2 condutores (k=2) ou trifásico (k=raiz de 3). */
function quedaTensao(ib, metros, secao, lig) {
  const k = lig.fases === 3 ? Math.sqrt(3) : 2;
  const volts = (k * RHO_COBRE * metros * ib) / secao;
  return (volts / lig.tensao) * 100;
}

/**
 * Dimensiona cabo e disjuntor.
 * Regra: Ib <= In <= Iz corrigido, seção >= mínima do tipo e, havendo metragem, queda <= 4%.
 */
function dimensionar(d) {
  const ib = calcularCorrente(d.modo, d.valor, d.fp, d.lig);
  const disjuntor = escolherDisjuntor(ib);
  if (!disjuntor) return { erro: 'Corrente acima de 100 A. Esse circuito precisa de projeto específico (alimentador).' };

  const fagr = FATOR_AGRUPAMENTO[d.agrup];
  const tabela = CAPACIDADE[d.metodo][d.lig.cond];
  const temMetragem = d.metros > 0;

  let termica = null; // primeira seção que atende só critério térmico/mínimo
  let escolhida = null;
  for (const s of SECOES) {
    if (s < d.tipo.secMin) continue;
    const iz = tabela[s] * fagr;
    if (iz < disjuntor) continue;
    if (!termica) termica = s;
    if (!temMetragem || quedaTensao(ib, d.metros, s, d.lig) <= QUEDA_MAX) { escolhida = s; break; }
  }
  if (!escolhida) return { erro: 'Nenhuma seção até 50 mm² atende (corrente ou queda de tensão). Reveja distância, método ou divida o circuito.' };

  return {
    ib, disjuntor, secao: escolhida, termica,
    iz: tabela[escolhida] * fagr, fagr,
    queda: temMetragem ? quedaTensao(ib, d.metros, escolhida, d.lig) : null,
    subiuPorQueda: temMetragem && escolhida !== termica
  };
}

/* ---------------------------------------------------------------------
   3) INTERFACE
   --------------------------------------------------------------------- */

const $ = id => document.getElementById(id);
const fmt = (n, c = 1) => n.toLocaleString('pt-BR', { minimumFractionDigits: c, maximumFractionDigits: c });

let servico = 'zero';
let fpEditado = false;
let jaCalculou = false;

/** Alterna entre Circuito Rápido e QDC. */
function setModo(modo) {
  const rapido = modo === 'rapido';
  $('modo-rapido').classList.toggle('hidden', !rapido);
  $('modo-qdc').classList.toggle('hidden', rapido);
  $('tab-rapido').setAttribute('aria-selected', rapido);
  $('tab-qdc').setAttribute('aria-selected', !rapido);
}

/** Preenche as ligações possíveis do sistema escolhido. */
function popularLigacoes() {
  $('ligacao').innerHTML = LIGACOES[$('sistema').value]
    .map(l => `<option value="${l.id}">${l.nome}</option>`).join('');
}

function ligacaoAtual() {
  return LIGACOES[$('sistema').value].find(l => l.id === $('ligacao').value);
}

/** Ajusta rótulo e estado do campo conforme W, VA ou A. */
function atualizarModoEntrada() {
  const m = $('modo').value;
  $('rotulo-valor').textContent = m === 'W' ? 'Potência (W)' : m === 'VA' ? 'Potência (VA)' : 'Corrente (A)';
  $('fp').disabled = m !== 'W';
}

/** Marca o preset ativo conforme o valor digitado. */
function marcarPreset(alvo = 'distancia') {
  const v = $(alvo).value;
  document.querySelectorAll(`[data-preset][data-alvo="${alvo}"]`).forEach(b => b.setAttribute('aria-pressed', b.dataset.preset === v));
}

function linha(r, v) { return `<div class="linha-res"><span class="text-stone-300">${r}</span><span class="v">${v}</span></div>`; }

/** Monta e exibe o resultado. */
function calcular() {
  const alvo = $('resultado');
  ultimo = null; // só vale depois de um cálculo válido
  const lig = ligacaoAtual();
  const tipo = TIPOS[$('tipo').value];
  const modo = $('modo').value;
  const valor = parseFloat($('valor').value);
  const fp = parseFloat($('fp').value);
  const metros = parseFloat($('distancia').value) || 0;

  if (!(valor > 0)) { alvo.innerHTML = '<div class="aviso aviso-verm">Informe a potência ou a corrente do circuito.</div>'; return; }
  if (modo === 'W' && !(fp >= 0.5 && fp <= 1)) { alvo.innerHTML = '<div class="aviso aviso-verm">Fator de potência deve ficar entre 0,50 e 1,00.</div>'; return; }

  jaCalculou = true;
  const r = dimensionar({ modo, valor, fp, lig, tipo, metros, metodo: $('metodo').value, agrup: parseInt($('agrup').value, 10) });
  if (r.erro) { alvo.innerHTML = `<div class="aviso aviso-verm">${r.erro}</div>`; return; }

  ultimo = { modo, valor, fp, lig, tipo, tipoId: $('tipo').value, metros, metodo: $('metodo').value, r };
  const secStr = fmt(r.secao, r.secao % 1 ? 1 : 0);
  const idrObrig = tipo.idr === 'obrig';

  // Queda de tensão
  let blocoQueda;
  if (r.queda === null) {
    blocoQueda = `<div class="aviso aviso-ambar mt-3"><b>Falta a distância.</b> Sem a metragem do QDC até o ponto não dá para validar a queda de tensão (limite de ${QUEDA_MAX}%). A seção acima é só a mínima por corrente. Informe os metros e calcule de novo.</div>`;
  } else {
    blocoQueda = `<div class="aviso ${r.queda <= QUEDA_MAX ? 'aviso-verde' : 'aviso-verm'} mt-3">Queda de tensão: <b>${fmt(r.queda, 2)}%</b> em ${fmt(metros, 0)} m (limite ${QUEDA_MAX}%).${r.subiuPorQueda ? ` A seção subiu de ${fmt(r.termica, r.termica % 1 ? 1 : 0)} para ${secStr} mm² só por causa da distância.` : ''}</div>`;
  }

  const legenda = lig.cores.map(c => `<span class="anilha"><i class="fio ${c.cls}"></i>${c.txt}</span>`).join('');
  const dpsFases = { 1: 'monofásico: 1 DPS na fase', 2: 'bifásico: 1 DPS por fase (2)', 3: 'trifásico: 1 DPS por fase (3)' };
  const nDps = $('sistema').value === 'mono' ? 1 : $('sistema').value === 'bi' ? 2 : 3;

  alvo.innerHTML = `
    <div class="card">
      <p class="text-sm text-stone-400">${tipo.nome} | ${lig.nome}</p>
      <div class="flex items-end gap-3 mt-1">
        <span class="cabo-destaque">${secStr} mm²</span>
        <span class="text-sm text-stone-300 pb-1">cabo de cobre, 750 V, para cada condutor do circuito</span>
      </div>
      <div class="mt-3">
        ${linha('Corrente do circuito (Ib)', fmt(r.ib, 1) + ' A')}
        ${linha('Disjuntor sugerido', lig.polos + 'P ' + r.disjuntor + ' A, curva ' + tipo.curva)}
        ${linha('Capacidade do cabo no seu caso', fmt(r.iz, 1) + ' A' + (r.fagr < 1 ? ' (com agrupamento ' + fmt(r.fagr, 2) + ')' : ''))}
        ${linha('IDR 30 mA', idrObrig ? 'Necessário' : 'Recomendado')}
        ${linha('DPS', 'No quadro geral (' + dpsFases[nDps === 1 ? 1 : nDps === 2 ? 2 : 3] + ')')}
      </div>
      ${blocoQueda}
      <div class="mt-3 flex flex-wrap gap-2 text-xs">${legenda}</div>
      <div class="mt-4 grid gap-2">
        <button type="button" id="btn-zap-rapido" class="opcao">Copiar Resumo para WhatsApp</button>
        <p id="msg-zap" class="text-xs text-ambar min-h-[1rem]"></p>
      </div>
    </div>

    <div class="card mt-4 text-sm space-y-2 text-stone-200">
      <h2 class="num text-xl text-tecnico">Em linguagem de obra</h2>
      <p>O circuito puxa cerca de <b>${fmt(r.ib, 1)} A</b>. O disjuntor de <b>${r.disjuntor} A</b> desarma antes de o cabo esquentar demais, e o cabo de <b>${secStr} mm²</b> aguenta ${fmt(r.iz, 1)} A nesse método e agrupamento, então ele fica protegido.</p>
      <p>${idrObrig
        ? '<b>IDR de 30 mA é obrigatório</b> aqui: o circuito alimenta área molhada ou tomadas de cozinha/serviço. Ele protege contra choque e pode ser um disjuntor DR ou um IDR no quadro cobrindo vários circuitos.'
        : '<b>IDR de 30 mA recomendado.</b> É obrigatório se o ponto ficar em banheiro, área externa, cozinha ou área de serviço. Na dúvida, instale.'}</p>
      <p><b>DPS</b> não é por circuito: um jogo de DPS classe II no quadro geral protege a casa toda contra surto da rede aérea e raios. Ligue ao barramento PE com cabo curto.</p>
      <p>O terra (PE, verde) acompanha todos os circuitos com a mesma seção do cabo de fase até 16 mm².</p>
      ${servico === 'reforma' ? '<p class="aviso aviso-ambar">Reforma: antes de reaproveitar eletroduto, confira a ocupação (máx. 40%) e se o terra existente está firme no quadro.</p>' : ''}
    </div>`;
}

/* ---------------------------------------------------------------------
   4) EVENTOS
   --------------------------------------------------------------------- */

$('tab-rapido').addEventListener('click', () => setModo('rapido'));
$('tab-qdc').addEventListener('click', () => setModo('qdc'));

document.querySelectorAll('[data-grupo="servico"]').forEach(b => b.addEventListener('click', () => {
  servico = b.dataset.valor;
  document.querySelectorAll('[data-grupo="servico"]').forEach(x => x.setAttribute('aria-pressed', x === b));
  $('alertas-reforma').classList.toggle('hidden', servico !== 'reforma');
  if (jaCalculou) calcular();
}));

$('sistema').addEventListener('change', () => {
  popularLigacoes();
  if (parseFloat($('valor').value) > 0) calcular();
});

$('tipo').addEventListener('change', () => {
  if (!fpEditado) $('fp').value = TIPOS[$('tipo').value].fp.toFixed(2);
});
$('fp').addEventListener('input', () => { fpEditado = true; });
$('modo').addEventListener('change', atualizarModoEntrada);

document.querySelectorAll('[data-preset]').forEach(b => b.addEventListener('click', () => {
  $(b.dataset.alvo).value = b.dataset.preset;
  marcarPreset(b.dataset.alvo);
  if (jaCalculou) calcular();
}));
$('distancia').addEventListener('input', () => marcarPreset('distancia'));

$('form-rapido').addEventListener('submit', e => { e.preventDefault(); calcular(); $('resultado').scrollIntoView({ behavior: 'smooth', block: 'start' }); });
// Recalcula sozinho ao mudar qualquer campo, desde que haja potência/corrente informada
$('form-rapido').addEventListener('change', () => { if (parseFloat($('valor').value) > 0) calcular(); });
// Recalcula também enquanto digita (exceto no fator de potência, para não piscar erro no meio da digitação)
$('form-rapido').addEventListener('input', e => { if (e.target.id !== 'fp' && parseFloat($('valor').value) > 0) calcular(); });

// Limpar campos: zera potência, distância e presets para começar um novo circuito
$('btn-limpar').addEventListener('click', () => {
  $('valor').value = '';
  $('distancia').value = '';
  marcarPreset('distancia');
  ultimo = null;
  $('msg-rapido').textContent = '';
  $('resultado').innerHTML = '<div class="card text-sm text-stone-400">Informe a potência ou a corrente e o resultado aparece aqui na hora, com cabo, disjuntor, IDR, DPS e queda de tensão.</div>';
  $('valor').focus();
});

/* ---------------------------------------------------------------------
   5) INICIALIZAÇÃO
   --------------------------------------------------------------------- */
popularLigacoes();
$('fp').value = TIPOS[$('tipo').value].fp.toFixed(2);
atualizarModoEntrada();

/* =====================================================================
   6) QUADRO COMPLETO (QDC)
   ===================================================================== */

let ultimo = null;      // último circuito calculado no Circuito Rápido
let circuitos = [];     // circuitos cadastrados no quadro
let editandoId = null;  // id do circuito em edição

const TODAS_LIG = [LIG_127, LIG_220_FF, LIG_220_3F];
const FASES_SIS = { mono: ['F1'], bi: ['F1', 'F2'], tri: ['F1', 'F2', 'F3'] };
const NOME_SIS = { mono: 'Monofásico 127 V', bi: 'Bifásico 220/127 V', tri: 'Trifásico 220/127 V' };
const POLOS_CAT = { mono: 1, bi: 2, tri: 3 };
const DR_COMERCIAL = [25, 40, 63, 80, 100];
const BARRAMENTOS = [63, 100, 125];
const MODULOS_QDC = [12, 18, 24, 34, 44, 54];

/* Fatores de demanda residenciais de referência (confirmar na tabela vigente da Light / RECON-BT).
   Iluminação + TUG: por faixa de 1 kVA (acima de 10 kVA: 0,24). */
const FD_ILUM_TUG = [0.86, 0.75, 0.66, 0.59, 0.52, 0.45, 0.40, 0.35, 0.31, 0.27];
const FD_CHUVEIRO = [1, 0.68, 0.56, 0.48, 0.43, 0.40, 0.38, 0.36, 0.35, 0.34];
const fdAr = n => (n <= 2 ? 1 : n <= 4 ? 0.9 : 0.8);
const fdOutros = n => (n <= 1 ? 1 : n === 2 ? 0.9 : n === 3 ? 0.8 : 0.7);

/** Seção do condutor de proteção (PE) conforme NBR 5410. */
const secPE = s => (s <= 16 ? s : s <= 35 ? 16 : s / 2);
const bitola = s => fmt(s, s % 1 ? 1 : 0);

/* ---- Persistência local (navegador) ---- */
function salvar() {
  try { localStorage.setItem('minhaeletrica.qdc', JSON.stringify({ circuitos, sis: $('q-sistema').value, agrup: $('q-agrup').value })); } catch (e) { /* sem armazenamento */ }
}
function carregar() {
  try {
    const d = JSON.parse(localStorage.getItem('minhaeletrica.qdc'));
    if (!d) return;
    circuitos = d.circuitos || [];
    if (d.sis) $('q-sistema').value = d.sis;
    if (d.agrup) $('q-agrup').value = d.agrup;
  } catch (e) { /* ignora dados inválidos */ }
}

/* ---- Cálculo por circuito ---- */
function calcCirc(c) {
  const lig = TODAS_LIG.find(l => l.id === c.lig) || LIG_127;
  const tipo = TIPOS[c.tipoId];
  const r = dimensionar({ modo: c.modo, valor: c.valor, fp: c.fp, lig, tipo, metros: c.metros, metodo: c.metodo, agrup: parseInt($('q-agrup').value, 10) });
  if (r.erro) return { c, lig, tipo, erro: r.erro, va: 0, w: 0 };
  const va = r.ib * lig.tensao * (lig.fases === 3 ? Math.sqrt(3) : 1);
  return { c, lig, tipo, r, va, w: c.modo === 'W' ? c.valor : va * c.fp };
}

/* ---- Balanceamento de fases ---- */
function balancear(itens, sis) {
  const fases = FASES_SIS[sis];
  const carga = {};
  fases.forEach(f => { carga[f] = 0; });
  const soma = fs => fs.reduce((t, f) => t + carga[f], 0);
  const rank = i => (i.lig.fases === 3 ? 0 : i.lig.tensao === 220 ? 1 : 2); // fixos primeiro, 127 V por último
  itens.filter(i => !i.erro).sort((a, b) => rank(a) - rank(b) || b.va - a.va).forEach(i => {
    let opcoes;
    if (i.lig.fases === 3) opcoes = [fases];
    else if (i.lig.tensao === 220) opcoes = fases.length === 3 ? [['F1', 'F2'], ['F2', 'F3'], ['F1', 'F3']] : [fases];
    else opcoes = fases.map(f => [f]);
    const fs = opcoes.reduce((a, b) => (soma(b) < soma(a) ? b : a));
    fs.forEach(f => { carga[f] += i.va / fs.length; });
    i.fase = fs.join('+') + (i.lig.tensao === 127 ? '+N' : '');
  });
  const v = fases.map(f => carga[f]);
  const media = v.reduce((a, b) => a + b, 0) / v.length;
  const desq = fases.length > 1 && media > 0 ? ((Math.max(...v) - media) / media) * 100 : 0;
  return { carga, desq };
}

/* ---- Demanda estimada (VA) ---- */
function demandaVA(itens) {
  const ok = itens.filter(i => !i.erro);
  const soma = ids => ok.filter(i => ids.includes(i.c.tipoId)).reduce((t, i) => t + i.va, 0);
  const cont = ids => ok.filter(i => ids.includes(i.c.tipoId)).length;
  let resto = soma(['ilum', 'tug', 'tug_coz']);
  let dem = 0;
  FD_ILUM_TUG.forEach(f => { const usa = Math.min(resto, 1000); dem += usa * f; resto -= usa; });
  dem += resto * 0.24;
  dem += soma(['tue_chuveiro']) * (FD_CHUVEIRO[Math.min(cont(['tue_chuveiro']), 10) - 1] || 1);
  dem += soma(['tue_ar']) * fdAr(cont(['tue_ar']));
  dem += soma(['tue_forno', 'tue_bomba']) * fdOutros(cont(['tue_forno', 'tue_bomba']));
  return dem;
}

/* ---- Entrada, proteções gerais e módulos DIN ---- */
function entrada(dem, tem220, tem3F, modCirc) {
  const I = { mono: dem / 127, bi: dem / 254, tri: dem / (Math.sqrt(3) * 220) };
  let cat = tem3F ? 'tri' : tem220 ? 'bi' : 'mono';
  if (cat === 'mono' && I.mono > 63) cat = 'bi';
  if (cat === 'bi' && I.bi > 63) cat = 'tri';
  const ger = DISJUNTORES.find(d => d >= I[cat]) || null;
  const n = POLOS_CAT[cat];
  const drPolos = cat === 'mono' ? 2 : 4;
  const total = modCirc + n + drPolos + n + n; // circuitos + geral + IDR + DPS + disjuntor do DPS
  const reserva = Math.ceil(total * 1.2);
  return {
    cat, i: I[cat], ger, polos: n, drPolos, dps: n,
    dr: ger ? DR_COMERCIAL.find(d => d >= ger) || null : null,
    barra: ger ? BARRAMENTOS.find(b => b >= ger) || null : null,
    total, reserva, quadro: MODULOS_QDC.find(m => m >= reserva) || reserva
  };
}

/* ---- Materiais: cabos por bitola e cor + disjuntores (10% de sobra) ---- */
function materiais(ok) {
  const cab = {};
  const dis = {};
  let semMetros = 0;
  const soma = (s, cor, m) => { if (m > 0) { cab[s] = cab[s] || { F: 0, N: 0, PE: 0 }; cab[s][cor] += m; } };
  ok.forEach(i => {
    const k = `${i.lig.polos}P ${i.r.disjuntor} A (curva ${i.tipo.curva})`;
    dis[k] = (dis[k] || 0) + 1;
    if (!(i.c.metros > 0)) { semMetros++; return; }
    const m = i.c.metros * 1.1;
    soma(i.r.secao, 'F', m * (i.lig.fases === 3 ? 3 : i.lig.id === '220' ? 2 : 1));
    soma(i.r.secao, 'N', i.lig.id === '127' ? m : 0);
    soma(secPE(i.r.secao), 'PE', m);
  });
  return { cab, dis, semMetros };
}

const linhasMat = mat => [
  ...Object.keys(mat.cab).map(Number).sort((a, b) => a - b).map(s => {
    const c = mat.cab[s];
    const partes = [c.F > 0 && `vermelho ${Math.ceil(c.F)} m`, c.N > 0 && `azul-claro ${Math.ceil(c.N)} m`, c.PE > 0 && `verde ${Math.ceil(c.PE)} m`].filter(Boolean);
    return `• Cabo ${bitola(s)} mm²: ${partes.join(', ')}`;
  }),
  ...Object.entries(mat.dis).map(([k, n]) => `• ${n}x Disjuntor ${k}`)
];

/* ---- Modelo completo do quadro ---- */
function modeloQdc() {
  const sis = $('q-sistema').value;
  const itens = circuitos.map(calcCirc);
  const bal = balancear(itens, sis);
  const ok = itens.filter(i => !i.erro);
  const va = ok.reduce((t, i) => t + i.va, 0);
  const w = ok.reduce((t, i) => t + i.w, 0);
  const dem = demandaVA(itens);
  const ent = entrada(dem, ok.some(i => i.lig.tensao === 220 && i.lig.fases === 1), ok.some(i => i.lig.fases === 3), ok.reduce((t, i) => t + i.lig.polos, 0));
  return { sis, itens, bal, va, w, dem, ent, mat: materiais(ok) };
}

/* ---- Renderização ---- */
const linhaCirc = i => `
  <div class="border-t border-grafite-700 pt-3 first:border-0 first:pt-0">
    <div class="flex justify-between gap-2"><b>${i.c.nome}</b>
      <span class="text-xs space-x-3"><button type="button" class="text-tecnico underline" data-acao="edit" data-id="${i.c.id}">Editar</button><button type="button" class="text-red-400 underline" data-acao="del" data-id="${i.c.id}">Excluir</button></span></div>
    ${i.erro ? `<p class="aviso aviso-verm mt-1">${i.erro}</p>` : `
    <p class="text-sm text-stone-300">${i.tipo.nome} | ${i.lig.nome} | fases: <b>${i.fase}</b></p>
    <p class="text-sm">Cabo <b>${bitola(i.r.secao)} mm²</b> | Disjuntor <b>${i.lig.polos}P ${i.r.disjuntor} A</b> (curva ${i.tipo.curva}) | Ib ${fmt(i.r.ib, 1)} A | ${i.r.queda === null ? '<span class="text-ambar">sem metragem: queda não validada</span>' : 'queda ' + fmt(i.r.queda, 2) + '%'}</p>`}
  </div>`;

function resumoHtml(m) {
  const e = m.ent;
  const f = FASES_SIS[m.sis];
  const maior = Math.max(...f.map(x => m.bal.carga[x]), 1);
  const barras = f.map(x => `<div class="text-sm"><div class="flex justify-between"><span>${x}</span><b>${fmt(m.bal.carga[x] / 1000, 2)} kVA</b></div><div class="h-2 rounded bg-grafite-900"><div class="h-2 rounded bg-ambar" style="width:${(m.bal.carga[x] / maior) * 100}%"></div></div></div>`).join('');
  const avisoCat = e.cat !== m.sis ? `<p class="aviso aviso-azul mt-2">Pela demanda e pelas cargas, a categoria sugerida é <b>${NOME_SIS[e.cat]}</b>, diferente do sistema escolhido para o quadro (${NOME_SIS[m.sis]}).</p>` : '';
  const mats = linhasMat(m.mat).map(l => `<p class="text-sm">${l}</p>`).join('');
  return `
    <div class="card space-y-2">
      <h3 class="num text-xl text-tecnico">Carga por fase</h3>
      ${barras}
      ${f.length > 1 ? `<p class="text-sm ${m.bal.desq > 10 ? 'text-ambar' : 'text-stone-300'}">Desequilíbrio: <b>${fmt(m.bal.desq, 1)}%</b> ${m.bal.desq > 10 ? '(acima de 10%, vale redistribuir)' : '(dentro do aceitável)'}</p>` : '<p class="text-sm text-stone-300">Todos os circuitos em F1 + N.</p>'}
    </div>
    <div class="card">
      <h3 class="num text-xl text-tecnico">Entrada e padrão Light (RECON-BT)</h3>
      ${linha('Carga instalada', fmt(m.w, 0) + ' W / ' + fmt(m.va / 1000, 2) + ' kVA')}
      ${linha('Demanda estimada', fmt(m.dem / 1000, 2) + ' kVA')}
      ${linha('Categoria sugerida', NOME_SIS[e.cat])}
      ${linha('Corrente de demanda', fmt(e.i, 1) + ' A')}
      ${linha('Disjuntor geral', e.ger ? e.polos + 'P ' + e.ger + ' A' : 'acima de 100 A (projeto especial)')}
      ${linha('IDR geral (30 mA)', e.dr ? e.drPolos + 'P ' + e.dr + ' A' : 'verificar')}
      ${linha('DPS classe II', e.dps + ' un. (20 kA) com disjuntor próprio')}
      ${linha('Barramento', e.barra ? e.barra + ' A + barras N e PE' : 'verificar')}
      ${linha('Módulos DIN', e.total + ' + 20% reserva = ' + e.reserva + ' (quadro de ' + e.quadro + ')')}
      ${avisoCat}
      <p class="text-xs text-stone-400 mt-2">Fatores de demanda de referência. Confirme a tabela vigente e a categoria de atendimento com a Light antes de fechar o projeto.</p>
    </div>
    <div class="card space-y-1">
      <h3 class="num text-xl text-tecnico">Lista de materiais</h3>
      ${mats || '<p class="text-sm text-stone-400">Informe a distância dos circuitos para somar os cabos.</p>'}
      ${m.mat.semMetros ? `<p class="aviso aviso-ambar mt-2">${m.mat.semMetros} circuito(s) sem metragem: cabos não contabilizados.</p>` : ''}
      <p class="text-xs text-stone-400">Metragem = distância informada + 10% de sobra, por condutor.</p>
    </div>
    <button type="button" id="btn-zap-qdc" class="botao-calcular">Copiar Resumo para WhatsApp</button>
    <p id="msg-qdc" class="text-xs text-ambar min-h-[1rem]"></p>`;
}

function renderQdc() {
  const m = modeloQdc();
  salvar();
  if (selId && !circuitos.some(c => c.id === selId)) selId = null;
  renderDiagrama(m);
  if (!circuitos.length) {
    $('q-lista').innerHTML = '<div class="card text-sm text-stone-400">Nenhum circuito ainda. Cadastre acima ou envie um circuito do Circuito Rápido.</div>';
    $('q-resumo').innerHTML = '';
    return;
  }
  $('q-lista').innerHTML = `<div class="card space-y-3"><div class="flex items-center justify-between gap-2"><h3 class="num text-xl text-tecnico">Circuitos do quadro (${circuitos.length})</h3><button type="button" id="btn-limpar-quadro" class="text-xs text-red-400 underline">Limpar quadro</button></div>${m.itens.map(linhaCirc).join('')}</div>`;
  $('q-resumo').innerHTML = resumoHtml(m);
}

/* ---- Textos para WhatsApp ---- */
function textoRapido(u) {
  const r = u.r;
  const mat = materiais([{ c: { metros: u.metros }, lig: u.lig, tipo: u.tipo, r }]);
  return [
    '*MinhaElétrica: Circuito*',
    `${u.tipo.nome} | ${u.lig.nome}`,
    `Corrente: ${fmt(r.ib, 1)} A`,
    `*Cabo:* ${bitola(r.secao)} mm² (cobre 750 V)`,
    `*Disjuntor a usar:* ${u.lig.polos}P ${r.disjuntor} A (curva ${u.tipo.curva})`,
    `IDR 30 mA: ${u.tipo.idr === 'obrig' ? 'necessário' : 'recomendado'}`,
    'DPS: no quadro geral',
    r.queda === null ? 'Queda de tensão: não validada (sem metragem)' : `Queda de tensão: ${fmt(r.queda, 2)}% em ${fmt(u.metros, 0)} m (limite ${QUEDA_MAX}%)`,
    `Condutores: ${u.lig.cores.map(c => c.txt).join(', ')}`,
    '', '*Materiais*', ...linhasMat(mat)
  ].join('\n');
}

function textoQdc(m) {
  const e = m.ent;
  return [
    '*MinhaElétrica: Resumo do Quadro (QDC)*',
    `Sistema do quadro: ${NOME_SIS[m.sis]}`,
    '', '*Circuitos*',
    ...m.itens.flatMap((i, n) => i.erro
      ? [`*${n + 1}. ${i.c.nome}*`, '   erro de dimensionamento']
      : [`*${n + 1}. ${i.c.nome}*`, `   ${i.lig.tensao} V | Fases: ${i.fase} | Cabo: ${bitola(i.r.secao)} mm²`, `   *Disjuntor:* ${i.lig.polos}P ${i.r.disjuntor} A (curva ${i.tipo.curva})`]),
    '',
    `Carga instalada: ${fmt(m.w, 0)} W / ${fmt(m.va / 1000, 2)} kVA`,
    `Demanda estimada: ${fmt(m.dem / 1000, 2)} kVA`,
    `Carga por fase (kVA): ${FASES_SIS[m.sis].map(f => f + ' ' + fmt(m.bal.carga[f] / 1000, 2)).join(' | ')} (desequilíbrio ${fmt(m.bal.desq, 0)}%)`,
    '', '*Entrada e proteções*',
    `Categoria: ${NOME_SIS[e.cat]}`,
    `Disjuntor geral: ${e.ger ? e.polos + 'P ' + e.ger + ' A' : 'acima de 100 A (projeto)'}`,
    `IDR 30 mA: ${e.dr ? e.drPolos + 'P ' + e.dr + ' A' : 'verificar'}`,
    `DPS classe II: ${e.dps} un. com disjuntor`,
    `Barramento: ${e.barra ? e.barra + ' A' : 'verificar'}`,
    `Quadro: ${e.quadro} módulos DIN (${e.total} + 20% de reserva)`,
    '', '*Materiais*', ...linhasMat(m.mat),
    ...(m.mat.semMetros ? [`Atenção: ${m.mat.semMetros} circuito(s) sem metragem, cabos não contabilizados.`] : [])
  ].join('\n');
}

/** Copia o texto para a área de transferência e avisa de forma discreta. */
function copiar(texto, el) {
  const ok = () => { el.textContent = 'Resumo copiado. Cole no WhatsApp.'; };
  const reserva = () => {
    const t = document.createElement('textarea');
    t.value = texto;
    document.body.appendChild(t);
    t.select();
    try { document.execCommand('copy'); ok(); } catch (e) { el.textContent = 'Não foi possível copiar.'; }
    t.remove();
  };
  if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(texto).then(ok, reserva); else reserva();
}

/* ---- Formulário do QDC ---- */
function popularLigQ(sel) {
  $('q-lig').innerHTML = LIGACOES[$('q-sistema').value].map(l => `<option value="${l.id}">${l.nome}</option>`).join('');
  if (sel) $('q-lig').value = sel;
}

function limparFormQ() {
  editandoId = null;
  ['q-nome', 'q-valor', 'q-dist'].forEach(id => { $(id).value = ''; });
  marcarPreset('q-dist');
  $('q-titulo').textContent = 'Adicionar circuito';
  $('btn-q-salvar').textContent = 'Adicionar ao quadro';
  $('btn-q-cancel').classList.add('hidden');
}

$('form-qdc').addEventListener('submit', e => {
  e.preventDefault();
  const valor = parseFloat($('q-valor').value);
  if (!(valor > 0)) { $('q-msg').textContent = 'Informe a potência ou a corrente do circuito.'; return; }
  const tipoId = $('q-tipo').value;
  const antigo = circuitos.find(c => c.id === editandoId);
  const c = {
    id: editandoId || Date.now(),
    nome: $('q-nome').value.trim() || `C${circuitos.length + 1} - ${TIPOS[tipoId].nome}`,
    tipoId, lig: $('q-lig').value, modo: $('q-modo').value, valor,
    fp: antigo && antigo.tipoId === tipoId ? antigo.fp : TIPOS[tipoId].fp,
    metros: parseFloat($('q-dist').value) || 0, metodo: $('q-metodo').value
  };
  if (antigo) circuitos[circuitos.indexOf(antigo)] = c; else circuitos.push(c);
  limparFormQ();
  renderQdc();
  $('q-msg').textContent = antigo ? 'Circuito atualizado.' : 'Circuito adicionado ao quadro.';
});

$('btn-q-cancel').addEventListener('click', () => { limparFormQ(); $('q-msg').textContent = ''; });

// Limpar campos: zera nome, valor, distância e presets, sem apagar os circuitos do quadro
$('btn-q-limpar').addEventListener('click', () => { limparFormQ(); $('q-msg').textContent = ''; $('q-nome').focus(); });

// Limpar quadro: apaga todos os circuitos (com confirmação)
$('q-lista').addEventListener('click', e => {
  if (!e.target.closest('#btn-limpar-quadro')) return;
  if (!confirm('Deseja apagar todos os circuitos do quadro?')) return;
  circuitos = [];
  selId = null;
  limparFormQ();
  try { localStorage.removeItem('minhaeletrica.qdc'); } catch (err) { /* sem armazenamento */ }
  renderQdc();
  $('q-msg').textContent = 'Quadro limpo.';
});
$('q-dist').addEventListener('input', () => marcarPreset('q-dist'));
$('q-agrup').addEventListener('change', renderQdc);

$('q-sistema').addEventListener('change', () => {
  const ids = LIGACOES[$('q-sistema').value].map(l => l.id);
  circuitos.forEach(c => { if (!ids.includes(c.lig)) c.lig = c.lig === '220t' && ids.includes('220') ? '220' : '127'; });
  popularLigQ();
  renderQdc();
});

$('q-lista').addEventListener('click', e => {
  const b = e.target.closest('[data-acao]');
  if (!b) return;
  const id = Number(b.dataset.id);
  const c = circuitos.find(x => x.id === id);
  if (!c) return;
  if (b.dataset.acao === 'del') {
    circuitos = circuitos.filter(x => x.id !== id);
    if (editandoId === id) limparFormQ();
    renderQdc();
    return;
  }
  editandoId = id;
  $('q-nome').value = c.nome;
  $('q-tipo').value = c.tipoId;
  popularLigQ(c.lig);
  $('q-modo').value = c.modo;
  $('q-valor').value = c.valor;
  $('q-dist').value = c.metros || '';
  marcarPreset('q-dist');
  $('q-metodo').value = c.metodo;
  $('q-titulo').textContent = 'Editar circuito';
  $('btn-q-salvar').textContent = 'Salvar alterações';
  $('btn-q-cancel').classList.remove('hidden');
  $('form-qdc').scrollIntoView({ behavior: 'smooth', block: 'start' });
});

$('q-resumo').addEventListener('click', e => {
  if (e.target.closest('#btn-zap-qdc')) copiar(textoQdc(modeloQdc()), $('msg-qdc'));
});

/* ---- Botões do Circuito Rápido (delegação: o resultado é recriado a cada cálculo) ---- */
document.addEventListener('click', e => {
  const t = e.target.closest('#btn-add-qdc, #btn-zap-rapido');
  if (!t) return;
  const msg = $(t.id === 'btn-zap-rapido' ? 'msg-zap' : 'msg-rapido');
  if (!ultimo) { msg.textContent = 'Informe a potência ou a corrente para calcular o circuito primeiro.'; return; }
  if (t.id === 'btn-zap-rapido') { copiar(textoRapido(ultimo), msg); return; }
  const u = ultimo;
  const ordem = ['mono', 'bi', 'tri'];
  const minimo = u.lig.fases === 3 ? 'tri' : u.lig.tensao === 220 ? 'bi' : 'mono';
  // O quadro assume o maior sistema entre o atual, o do circuito rápido e o exigido pela ligação
  $('q-sistema').value = [$('q-sistema').value, $('sistema').value, minimo].reduce((a, b) => (ordem.indexOf(b) > ordem.indexOf(a) ? b : a));
  popularLigQ();
  circuitos.push({ id: Date.now(), nome: `C${circuitos.length + 1} - ${u.tipo.nome}`, tipoId: u.tipoId, lig: u.lig.id, modo: u.modo, valor: u.valor, fp: u.fp, metros: u.metros, metodo: u.metodo });
  renderQdc();
  msg.textContent = `Circuito adicionado ao QDC (${circuitos.length} no quadro).`;
});

/* =====================================================================
   7) DIAGRAMA DINÂMICO DO QDC (SVG estilo blueprint)
   ===================================================================== */

let selId = null;        // circuito selecionado no diagrama
let modeloAtual = null;  // último modelo desenhado

const COR_FASE = '#ef4444';
const COR_N = '#60c5ff';
const COR_PE = '#22c55e';
const COR_ANILHA = '#facc15';
const Y_TRONCO = { F1: 176, F2: 192, F3: 208 }; // linha horizontal de cada fase
const ABREV = { ilum: 'ILUM', tug: 'TUG', tug_coz: 'COZ', tue_chuveiro: 'CHUV', tue_ar: 'AR', tue_forno: 'FORNO', tue_bomba: 'BOMBA' };

/** Centro do polo k de um dispositivo que começa em x (cada polo ocupa 34 px). */
const polo = (x, k) => x + 15 + 34 * k;
const fio = (d, cor) => `<path class='fio-c' d='${d}' fill='none' stroke='${cor}' stroke-width='2.5' stroke-linecap='round' stroke-linejoin='round'/>`;
const ponto = (x, y, cor) => `<circle cx='${x}' cy='${y}' r='3' fill='${cor}'/>`;
const anilha = (x, y, t) => `<rect x='${x - 10}' y='${y - 6}' width='20' height='12' rx='2' fill='${COR_ANILHA}' stroke='#a16207' stroke-width='.8'/><text x='${x}' y='${y + 3}' text-anchor='middle' font-size='8' font-weight='700' fill='#1f2937'>${t}</text>`;

/** Barramento vertical com bornes (N à esquerda, PE à direita). */
function barra(x, y1, y2, cor) {
  let s = `<rect x='${x}' y='${y1}' width='14' height='${y2 - y1}' rx='3' fill='${cor}' stroke='#0b1f3f' stroke-width='1.5'/>`;
  for (let y = y1 + 14; y < y2 - 6; y += 20) {
    s += `<circle cx='${x + 7}' cy='${y}' r='4' fill='#e2e8f0' stroke='#475569'/><line x1='${x + 4}' y1='${y}' x2='${x + 10}' y2='${y}' stroke='#475569' stroke-width='1.2'/>`;
  }
  return s;
}

/** Disjuntor modular: corpo, alavanca por polo, identificação e corrente. */
function svgDisj(x, y, polos, rotulo, amp, cor = '#e8edf2') {
  const w = polos * 34 - 4;
  let s = `<rect class='corpo' x='${x}' y='${y}' width='${w}' height='66' rx='4' fill='${cor}' stroke='#475569' stroke-width='1.5'/>`;
  for (let k = 0; k < polos; k++) {
    const cx = polo(x, k);
    s += `<rect x='${cx - 7}' y='${y + 12}' width='14' height='16' rx='2' fill='#1f2937'/><rect x='${cx - 3}' y='${y + 14}' width='6' height='7' rx='1' fill='#9ca3af'/><circle cx='${cx}' cy='${y + 5}' r='2.5' fill='#64748b'/><circle cx='${cx}' cy='${y + 61}' r='2.5' fill='#64748b'/>`;
  }
  if (polos > 1) s += `<rect x='${polo(x, 0) - 7}' y='${y + 9}' width='${34 * (polos - 1) + 14}' height='4' rx='2' fill='#374151'/>`;
  s += `<text x='${x + w / 2}' y='${y + 43}' text-anchor='middle' font-size='9' font-weight='700' fill='#0f172a'>${rotulo}</text><text x='${x + w / 2}' y='${y + 55}' text-anchor='middle' font-size='8.5' fill='#334155'>${amp}</text>`;
  return s;
}

/** Monta o SVG completo do quadro a partir do modelo (modeloQdc). */
function svgQuadro(m) {
  const fases = FASES_SIS[m.sis];
  const e = m.ent;
  const itens = m.itens.filter(i => !i.erro);
  const xIni = 110;
  let xc = xIni;
  const pos = itens.map(i => { const x = xc; xc += i.lig.polos * 34 + 10; return x; });
  const largura = Math.max(xc - xIni, 340);
  const xG = 110;
  const xD = xG + e.polos * 34 + 16;
  const xI = xD + e.dps * 34 + 16;
  const xFim = xI + e.drPolos * 34;
  const xDrop = k => xFim + 24 + k * 26;
  const xPenteFim = xDrop(fases.length - 1) + 12;
  const W = Math.max(720, xIni + largura + 110, xPenteFim + 120);
  const H = 436;
  const yP = 128;
  const trilho = (x1, x2, y) => `<rect x='${x1}' y='${y}' width='${x2 - x1}' height='14' rx='2' fill='#9aa5b1'/><line x1='${x1 + 4}' y1='${y + 7}' x2='${x2 - 4}' y2='${y + 7}' stroke='#64748b' stroke-width='3' stroke-dasharray='8 6'/>`;

  let s = `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 ${W} ${H}' width='${W}' height='${H}' role='img' aria-label='Diagrama do quadro elétrico' font-family='Barlow, sans-serif'>`;
  s += `<defs><linearGradient id='bpFundo' x1='0' y1='0' x2='0' y2='1'><stop offset='0' stop-color='#134b94'/><stop offset='1' stop-color='#0f3d7a'/></linearGradient><pattern id='bpGrade' width='20' height='20' patternUnits='userSpaceOnUse'><path d='M20 0H0V20' fill='none' stroke='#ffffff' stroke-opacity='.09'/></pattern></defs>`;
  s += `<rect width='${W}' height='${H}' rx='14' fill='url(#bpFundo)'/><rect width='${W}' height='${H}' rx='14' fill='url(#bpGrade)'/>`;

  // Barramentos laterais e trilhos DIN
  s += barra(28, 36, 372, COR_N) + barra(W - 42, 36, 372, COR_PE);
  s += trilho(xG - 20, xFim + 20, 82) + trilho(xIni - 20, xIni + largura + 20, 278);
  s += `<text x='${xG}' y='9' font-size='9' fill='#bcd7ff'>Entrada Light (RECON-BT)</text>`;

  // Entrada: fases no disjuntor geral; neutro e terra direto nos barramentos
  for (let k = 0; k < e.polos; k++) s += fio(`M ${polo(xG, k)} 12 V 52`, COR_FASE) + anilha(polo(xG, k), 30, fases[k]);
  s += fio('M 35 12 V 36', COR_N) + anilha(35, 24, 'N');
  s += fio(`M ${W - 35} 12 V 36`, COR_PE) + anilha(W - 35, 24, 'PE');

  // Fileira superior: Geral, DPS Classe II, IDR 30 mA e pente
  s += svgDisj(xG, 52, e.polos, 'GERAL', (e.ger || '?') + 'A');
  s += svgDisj(xD, 52, e.dps, 'DPS', 'Cl. II', '#fde68a');
  s += svgDisj(xI, 52, e.drPolos, 'IDR', (e.dr || '?') + 'A 30mA', '#bfdbfe');
  [[xG, e.polos], [xD, e.dps], [xI, e.drPolos]].forEach(([x, n]) => {
    for (let k = 0; k < n; k++) s += `<rect x='${polo(x, k) - 3}' y='118' width='6' height='10' fill='#d4a64a' stroke='#7c5a14'/>`;
  });
  s += `<rect x='${xG + 8}' y='${yP}' width='${xPenteFim - xG - 8}' height='8' rx='2' fill='#d4a64a' stroke='#7c5a14'/><text x='${xG + 8}' y='${yP + 20}' font-size='8' fill='#bcd7ff'>PENTE (barramento)</text>`;
  const xd0 = polo(xD, 0);
  s += fio(`M ${xd0} 52 V 46 Q ${xd0} 38 ${xd0 + 8} 38 H ${W - 52} Q ${W - 46} 38 ${W - 46} 44 V 50 H ${W - 42}`, COR_PE);

  // Distribuição de cada fase: sai do pente e corre na horizontal sobre os circuitos
  fases.forEach((f, k) => {
    const y = Y_TRONCO[f];
    const xd = xDrop(k);
    const xs = [];
    itens.forEach((i, n) => i.fase.replace('+N', '').split('+').forEach((fx, j) => { if (fx === f) xs.push(polo(pos[n], j)); }));
    const xmin = Math.min(xd, ...xs);
    const xmax = Math.max(xd, ...xs);
    s += xmin < xd ? fio(`M ${xd} ${yP + 8} V ${y - 10} Q ${xd} ${y} ${xd - 10} ${y} H ${xmin}`, COR_FASE) : fio(`M ${xd} ${yP + 8} V ${y}`, COR_FASE);
    if (xmax > xd) s += fio(`M ${xd} ${y} H ${xmax}`, COR_FASE);
    s += ponto(xd, y, COR_FASE) + anilha(xd, Math.round((yP + 8 + y) / 2), f);
  });

  // Fileira inferior: trilho, circuitos e cargas
  if (!itens.length) {
    s += `<rect x='${xIni}' y='250' width='340' height='66' rx='6' fill='none' stroke='#9fc3f5' stroke-width='1.5' stroke-dasharray='6 5'/><text x='${xIni + 170}' y='288' text-anchor='middle' font-size='12' fill='#cfe3ff'>Cadastre circuitos para vê-los aqui</text>`;
  } else {
    const n127 = itens.map((i, n) => (i.lig.id === '127' ? pos[n] + 4 : null)).filter(v => v !== null);
    if (n127.length) s += fio(`M 42 340 H ${Math.max(...n127)}`, COR_N) + anilha(66, 340, 'N');
    const xpe = itens.map((i, n) => pos[n] + i.lig.polos * 34 - 8);
    s += fio(`M ${Math.min(...xpe)} 352 H ${W - 42}`, COR_PE) + anilha(W - 66, 352, 'PE');
  }
  itens.forEach((i, n) => {
    const x = pos[n];
    const p = i.lig.polos;
    const w = p * 34 - 4;
    const num = m.itens.indexOf(i) + 1;
    const ph = i.fase.replace('+N', '').split('+');
    const sel = i.c.id === selId;
    let g = `<g class='disj${sel ? ' sel' : ''}' data-cid='${i.c.id}' tabindex='0' role='button' aria-label='Circuito C${num}, ${i.c.nome}'>`;
    g += `<rect x='${x - 4}' y='226' width='${w + 8}' height='190' fill='transparent'/>`;
    ph.forEach((f, j) => {
      const xp = polo(x, j);
      g += fio(`M ${xp} ${Y_TRONCO[f]} V 250`, COR_FASE) + ponto(xp, Y_TRONCO[f], COR_FASE) + anilha(xp, 234, f) + fio(`M ${xp} 316 V 380`, COR_FASE);
    });
    if (i.lig.id === '127') g += fio(`M ${x + 4} 340 V 380`, COR_N) + ponto(x + 4, 340, COR_N);
    g += fio(`M ${x + w - 4} 352 V 380`, COR_PE) + ponto(x + w - 4, 352, COR_PE);
    g += svgDisj(x, 250, p, 'C' + num, i.r.disjuntor + 'A');
    g += `<rect class='carga' x='${x}' y='380' width='${w}' height='30' rx='4' fill='#0b2a57' stroke='#7aa7e0' stroke-width='1.5'/><text x='${x + w / 2}' y='399' text-anchor='middle' font-size='9' font-weight='700' fill='#e2efff'>${ABREV[i.c.tipoId]}</text></g>`;
    s += g;
  });

  // Rodapé e legenda
  s += `<text x='46' y='${H - 12}' font-size='11' fill='#cfe3ff'>QDC ${NOME_SIS[m.sis]} | ${itens.length} circuito(s)</text>`;
  [['Fase', COR_FASE], ['Neutro', COR_N], ['PE', COR_PE]].forEach(([t, c], k) => {
    s += `<line x1='${W - 250 + k * 80}' y1='${H - 16}' x2='${W - 232 + k * 80}' y2='${H - 16}' stroke='${c}' stroke-width='3' stroke-linecap='round'/><text x='${W - 228 + k * 80}' y='${H - 12}' font-size='10' fill='#cfe3ff'>${t}</text>`;
  });
  return s + '</svg>';
}

/** Desenha o diagrama e atualiza a barra de inspeção. */
function renderDiagrama(m) {
  modeloAtual = m;
  $('q-diagrama').innerHTML = svgQuadro(m);
  const i = m.itens.find(x => x.c.id === selId && !x.erro);
  $('q-inspecao').innerHTML = i
    ? `<b>C${m.itens.indexOf(i) + 1}: ${i.c.nome}</b> | Fases: <b>${i.fase}</b> | Cabo: <b>${bitola(i.r.secao)} mm²</b> | Disjuntor: <b>${i.lig.polos}P ${i.r.disjuntor} A</b> | Queda: <b>${i.r.queda === null ? 'sem metragem' : fmt(i.r.queda, 2) + '%'}</b>`
    : 'Toque em um disjuntor do diagrama para ver nome, fases, cabo, disjuntor e queda de tensão.';
}

$('q-diagrama').addEventListener('click', e => {
  const g = e.target.closest('[data-cid]');
  if (!g || !modeloAtual) return;
  selId = Number(g.dataset.cid);
  renderDiagrama(modeloAtual);
  const f = $('q-diagrama').querySelector('.disj.sel');
  if (f) f.focus({ preventScroll: true });
});
$('q-diagrama').addEventListener('keydown', e => {
  const g = e.target.closest('[data-cid]');
  if (g && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); g.dispatchEvent(new MouseEvent('click', { bubbles: true })); }
});

/* ---- Inicialização do QDC ---- */
$('q-tipo').innerHTML = Object.entries(TIPOS).map(([k, t]) => `<option value="${k}">${t.nome}</option>`).join('');
carregar();
popularLigQ();
renderQdc();
