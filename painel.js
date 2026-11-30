/* =========================================================
   Biotech. — painel do cliente (versão de demonstração)
   Dados fictícios guardados só no navegador (localStorage).
   ========================================================= */

const CHAVE_USUARIOS = "biotech_usuarios";
const CHAVE_SESSAO   = "biotech_sessao";

const PLANOS = {
  bronze:   { nome: "Bronze",   nivel: 1, maxSolos: 12 },
  prata:    { nome: "Prata",    nivel: 2, maxSolos: 20 },
  diamante: { nome: "Diamante", nivel: 3, maxSolos: 40 }
};

const RECURSOS = [
  { nivel: 1, titulo: "Acompanhamento da umidade", texto: "Veja a umidade de cada solo." },
  { nivel: 1, titulo: "Alertas pelo aplicativo",   texto: "Aviso quando um solo precisa de água." },
  { nivel: 1, titulo: "Histórico de umidade",      texto: "Consulte as leituras anteriores." },
  { nivel: 2, titulo: "Irrigação automática",      texto: "O sistema irriga quando o solo seca." },
  { nivel: 2, titulo: "Horários de irrigação",     texto: "Programe quando a água é liberada." },
  { nivel: 2, titulo: "Análise do solo",           texto: "Entenda as condições de cada área." },
  { nivel: 3, titulo: "Planejamento de safra",     texto: "Organize o ciclo da plantação." },
  { nivel: 3, titulo: "Recomendações inteligentes", texto: "Sugestões para decidir com segurança." },
  { nivel: 3, titulo: "Monitoramento avançado",    texto: "Acompanhe até 10 hectares." }
];

const LIMITE_SECO = 40;   // abaixo disso o solo precisa de irrigação
const META_UMIDADE = 78;  // a irrigação para quando o solo chega aqui

/* ---------- sessão ---------- */
let usuario = null;
try {
  const sessao = JSON.parse(sessionStorage.getItem(CHAVE_SESSAO));
  const lista = JSON.parse(localStorage.getItem(CHAVE_USUARIOS)) || [];
  if (sessao) usuario = lista.find(u => u.email === sessao.email) || null;
} catch {}

if (!usuario) {
  location.replace("login.html");
}

const plano = usuario ? (PLANOS[usuario.plano] || PLANOS.bronze) : PLANOS.bronze;
const CHAVE_DADOS = "biotech_painel_" + (usuario ? usuario.email : "");

/* ---------- dados ---------- */
function horaAgora() {
  return "Hoje, " + new Date().toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
}

function dadosIniciais() {
  return {
    solos: [
      { id: 1, umidade: 78 },
      { id: 2, umidade: 32 },
      { id: 3, umidade: 56 }
    ],
    historico: [
      { solo: "Solo 01", texto: "Irrigação concluída", quando: "Hoje, 08:30" },
      { solo: "Solo 03", texto: "Irrigação concluída", quando: "Ontem, 17:45" },
      { solo: "Solo 02", texto: "Irrigação concluída", quando: "Ontem, 09:15" }
    ]
  };
}

let dados;
try { dados = JSON.parse(localStorage.getItem(CHAVE_DADOS)) || dadosIniciais(); }
catch { dados = dadosIniciais(); }

function salvar() {
  try { localStorage.setItem(CHAVE_DADOS, JSON.stringify(dados)); } catch {}
}

const $ = id => document.getElementById(id);
const nomeSolo = id => "Solo " + String(id).padStart(2, "0");

function estadoSolo(u) {
  if (u >= 70) return { texto: "Umidade ideal", icone: "💧", seco: false };
  if (u >= LIMITE_SECO) return { texto: "Umidade moderada", icone: "🌿", seco: false };
  return { texto: "Precisa de irrigação", icone: "⚠️", seco: true };
}

/* ---------- desenho da tela ---------- */
function desenharCabecalho() {
  $("nome-cliente").textContent = usuario.nome.split(" ")[0];
  $("plano-atual").textContent = plano.nome;
}

function desenharSolos() {
  const ul = $("lista-solos");
  ul.innerHTML = "";

  dados.solos.forEach(s => {
    const e = estadoSolo(s.umidade);
    const li = document.createElement("li");
    li.className = "solo" + (e.seco ? " solo--seco" : "");
    li.innerHTML =
      '<span class="solo__icone" aria-hidden="true"></span>' +
      '<div><p class="solo__nome"></p><p class="solo__estado"></p></div>' +
      '<div class="solo__barra" role="img"><i></i></div>' +
      '<span class="solo__valor"></span>';
    li.querySelector(".solo__icone").textContent = e.icone;
    li.querySelector(".solo__nome").textContent = nomeSolo(s.id);
    li.querySelector(".solo__estado").textContent = e.texto;
    li.querySelector(".solo__barra").setAttribute("aria-label", "Umidade de " + s.umidade + "%");
    li.querySelector(".solo__barra i").style.width = s.umidade + "%";
    li.querySelector(".solo__valor").textContent = Math.round(s.umidade) + "%";
    ul.appendChild(li);
  });

  const cheio = dados.solos.length >= plano.maxSolos;
  $("botao-add-solo").disabled = cheio;
  $("nota-limite").hidden = !cheio;
  $("nota-limite").textContent = "O plano " + plano.nome + " comporta até " + plano.maxSolos + " hastes.";
}

function desenharIndicadores() {
  const alertas = dados.solos.filter(s => s.umidade < LIMITE_SECO).length;
  $("ind-solos").textContent = dados.solos.length;
  $("ind-alertas").textContent = alertas;
  $("ind-alertas").closest(".indicador").classList.toggle("indicador--alerta", alertas > 0);
  $("ind-status").textContent = alertas > 0 ? "Atenção" : "Normal";
  $("ind-irrigacao").textContent = irrigando ? "Em andamento" : (plano.nivel >= 2 ? "Ativa" : "Manual");
}

function desenharRecursos() {
  const ul = $("lista-recursos");
  ul.innerHTML = "";
  RECURSOS.forEach(r => {
    const ativo = plano.nivel >= r.nivel;
    const li = document.createElement("li");
    li.className = "recurso " + (ativo ? "recurso--ativo" : "recurso--bloqueado");
    const nomePlano = r.nivel === 2 ? "Prata" : "Diamante";
    li.innerHTML = "<strong></strong><span></span>";
    li.querySelector("strong").textContent = r.titulo;
    li.querySelector("span").textContent = ativo ? r.texto : "Disponível no plano " + nomePlano + ".";
    ul.appendChild(li);
  });
}

function desenharHistorico() {
  const ul = $("lista-historico");
  ul.innerHTML = "";
  dados.historico.slice(0, 8).forEach(h => {
    const li = document.createElement("li");
    li.innerHTML =
      '<span class="historico__icone" aria-hidden="true">💧</span>' +
      "<div><strong></strong><small></small></div><time></time>";
    li.querySelector("strong").textContent = h.solo;
    li.querySelector("small").textContent = h.texto;
    li.querySelector("time").textContent = h.quando;
    ul.appendChild(li);
  });
}

/* ---------- irrigação ---------- */
let irrigando = false;
let temporizador = null;
let alvos = [];

const botaoIrrigar = $("botao-irrigar");

function desenharIrrigacao() {
  const bloco = document.querySelector(".irrigacao");
  const status = $("irrigacao-status");
  const nota = $("irrigacao-nota");

  bloco.classList.toggle("irrigacao--ativa", irrigando);

  if (plano.nivel < 2) {
    status.textContent = "Controle manual";
    botaoIrrigar.disabled = true;
    nota.textContent = "A irrigação pelo painel está disponível a partir do plano Prata.";
    return;
  }

  botaoIrrigar.disabled = false;
  if (irrigando) {
    status.textContent = "Irrigando agora";
    botaoIrrigar.textContent = "Parar irrigação";
    botaoIrrigar.classList.add("botao--parar");
    botaoIrrigar.classList.remove("botao--escuro");
  } else {
    status.textContent = "Sistema ativo";
    botaoIrrigar.textContent = "Iniciar irrigação";
    botaoIrrigar.classList.remove("botao--parar");
    botaoIrrigar.classList.add("botao--escuro");
  }
}

function registrar(solo, texto) {
  dados.historico.unshift({ solo: nomeSolo(solo.id), texto, quando: horaAgora() });
}

function terminar(interrompida) {
  clearInterval(temporizador);
  alvos.forEach(s => registrar(s, s.umidade >= META_UMIDADE || !interrompida ? "Irrigação concluída" : "Irrigação interrompida"));
  alvos = [];
  irrigando = false;
  $("irrigacao-nota").textContent = interrompida ? "Irrigação interrompida." : "Irrigação concluída.";
  salvar();
  desenharTudo();
}

function iniciarIrrigacao() {
  // Irriga os solos secos; se nenhum estiver seco, irriga o mais baixo
  alvos = dados.solos.filter(s => s.umidade < LIMITE_SECO);
  if (!alvos.length) {
    const menor = dados.solos.reduce((a, b) => (a.umidade <= b.umidade ? a : b));
    if (menor.umidade >= META_UMIDADE) {
      $("irrigacao-nota").textContent = "Todos os solos já estão com a umidade ideal.";
      return;
    }
    alvos = [menor];
  }
  irrigando = true;
  $("irrigacao-nota").textContent = "Irrigando " + alvos.map(s => nomeSolo(s.id)).join(", ") + "…";
  desenharTudo();

  temporizador = setInterval(() => {
    alvos.forEach(s => { s.umidade = Math.min(META_UMIDADE, s.umidade + 6); });
    desenharSolos();
    desenharIndicadores();
    if (alvos.every(s => s.umidade >= META_UMIDADE)) terminar(false);
  }, 900);
}

botaoIrrigar.addEventListener("click", () => {
  if (irrigando) terminar(true); else iniciarIrrigacao();
});

/* ---------- adicionar solo ---------- */
$("botao-add-solo").addEventListener("click", () => {
  if (dados.solos.length >= plano.maxSolos) return;
  const proximo = Math.max(0, ...dados.solos.map(s => s.id)) + 1;
  dados.solos.push({ id: proximo, umidade: 25 + Math.floor(Math.random() * 66) });
  salvar();
  desenharTudo();
});

/* ---------- sair ---------- */
$("botao-sair").addEventListener("click", () => {
  try { sessionStorage.removeItem(CHAVE_SESSAO); } catch {}
  location.href = "login.html";
});

/* ---------- início ---------- */
function desenharTudo() {
  desenharSolos();
  desenharIndicadores();
  desenharIrrigacao();
  desenharHistorico();
}

if (usuario) {
  desenharCabecalho();
  desenharRecursos();
  desenharTudo();
}