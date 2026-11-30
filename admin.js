/* =========================================================
   Biotech. — painel administrativo (versão de demonstração)
   Vendas: clientes de demonstração + cadastros feitos neste navegador.
   Uso: dados simulados a partir desses clientes.
   ========================================================= */

const CHAVE_USUARIOS = "biotech_usuarios";
const CHAVE_ADMIN    = "biotech_sessao_admin";

const PLANOS = {
  bronze:   { nome: "Bronze",   preco: 149.90, nivel: 1, cor: "#c08a5b" },
  prata:    { nome: "Prata",    preco: 249.90, nivel: 2, cor: "#8fb39d" },
  diamante: { nome: "Diamante", preco: 399.90, nivel: 3, cor: "#14392a" }
};
const PAGAMENTOS = { cartao: "Cartão", pix: "Pix", boleto: "Boleto" };
const HASTES = { bronze: 12, prata: 20, diamante: 40 };
// Cidades de São Paulo, da que mais produz para a que menos produz produtos agrícolas.
const CIDADES = [
  { nome: "Itapeva" },
  { nome: "Santa Cruz do Rio Pardo" },
  { nome: "Casa Branca" },
  { nome: "Barretos" },
  { nome: "Morro Agudo" },
  { nome: "Guaíra" },
  { nome: "Rancharia" }
];
const CULTURAS = [
  { nome: "Alface",   tipo: "folhosa" },
  { nome: "Couve",    tipo: "folhosa" },
  { nome: "Rúcula",   tipo: "folhosa" },
  { nome: "Espinafre", tipo: "folhosa" },
  { nome: "Tomate",   tipo: "fruto" },
  { nome: "Pimentão", tipo: "fruto" },
  { nome: "Pepino",   tipo: "fruto" },
  { nome: "Morango",  tipo: "fruto" }
];

/* ---------- acesso restrito ---------- */
let admin = null;
try { admin = JSON.parse(sessionStorage.getItem(CHAVE_ADMIN)); } catch {}

if (!admin || !/@biotech\.com$/i.test(admin.email || "")) {
  location.replace("login.html");
} else {
  iniciar();
}

function iniciar() {

  /* ---------- utilidades ---------- */
  const $ = id => document.getElementById(id);
  const moeda = v => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
  const num = v => v.toLocaleString("pt-BR");
  const pct = v => v.toLocaleString("pt-BR", { maximumFractionDigits: 1 }) + "%";
  const esc = t => String(t).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const compacto = v => v >= 1000 ? (v / 1000).toLocaleString("pt-BR", { maximumFractionDigits: 1 }) + " mil" : String(v);

  function semente(a) {
    return function () {
      a |= 0; a = a + 0x6D2B79F5 | 0;
      let t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }

  const somaTexto = t => Array.from(t).reduce((a, ch) => a + ch.charCodeAt(0), 0);

  $("admin-email").textContent = admin.email;

  /* ---------- clientes ---------- */
  function gerarDemonstracao() {
    const rand = semente(2026);
    const nomes = ["Ana", "Bruno", "Carla", "Diego", "Elisa", "Fábio", "Gabriela", "Henrique", "Isabela", "João", "Karina", "Lucas", "Marina", "Nelson", "Olívia", "Paulo", "Renata", "Sérgio", "Tereza", "Vítor"];
    const sobrenomes = ["Almeida", "Barbosa", "Carvalho", "Dias", "Esteves", "Ferreira", "Gomes", "Lima", "Machado", "Nunes", "Oliveira", "Pereira", "Ramos", "Silva", "Teixeira", "Vieira"];
    const hoje = new Date();
    const lista = [];

    for (let i = 0; i < 52; i++) {
      const atras = Math.min(11, Math.max(0, 11 - Math.floor(Math.sqrt(rand()) * 12)));
      let data = new Date(hoje.getFullYear(), hoje.getMonth() - atras, 1 + Math.floor(rand() * 28), 9 + Math.floor(rand() * 8));
      if (data > hoje) data = new Date(hoje.getTime() - (1 + Math.floor(rand() * 5)) * 86400000);

      const p = rand();
      const plano = p < 0.5 ? "bronze" : p < 0.83 ? "prata" : "diamante";
      const q = rand();
      const pagamento = q < 0.55 ? "cartao" : q < 0.85 ? "pix" : "boleto";
      const nome = nomes[Math.floor(rand() * nomes.length)] + " " + sobrenomes[Math.floor(rand() * sobrenomes.length)];
      const email = nome.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\s+/g, ".") + i + "@exemplo.com";

      const cidade = CIDADES[Math.floor(Math.pow(rand(), 2.2) * CIDADES.length)].nome;
      const cultura = CULTURAS[Math.floor(Math.pow(rand(), 1.4) * CULTURAS.length)].nome;

      lista.push({ nome, email, plano, pagamento, cidade, cultura, data, real: false });
    }
    return lista;
  }

  function lerCadastrosReais() {
    try {
      const lista = JSON.parse(localStorage.getItem(CHAVE_USUARIOS)) || [];
      return lista
        .filter(u => PLANOS[u.plano])
        .map(u => ({
          nome: u.nome || "Cliente",
          email: u.email,
          plano: u.plano,
          pagamento: PAGAMENTOS[u.pagamento] ? u.pagamento : "cartao",
          cidade: CIDADES[somaTexto(u.email || "") % CIDADES.length].nome,
          cultura: CULTURAS[somaTexto((u.email || "") + "c") % CULTURAS.length].nome,
          data: u.criadoEm ? new Date(u.criadoEm) : new Date(),
          real: true
        }));
    } catch { return []; }
  }

  const clientes = gerarDemonstracao().concat(lerCadastrosReais())
    .sort((a, b) => b.data - a.data);

  /* ---------- gráficos (SVG) ---------- */
  function graficoBarras(el, rotulos, valores, fmt) {
    const W = 640, H = 260, pe = 6, pd = 6, pt = 26, pb = 30;
    const topo = Math.max(...valores, 1) * 1.1;
    const n = valores.length;
    const larg = (W - pe - pd) / n;
    const bw = Math.min(48, larg * 0.62);
    let s = '<svg viewBox="0 0 ' + W + " " + H + '" role="img" aria-label="Gráfico de barras">';
    for (let g = 0; g <= 4; g++) {
      const y = pt + (H - pt - pb) * g / 4;
      s += '<line class="grade-svg" x1="' + pe + '" x2="' + (W - pd) + '" y1="' + y + '" y2="' + y + '"/>';
    }
    valores.forEach((v, i) => {
      const h = (H - pt - pb) * v / topo;
      const x = pe + larg * i + (larg - bw) / 2;
      const y = H - pb - h;
      s += '<rect class="barra-svg' + (i === n - 1 ? " ultima" : "") + '" x="' + x + '" y="' + y + '" width="' + bw + '" height="' + Math.max(h, 0) + '" rx="6"><title>' + esc(rotulos[i]) + ": " + esc(fmt(v)) + "</title></rect>";
      if (n <= 12) s += '<text class="valor-svg" x="' + (x + bw / 2) + '" y="' + (y - 7) + '">' + esc(fmt(v, true)) + "</text>";
      s += '<text class="eixo-svg" x="' + (x + bw / 2) + '" y="' + (H - 10) + '">' + esc(rotulos[i]) + "</text>";
    });
    el.innerHTML = s + "</svg>";
  }

  function graficoLinha(el, rotulos, valores, fmt) {
    const W = 640, H = 260, pe = 14, pd = 14, pt = 20, pb = 30;
    const topo = Math.max(...valores, 1) * 1.15;
    const n = valores.length;
    const passo = (W - pe - pd) / Math.max(n - 1, 1);
    const pontos = valores.map((v, i) => [pe + passo * i, H - pb - (H - pt - pb) * v / topo]);
    let s = '<svg viewBox="0 0 ' + W + " " + H + '" role="img" aria-label="Gráfico de linha">';
    for (let g = 0; g <= 4; g++) {
      const y = pt + (H - pt - pb) * g / 4;
      s += '<line class="grade-svg" x1="' + pe + '" x2="' + (W - pd) + '" y1="' + y + '" y2="' + y + '"/>';
    }
    const linha = pontos.map(p => p[0].toFixed(1) + "," + p[1].toFixed(1)).join(" ");
    s += '<polygon class="area-svg" points="' + pontos[0][0] + "," + (H - pb) + " " + linha + " " + pontos[n - 1][0] + "," + (H - pb) + '"/>';
    s += '<polyline class="linha-svg" points="' + linha + '"/>';
    const cada = Math.ceil(n / 8);
    pontos.forEach((p, i) => {
      if (n <= 14 || i === n - 1) s += '<circle class="ponto-svg" cx="' + p[0] + '" cy="' + p[1] + '" r="4"><title>' + esc(rotulos[i]) + ": " + esc(fmt(valores[i])) + "</title></circle>";
      if (i % cada === 0 || i === n - 1) s += '<text class="eixo-svg" x="' + p[0] + '" y="' + (H - 10) + '">' + esc(rotulos[i]) + "</text>";
    });
    el.innerHTML = s + "</svg>";
  }

  function graficoRosca(el, partes, centro, sub) {
    const total = partes.reduce((a, p) => a + p.valor, 0) || 1;
    const r = 70, c = 2 * Math.PI * r;
    let acumulado = 0;
    let s = '<svg viewBox="0 0 200 200" role="img" aria-label="Gráfico de rosca">';
    s += '<circle cx="100" cy="100" r="' + r + '" fill="none" stroke="#e9f0e5" stroke-width="28"/>';
    partes.forEach(p => {
      const tam = c * p.valor / total;
      s += '<circle cx="100" cy="100" r="' + r + '" fill="none" stroke="' + p.cor + '" stroke-width="28" stroke-dasharray="' + tam + " " + (c - tam) + '" stroke-dashoffset="' + (-acumulado) + '" transform="rotate(-90 100 100)"><title>' + esc(p.rotulo) + "</title></circle>";
      acumulado += tam;
    });
    s += '<text class="rosca-total" x="100" y="102">' + esc(centro) + "</text>";
    s += '<text class="rosca-sub" x="100" y="118">' + esc(sub) + "</text>";
    el.innerHTML = s + "</svg>";
  }

  function barrasHorizontais(el, itens) {
    el.innerHTML = itens.map(i =>
      '<li><div class="hbarra__topo"><span>' + esc(i.rotulo) + "</span><strong>" + esc(i.texto) + '</strong></div>' +
      '<div class="hbarra__trilho"><i style="width:' + Math.max(0, Math.min(100, i.largura)) + '%"></i></div></li>'
    ).join("");
  }

  /* ---------- vendas ---------- */
  function listaMeses(n) {
    const hoje = new Date();
    const meses = [];
    for (let i = n - 1; i >= 0; i--) {
      const ini = new Date(hoje.getFullYear(), hoje.getMonth() - i, 1);
      const fim = new Date(hoje.getFullYear(), hoje.getMonth() - i + 1, 0, 23, 59, 59);
      meses.push({ ini, fim, rotulo: ini.toLocaleDateString("pt-BR", { month: "short" }).replace(".", "") });
    }
    return meses;
  }

  const receitaAte = fim => clientes.filter(c => c.data <= fim).reduce((a, c) => a + PLANOS[c.plano].preco, 0);

  function desenharVendas(n) {
    const meses = listaMeses(n);
    const receitas = meses.map(m => receitaAte(m.fim));
    const novos = meses.map(m => clientes.filter(c => c.data >= m.ini && c.data <= m.fim).length);

    const atual = receitas[receitas.length - 1];
    const mesAnterior = new Date(meses[meses.length - 1].ini.getTime() - 1);
    const anterior = receitaAte(mesAnterior);
    const variacao = anterior ? (atual - anterior) / anterior * 100 : 0;

    $("kpi-receita").textContent = moeda(atual);
    const delta = $("kpi-receita-delta");
    delta.textContent = (variacao >= 0 ? "▲ " : "▼ ") + pct(Math.abs(variacao)) + " vs mês anterior";
    delta.className = variacao >= 0 ? "alta" : "queda";

    $("kpi-clientes").textContent = num(clientes.length);
    const reais = clientes.filter(c => c.real).length;
    $("kpi-clientes-nota").textContent = reais ? "inclui " + reais + " novo(s) cadastro(s)" : "total na base";

    const totalNovos = novos.reduce((a, b) => a + b, 0);
    $("kpi-novos").textContent = num(totalNovos);
    $("kpi-novos-nota").textContent = "em " + n + " meses";
    $("kpi-ticket").textContent = moeda(clientes.length ? atual / clientes.length : 0);

    graficoBarras($("graf-receita"), meses.map(m => m.rotulo), receitas, (v, curto) => curto ? compacto(v) : moeda(v));
    graficoBarras($("graf-novos"), meses.map(m => m.rotulo), novos, v => num(v));

    // receita por plano
    const porPlano = Object.keys(PLANOS).map(k => {
      const qtd = clientes.filter(c => c.plano === k).length;
      return { chave: k, qtd, receita: qtd * PLANOS[k].preco };
    });
    graficoRosca(
      $("graf-planos"),
      porPlano.map(p => ({ rotulo: PLANOS[p.chave].nome + ": " + moeda(p.receita), valor: p.receita, cor: PLANOS[p.chave].cor })),
      "R$ " + compacto(atual), "por mês"
    );
    $("legenda-planos").innerHTML = porPlano.map(p =>
      '<li><i style="background:' + PLANOS[p.chave].cor + '"></i><span>' + PLANOS[p.chave].nome + " · " + p.qtd + " clientes</span><strong>" + moeda(p.receita) + "</strong></li>"
    ).join("");

    // formas de pagamento
    barrasHorizontais($("lista-pagamento"), Object.keys(PAGAMENTOS).map(k => {
      const qtd = clientes.filter(c => c.pagamento === k).length;
      const p = clientes.length ? qtd / clientes.length * 100 : 0;
      return { rotulo: PAGAMENTOS[k], texto: pct(p) + " · " + qtd, largura: p };
    }));
  }

  /* ---------- uso (simulado) ---------- */
  function desenharUso() {
    const rand = semente(77);
    const porPlano = k => clientes.filter(c => c.plano === k);
    const probAtivo = { bronze: 0.72, prata: 0.84, diamante: 0.93 };

    // clientes ativos nos últimos 7 dias, por plano
    let ativosTotal = 0;
    const engajamento = Object.keys(PLANOS).map(k => {
      const lista = porPlano(k);
      const ativos = lista.filter(() => rand() < probAtivo[k]).length;
      ativosTotal += ativos;
      const p = lista.length ? ativos / lista.length * 100 : 0;
      return { rotulo: PLANOS[k].nome, texto: pct(p) + " · " + ativos + " de " + lista.length, largura: p };
    });
    barrasHorizontais($("lista-engajamento"), engajamento);

    $("uso-ativos").textContent = pct(clientes.length ? ativosTotal / clientes.length * 100 : 0);
    $("uso-ativos-nota").textContent = ativosTotal + " de " + clientes.length + " clientes";

    // irrigações por dia (30 dias) — só Prata e Diamante
    const comIrrigacao = clientes.filter(c => PLANOS[c.plano].nivel >= 2).length;
    const dias = [], valores = [];
    const hoje = new Date();
    for (let i = 29; i >= 0; i--) {
      const d = new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate() - i);
      dias.push(d.getDate() + "/" + String(d.getMonth() + 1).padStart(2, "0"));
      valores.push(Math.round(comIrrigacao * (0.9 + rand() * 1.1)));
    }
    graficoLinha($("graf-irrigacoes"), dias, valores, v => v + " irrigações");
    $("uso-irrigacoes").textContent = num(valores.reduce((a, b) => a + b, 0));

    // alertas e umidade
    $("uso-alertas").textContent = num(Math.round(clientes.length * (2 + rand() * 2.5)));
    $("uso-umidade").textContent = Math.round(56 + rand() * 12) + "%";

    // acessos por hora
    const horas = [], acessos = [];
    for (let h = 0; h < 24; h++) {
      const forma = 0.15 + 2.2 * Math.exp(-Math.pow(h - 6.5, 2) / 6) + 1.4 * Math.exp(-Math.pow(h - 18, 2) / 8) + 0.5 * Math.exp(-Math.pow(h - 12, 2) / 6);
      horas.push(String(h).padStart(2, "0") + "h");
      acessos.push(Math.round(Math.max(ativosTotal, 4) * forma * (0.85 + rand() * 0.3)));
    }
    graficoBarras($("graf-horas"), horas.map((t, i) => i % 3 === 0 ? t : ""), acessos, v => num(v) + " acessos");

    // recursos mais usados
    const recursos = [
      ["Acompanhamento da umidade", 94], ["Alertas pelo aplicativo", 81], ["Histórico de umidade", 63],
      ["Irrigação automática", 78], ["Programação de horários", 52], ["Análise do solo", 44],
      ["Planejamento de safra", 61], ["Recomendações inteligentes", 57], ["Monitoramento avançado", 49]
    ].map(r => ({ nome: r[0], p: Math.min(99, Math.max(10, r[1] + Math.round((rand() - 0.5) * 8))) }))
     .sort((a, b) => b.p - a.p).slice(0, 6);
    barrasHorizontais($("lista-recursos"), recursos.map(r => ({ rotulo: r.nome, texto: r.p + "%", largura: r.p })));

    desenharHastes(rand);
    desenharCidadesECulturas();
    desenharOcorrencias(rand);
  }

  /* ---------- hastes, cidades, hortaliças e ocorrências (simulados) ---------- */
  function desenharHastes(rand) {
    const total = clientes.reduce((a, c) => a + HASTES[c.plano], 0);
    const baixa = Math.round(total * (0.03 + rand() * 0.02));
    const offline = Math.round(total * (0.02 + rand() * 0.02));
    const online = total - baixa - offline;
    const partes = [
      { rotulo: "Online", valor: online, cor: "#2e7d52" },
      { rotulo: "Bateria baixa", valor: baixa, cor: "#e0a030" },
      { rotulo: "Offline", valor: offline, cor: "#b3261e" }
    ];
    graficoRosca($("graf-hastes"), partes.map(p => ({ rotulo: p.rotulo + ": " + p.valor, valor: p.valor, cor: p.cor })), num(total), "hastes");
    $("legenda-hastes").innerHTML = partes.map(p =>
      '<li><i style="background:' + p.cor + '"></i><span>' + p.rotulo + "</span><strong>" + num(p.valor) + " · " + pct(p.valor / total * 100) + "</strong></li>"
    ).join("");
  }

  function desenharCidadesECulturas() {
    // Cidades: ordem fixa, da que mais produz para a que menos produz
    const qtds = CIDADES.map(c => clientes.filter(x => x.cidade === c.nome).length);
    const maior = Math.max(1, ...qtds);
    barrasHorizontais($("lista-cidades"), CIDADES.map((c, i) => ({
      rotulo: (i + 1) + "º " + c.nome,
      texto: "",
      largura: qtds[i] / maior * 100
    })));

    // Hortaliças folhosas e frutos: do mais para o menos cultivado
    const grupo = (tipo, el) => {
      const itens = CULTURAS.filter(c => c.tipo === tipo).map(c => ({
        nome: c.nome,
        qtd: clientes.filter(x => x.cultura === c.nome).length
      })).sort((a, b) => b.qtd - a.qtd);
      const topo = Math.max(1, itens[0] ? itens[0].qtd : 1);
      barrasHorizontais($(el), itens.map(d => ({
        rotulo: d.nome,
        texto: pct(d.qtd / clientes.length * 100),
        largura: d.qtd / topo * 100
      })));
    };
    grupo("folhosa", "lista-folhosas");
    grupo("fruto", "lista-frutos");
  }

  function desenharOcorrencias(rand) {
    const tipos = [
      ["Umidade abaixo de 40%", "atencao"], ["Haste sem comunicação", "critico"], ["Bateria baixa na haste", "atencao"],
      ["Irrigação concluída", "info"], ["Irrigação iniciada", "info"], ["Falha ao acionar válvula", "critico"], ["Leitura fora do esperado", "atencao"]
    ];
    const nomes = { info: "Informação", atencao: "Atenção", critico: "Crítico" };
    const agora = Date.now();
    let minutos = 0;
    $("tabela-ocorrencias").innerHTML = Array.from({ length: 8 }, (_, i) => {
      minutos += 6 + Math.floor(rand() * 70);
      const quando = new Date(agora - minutos * 60000);
      const cliente = clientes[Math.floor(rand() * clientes.length)];
      const tipo = tipos[Math.floor(rand() * tipos.length)];
      const aberta = tipo[1] !== "info" && (i < 3 || rand() < 0.3);
      return "<tr>" +
        "<td>" + quando.toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }) + "</td>" +
        "<td>" + esc(cliente.nome) + "</td>" +
        "<td>" + tipo[0] + "</td>" +
        '<td><span class="etiqueta etiqueta--' + tipo[1] + '">' + nomes[tipo[1]] + "</span></td>" +
        '<td class="situacao ' + (aberta ? "situacao--aberta" : "situacao--resolvida") + '">' + (aberta ? "Em aberto" : "Resolvido") + "</td>" +
        "</tr>";
    }).join("");
  }

  /* ---------- tabela ---------- */
  function desenharTabela() {
    $("clientes-total").textContent = "Mostrando os 10 cadastros mais recentes de " + num(clientes.length) + " clientes.";
    $("tabela-clientes").innerHTML = clientes.slice(0, 10).map(c =>
      "<tr>" +
        '<td><div class="tabela__nome">' + esc(c.nome) + (c.real ? '<span class="novo">novo</span>' : "") + '</div><div class="tabela__email">' + esc(c.email) + "</div></td>" +
        "<td>" + c.cidade + "</td>" +
        "<td>" + c.cultura + "</td>" +
        '<td><span class="etiqueta etiqueta--' + c.plano + '">' + PLANOS[c.plano].nome + "</span></td>" +
        "<td>" + PAGAMENTOS[c.pagamento] + "</td>" +
        "<td>" + moeda(PLANOS[c.plano].preco) + "</td>" +
        "<td>" + c.data.toLocaleDateString("pt-BR") + "</td>" +
      "</tr>"
    ).join("");
  }

  /* ---------- exportar CSV ---------- */
  $("botao-exportar").addEventListener("click", () => {
    const linhas = [["Nome", "E-mail", "Cidade", "Cultura", "Plano", "Pagamento", "Mensalidade", "Cadastro"]]
      .concat(clientes.map(c => [c.nome, c.email, c.cidade, c.cultura, PLANOS[c.plano].nome, PAGAMENTOS[c.pagamento], PLANOS[c.plano].preco, c.data.toLocaleDateString("pt-BR")]));
    const csv = linhas.map(l => l.map(v => '"' + String(v).replace(/"/g, '""') + '"').join(";")).join("\r\n");
    const blob = new Blob(["\ufeff" + csv], { type: "text/csv;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "clientes-biotech.csv";
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  });

  /* ---------- sair e filtro ---------- */
  $("botao-sair").addEventListener("click", () => {
    try { sessionStorage.removeItem(CHAVE_ADMIN); } catch {}
    location.href = "login.html";
  });
  $("filtro-periodo").addEventListener("change", e => desenharVendas(Number(e.target.value)));

  /* ---------- início ---------- */
  desenharVendas(Number($("filtro-periodo").value));
  desenharUso();
  desenharTabela();
}